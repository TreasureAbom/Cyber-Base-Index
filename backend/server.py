from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
import os
import logging
import bcrypt
import jwt
import secrets
from datetime import datetime, timezone, timedelta
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_ALGORITHM = "HS256"

def get_jwt_secret() -> str:
    return os.environ["JWT_SECRET"]

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(password.encode("utf-8"), salt)
    return hashed.decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))

def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=15),
        "type": "access"
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

def create_refresh_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "refresh"
    }
    return jwt.encode(payload, get_jwt_secret(), algorithm=JWT_ALGORITHM)

async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        user["_id"] = str(user["_id"])
        user.pop("password_hash", None)
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

# Pydantic Models
class UserRegister(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    role: str

class BrainrotItem(BaseModel):
    id: str
    name: str
    source: str
    acquisition_method: Optional[str] = None
    category: str

class CollectionToggle(BaseModel):
    brainrot_id: str

class UserProgress(BaseModel):
    collected_ids: List[str]
    total: int
    collected_count: int

# Create FastAPI app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Auth Router
auth_router = APIRouter(prefix="/auth")

@auth_router.post("/register")
async def register(user_data: UserRegister, response: Response):
    email = user_data.email.lower()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed = hash_password(user_data.password)
    user_doc = {
        "email": email,
        "password_hash": hashed,
        "name": user_data.name,
        "role": "user",
        "collected_brainrots": [],
        "created_at": datetime.now(timezone.utc)
    }
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    
    return {"id": user_id, "email": email, "name": user_data.name, "role": "user"}

@auth_router.post("/login")
async def login(user_data: UserLogin, request: Request, response: Response):
    email = user_data.email.lower()
    ip = request.client.host if request.client else "unknown"
    identifier = f"{ip}:{email}"
    
    # Check brute force
    attempt = await db.login_attempts.find_one({"identifier": identifier})
    if attempt and attempt.get("count", 0) >= 5:
        lockout_until = attempt.get("locked_until")
        if lockout_until and datetime.now(timezone.utc) < lockout_until:
            raise HTTPException(status_code=429, detail="Too many failed attempts. Try again later.")
    
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(user_data.password, user["password_hash"]):
        # Increment failed attempts
        await db.login_attempts.update_one(
            {"identifier": identifier},
            {
                "$inc": {"count": 1},
                "$set": {"locked_until": datetime.now(timezone.utc) + timedelta(minutes=15)}
            },
            upsert=True
        )
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    # Clear failed attempts on success
    await db.login_attempts.delete_one({"identifier": identifier})
    
    user_id = str(user["_id"])
    access_token = create_access_token(user_id, email)
    refresh_token = create_refresh_token(user_id)
    
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    
    return {"id": user_id, "email": user["email"], "name": user["name"], "role": user.get("role", "user")}

@auth_router.post("/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return {"message": "Logged out"}

@auth_router.get("/me")
async def get_me(request: Request):
    user = await get_current_user(request)
    return {"id": user["_id"], "email": user["email"], "name": user["name"], "role": user.get("role", "user")}

@auth_router.post("/refresh")
async def refresh_token(request: Request, response: Response):
    token = request.cookies.get("refresh_token")
    if not token:
        raise HTTPException(status_code=401, detail="No refresh token")
    try:
        payload = jwt.decode(token, get_jwt_secret(), algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid token type")
        user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        
        user_id = str(user["_id"])
        access_token = create_access_token(user_id, user["email"])
        response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
        return {"message": "Token refreshed"}
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Refresh token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid refresh token")

# Brainrot Routes
@api_router.get("/brainrots", response_model=List[BrainrotItem])
async def get_brainrots():
    brainrots = await db.brainrots.find({}, {"_id": 0}).to_list(500)
    return brainrots

@api_router.get("/brainrots/categories")
async def get_categories():
    categories = await db.brainrots.distinct("category")
    return sorted(categories)

# User Progress Routes
@api_router.get("/progress")
async def get_progress(request: Request):
    user = await get_current_user(request)
    user_doc = await db.users.find_one({"_id": ObjectId(user["_id"])})
    collected = user_doc.get("collected_brainrots", [])
    total = await db.brainrots.count_documents({})
    return {"collected_ids": collected, "total": total, "collected_count": len(collected)}

@api_router.post("/progress/toggle")
async def toggle_collected(data: CollectionToggle, request: Request):
    user = await get_current_user(request)
    user_doc = await db.users.find_one({"_id": ObjectId(user["_id"])})
    collected = user_doc.get("collected_brainrots", [])
    
    if data.brainrot_id in collected:
        collected.remove(data.brainrot_id)
        action = "removed"
    else:
        collected.append(data.brainrot_id)
        action = "added"
    
    await db.users.update_one(
        {"_id": ObjectId(user["_id"])},
        {"$set": {"collected_brainrots": collected}}
    )
    
    total = await db.brainrots.count_documents({})
    return {"action": action, "collected_ids": collected, "total": total, "collected_count": len(collected)}

# Include routers
api_router.include_router(auth_router)
app.include_router(api_router)

# CORS
cors_origins = os.environ.get("CORS_ORIGINS", "*")
if cors_origins == "*":
    allow_origins = ["*"]
else:
    allow_origins = [origin.strip() for origin in cors_origins.split(",")]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# Brainrot data
BRAINROT_DATA = [
    {"name": "Noobini Pizzanini", "source": "Obtainable", "acquisition_method": "StoreDisco01:0"},
    {"name": "Lirili Larila", "source": "Obtainable", "acquisition_method": None},
    {"name": "Tim Cheese", "source": "Obtainable", "acquisition_method": "StoreDisco02:0"},
    {"name": "Fluriflura", "source": "Obtainable", "acquisition_method": "StoreDisco03:0"},
    {"name": "Talpa Di Fero", "source": "Obtainable", "acquisition_method": "StoreDisco04:0"},
    {"name": "Svinina Bombardino", "source": "Obtainable", "acquisition_method": "StoreDisco05:0"},
    {"name": "Pipi Kiwi", "source": "Obtainable", "acquisition_method": "StoreDisco06:0"},
    {"name": "Trippi Troppi", "source": "Obtainable", "acquisition_method": "StoreDisco07:0"},
    {"name": "Gangster Footera", "source": "Obtainable", "acquisition_method": "StoreDisco08:0"},
    {"name": "Bandito Bobritto", "source": "Obtainable", "acquisition_method": None},
    {"name": "Boneca Ambalabu", "source": "Obtainable", "acquisition_method": None},
    {"name": "Hipopotan", "source": "Obtainable", "acquisition_method": None},
    {"name": "Ta Ta Ta Ta Sahur", "source": "Obtainable", "acquisition_method": None},
    {"name": "Barabo", "source": "Obtainable", "acquisition_method": None},
    {"name": "Cappuccino", "source": "Obtainable", "acquisition_method": None},
    {"name": "Assassino", "source": "Obtainable", "acquisition_method": None},
    {"name": "Brr Brr Patapim", "source": "Obtainable", "acquisition_method": None},
    {"name": "Avocadini Antilopini", "source": "Obtainable", "acquisition_method": None},
    {"name": "Trulimero Trulicina", "source": "Obtainable", "acquisition_method": None},
    {"name": "Bambini Crostini", "source": "Obtainable", "acquisition_method": None},
    {"name": "Bananita Dolphinita", "source": "Obtainable", "acquisition_method": None},
    {"name": "Perochello", "source": "Obtainable", "acquisition_method": None},
    {"name": "Lemonchello", "source": "Obtainable", "acquisition_method": None},
    {"name": "Brri Brri Bicus Dicus", "source": "Obtainable", "acquisition_method": None},
    {"name": "Bombicus", "source": "Obtainable", "acquisition_method": None},
    {"name": "Burbaloni Loliloli", "source": "Obtainable", "acquisition_method": None},
    {"name": "Avocadini Guffo", "source": "Obtainable", "acquisition_method": None},
    {"name": "Salamino Penguino", "source": "Obtainable", "acquisition_method": None},
    {"name": "Wombo Rollo", "source": "Obtainable", "acquisition_method": None},
    {"name": "Chimpanzini", "source": "Obtainable", "acquisition_method": None},
    {"name": "Bananini", "source": "Obtainable", "acquisition_method": None},
    {"name": "Ballerina", "source": "Obtainable", "acquisition_method": None},
    {"name": "Cappuccina", "source": "Obtainable", "acquisition_method": None},
    {"name": "Chef Crabracadabra", "source": "Obtainable", "acquisition_method": None},
    {"name": "Lionel Cactuseli", "source": "Obtainable", "acquisition_method": None},
    {"name": "Glorbo Fruttodrillo", "source": "Obtainable", "acquisition_method": None},
    {"name": "Quivioli Ameleonni", "source": "Obtainable", "acquisition_method": None},
    {"name": "Blueberrinni", "source": "Obtainable", "acquisition_method": None},
    {"name": "Octopusini", "source": "Obtainable", "acquisition_method": None},
    {"name": "Pipi Potato", "source": "Obtainable", "acquisition_method": None},
    {"name": "Strawberrelli", "source": "Obtainable", "acquisition_method": None},
    {"name": "Flamingelli", "source": "Obtainable", "acquisition_method": None},
    {"name": "Pandaccini Bananini", "source": "Obtainable", "acquisition_method": None},
    {"name": "Sigma Boy", "source": "Unobtainable", "acquisition_method": None},
    {"name": "Puffaball", "source": "Obtainable", "acquisition_method": "Fishing"},
    {"name": "Frigo Camelo", "source": "Obtainable", "acquisition_method": None},
    {"name": "Orangutini", "source": "Obtainable", "acquisition_method": None},
    {"name": "Ananassini", "source": "Obtainable", "acquisition_method": None},
    {"name": "Rhino Toasterino", "source": "Obtainable", "acquisition_method": None},
    {"name": "Bombardiro Crocodilo", "source": "Obtainable", "acquisition_method": None},
    {"name": "Spioniro Golubiro", "source": "Obtainable", "acquisition_method": "Lucky Block"},
    {"name": "Bombombini Gusini", "source": "Obtainable", "acquisition_method": None},
    {"name": "Zibra Zubra", "source": "Obtainable", "acquisition_method": None},
    {"name": "Zibralini", "source": "Obtainable", "acquisition_method": "Lucky Block"},
    {"name": "Tigrilini Watermelini", "source": "Obtainable", "acquisition_method": "Lucky Block"},
    {"name": "Cavallo Virtuoso", "source": "Obtainable", "acquisition_method": None},
    {"name": "Gorillo", "source": "Obtainable", "acquisition_method": None},
    {"name": "Watermelondrilllo", "source": "Obtainable", "acquisition_method": None},
    {"name": "Lerulerulerule", "source": "Obtainable", "acquisition_method": None},
    {"name": "Te Te Te Sahur", "source": "Obtainable", "acquisition_method": None},
    {"name": "Tracoducotulu", "source": "Obtainable", "acquisition_method": None},
    {"name": "Delapeladustuz", "source": "Obtainable", "acquisition_method": None},
    {"name": "Cachorrito Melonito", "source": "Obtainable", "acquisition_method": None},
    {"name": "Carloo", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block"},
    {"name": "Carrotini Brainini", "source": "Obtainable", "acquisition_method": "Lucky Block"},
    {"name": "Toiletto Focaccino", "source": "Obtainable", "acquisition_method": None},
    {"name": "Bananito Bandito", "source": "Obtainable", "acquisition_method": "Lucky Block"},
    {"name": "Cocofanto Elefanto", "source": "Obtainable", "acquisition_method": None},
    {"name": "Girafa Celestre", "source": "Obtainable", "acquisition_method": None},
    {"name": "Chihuanini Taconini", "source": "Unobtainable", "acquisition_method": "Taco Lucky Block"},
    {"name": "Tralalero Tralala", "source": "Obtainable", "acquisition_method": None},
    {"name": "Los Crocodillitos", "source": "Obtainable", "acquisition_method": "Ritual"},
    {"name": "Tigroligre Frutonni", "source": "Obtainable", "acquisition_method": "Lucky Block"},
    {"name": "Odin Din", "source": "Unobtainable", "acquisition_method": None},
    {"name": "Tipi Topi", "source": "Unobtainable", "acquisition_method": "Fat Sammy"},
    {"name": "Alessio", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block"},
    {"name": "Orcalero Orcala", "source": "Obtainable", "acquisition_method": "Lucky Block"},
    {"name": "Tralalita Tralala", "source": "Obtainable", "acquisition_method": None},
    {"name": "Trenostruzzo Turbo", "source": "Obtainable", "acquisition_method": "Store"},
    {"name": "Urubini Flamenguini", "source": "Obtainable", "acquisition_method": "LTM"},
    {"name": "Capi Taco", "source": "Unobtainable", "acquisition_method": "Fat Sammy"},
    {"name": "Los Chihuaninis", "source": "Unobtainable", "acquisition_method": "Los Taco Blocks"},
    {"name": "Gattito Tacoto", "source": "Unobtainable", "acquisition_method": "Taco Lucky Block"},
    {"name": "Trippi Troppi Troppa Trippa", "source": "Obtainable", "acquisition_method": None},
    {"name": "Ballerino Lololo", "source": "Obtainable", "acquisition_method": None},
    {"name": "Bulbito Bandito", "source": "Obtainable", "acquisition_method": "Traktorito"},
    {"name": "Los Tungtungtungcitos", "source": "Unobtainable", "acquisition_method": "Los Lucky Blocks"},
    {"name": "Pakrahmatma", "source": "Obtainable", "acquisition_method": None},
    {"name": "Los Bombinitos", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block"},
    {"name": "Bombardini Tortinii", "source": "Unobtainable", "acquisition_method": "Fat Sammy"},
    {"name": "Pakrahmatmatina", "source": "Unobtainable", "acquisition_method": "Event"},
    {"name": "Piccione Macchina", "source": "Obtainable", "acquisition_method": None},
    {"name": "Tractoro Dinosauro", "source": "Obtainable", "acquisition_method": None},
    {"name": "Crabbo Limonetta", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block"},
    {"name": "Orcalitos", "source": "Obtainable", "acquisition_method": "Ritual"},
    {"name": "Orcalita Orcala", "source": "Unobtainable", "acquisition_method": "Fishing"},
    {"name": "Cacasito Satalito", "source": "Obtainable", "acquisition_method": None},
    {"name": "Aquanaut", "source": "Obtainable", "acquisition_method": None},
    {"name": "Corn Corn Corn Sahur", "source": "Unobtainable", "acquisition_method": "Event"},
    {"name": "Squalanana", "source": "Unobtainable", "acquisition_method": "Fishing"},
    {"name": "Granchiello Spiritell", "source": "Unobtainable", "acquisition_method": "Fishing"},
    {"name": "Los Tipi Tac", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block"},
    {"name": "Bunny Tralala", "source": "Obtainable", "acquisition_method": "Egg Lucky Block"},
    {"name": "Los Gattitos", "source": "Unobtainable", "acquisition_method": "Los Taco Blocks"},
    {"name": "Mastodontico", "source": "Obtainable", "acquisition_method": None},
    {"name": "Telepiedone", "source": "Obtainable", "acquisition_method": "Lucky Block"},
    {"name": "Bambu Bambu Sahur", "source": "Unobtainable", "acquisition_method": "Event"},
    {"name": "Brasilini Berimbini", "source": "Unobtainable", "acquisition_method": "Event"},
    {"name": "Belula Beluga", "source": "Unobtainable", "acquisition_method": "Fishing"},
    {"name": "Krupuk Pagi Pagi", "source": "Unobtainable", "acquisition_method": "Event"},
    {"name": "Tentacolo Tecnico", "source": "Unobtainable", "acquisition_method": "Fishing"},
    {"name": "Pop Pop Sahur", "source": "Obtainable", "acquisition_method": "Lucky Block"},
    {"name": "Appelini", "source": "Obtainable", "acquisition_method": None},
    {"name": "Eggdin Egg Egg Dun", "source": "Obtainable", "acquisition_method": "Egg Lucky Block"},
    {"name": "Dumborino Miracello", "source": "Obtainable", "acquisition_method": "Divine Fuse"},
    {"name": "Los Matteos", "source": "Obtainable", "acquisition_method": "Ritual"},
    {"name": "Karkerkar Ku", "source": "Obtainable", "acquisition_method": "LTM"},
    {"name": "Vacca Saturno", "source": "Obtainable", "acquisition_method": None},
    {"name": "Saturnita", "source": "Obtainable", "acquisition_method": None},
    {"name": "Bisonte Giuppitere", "source": "Unobtainable", "acquisition_method": "Event"},
    {"name": "Sammyni Spyderini", "source": "Unobtainable", "acquisition_method": "Event"},
    {"name": "Torrtuginni", "source": "Obtainable", "acquisition_method": None},
    {"name": "Dragonfrutini", "source": "Obtainable", "acquisition_method": "Lucky Block"},
    {"name": "Dul Dul Dul", "source": "Obtainable", "acquisition_method": "LTM"},
    {"name": "Blackhole", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block"},
    {"name": "Chachechi", "source": "Obtainable", "acquisition_method": "LTM"},
    {"name": "Los Spyderinis", "source": "Obtainable", "acquisition_method": "Ritual"},
    {"name": "Extinct Tralalero", "source": "Unobtainable", "acquisition_method": "Fishing"},
    {"name": "La Cucaracha", "source": "Obtainable", "acquisition_method": "LTM"},
    {"name": "Zombie Tralala", "source": "Unobtainable", "acquisition_method": "Fishing"},
    {"name": "Los Tortus", "source": "Unobtainable", "acquisition_method": "Los Lucky Blocks"},
    {"name": "Los Tralaleritos", "source": "Obtainable", "acquisition_method": None},
    {"name": "Boatito Auratito", "source": "Unobtainable", "acquisition_method": "Event"},
    {"name": "Guerriro Digitale", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block"},
    {"name": "Yess My Examine", "source": "Obtainable", "acquisition_method": "Ritual"},
    {"name": "Job Job Job Sahur", "source": "Obtainable", "acquisition_method": None},
    {"name": "Los Karkeritos", "source": "Obtainable", "acquisition_method": "Ritual"},
    {"name": "Las Vaquitas Saturnitas", "source": "Obtainable", "acquisition_method": "Ritual"},
    {"name": "Fishboard", "source": "Obtainable", "acquisition_method": "Easter Hour"},
    {"name": "Graipuss Medussi", "source": "Unobtainable", "acquisition_method": "Los Taco Blocks"},
    {"name": "1x1x1x1", "source": "Obtainable", "acquisition_method": "Egg Lucky Block"},
    {"name": "Tung Tung Tung", "source": "Unobtainable", "acquisition_method": "Event"},
    {"name": "Berryno", "source": "Obtainable", "acquisition_method": None},
    {"name": "Los Jobcitos", "source": "Unobtainable", "acquisition_method": "Los Lucky Blocks"},
    {"name": "Nooo My Hotspot", "source": "Unobtainable", "acquisition_method": "Fat Sammy"},
    {"name": "Noo My Examine", "source": "Obtainable", "acquisition_method": "Ritual"},
    {"name": "To To To Sahur", "source": "Obtainable", "acquisition_method": None},
    {"name": "Bunny Bunny Bunny", "source": "Obtainable", "acquisition_method": "Easter Hour"},
    {"name": "Pot Hotspot", "source": "Obtainable", "acquisition_method": "Lucky Block"},
    {"name": "Horegini Boom", "source": "Unobtainable", "acquisition_method": "Event"},
    {"name": "Quesadilla Crocodila", "source": "Unobtainable", "acquisition_method": "Taco Lucky Block"},
    {"name": "Chicleteira", "source": "Obtainable", "acquisition_method": None},
    {"name": "Bicicleteira", "source": "Obtainable", "acquisition_method": None},
    {"name": "Burrito Bandit", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block"},
    {"name": "Chicleteirina", "source": "Obtainable", "acquisition_method": None},
    {"name": "Bicicleteirina", "source": "Obtainable", "acquisition_method": None},
    {"name": "Buni Buni", "source": "Obtainable", "acquisition_method": "Egg Lucky Block"},
    {"name": "Los Quesadillas", "source": "Unobtainable", "acquisition_method": "Los Taco Blocks"},
    {"name": "Serafinna Medusella", "source": "Obtainable", "acquisition_method": "Divine Fuse"},
    {"name": "Los Nooo My Hotspotsitos", "source": "Unobtainable", "acquisition_method": "Taco Lucky Block"},
    {"name": "Rang Ring Bus", "source": "Unobtainable", "acquisition_method": "Event"},
    {"name": "Los Gat", "source": "Obtainable", "acquisition_method": "Ritual"},
    {"name": "Strawberrita", "source": "Obtainable", "acquisition_method": None},
    {"name": "Guest 666", "source": "Obtainable", "acquisition_method": "Ritual"},
    {"name": "Los Chicleteiras", "source": "Obtainable", "acquisition_method": "Ritual"},
    {"name": "Noo My Eggs", "source": "Obtainable", "acquisition_method": "Easter Hour"},
    {"name": "Los Burritos", "source": "Unobtainable", "acquisition_method": "Los Taco Blocks"},
    {"name": "La Grande Combinasion", "source": "Obtainable", "acquisition_method": None},
    {"name": "Tacorillo Crocodillo", "source": "Obtainable", "acquisition_method": "In Stock"},
    {"name": "Mariachi Corazoni", "source": "Unobtainable", "acquisition_method": "Event"},
    {"name": "Combinas", "source": "Unobtainable", "acquisition_method": "Los Lucky Blocks"},
    {"name": "Bananito", "source": "Obtainable", "acquisition_method": None},
    {"name": "Nuclearo", "source": "Obtainable", "acquisition_method": None},
    {"name": "Dinossauro", "source": "Obtainable", "acquisition_method": None},
    {"name": "Baskite", "source": "Obtainable", "acquisition_method": "Egg Lucky Block"},
    {"name": "DJ Panda", "source": "Obtainable", "acquisition_method": None},
    {"name": "Cigno Fulgoro", "source": "Obtainable", "acquisition_method": "Divine Fuse"},
    {"name": "Churrito Bunnito", "source": "Obtainable", "acquisition_method": "Egg Lucky Block"},
    {"name": "Money Money Puggy", "source": "Obtainable", "acquisition_method": None},
    {"name": "Los Tralaledon", "source": "Unobtainable", "acquisition_method": "Los Lucky Blocks"},
    {"name": "Tralaledon", "source": "Unobtainable", "acquisition_method": "Fishing"},
    {"name": "Globa Steppa", "source": "Unobtainable", "acquisition_method": None},
    {"name": "Los Cupids", "source": "Obtainable", "acquisition_method": "Divine Fuse"},
    {"name": "Esok Sekolah", "source": "Obtainable", "acquisition_method": "Lucky Block"},
    {"name": "Los Primos", "source": "Unobtainable", "acquisition_method": "Fishing"},
    {"name": "Eviledon", "source": "Unobtainable", "acquisition_method": "Fishing"},
    {"name": "Tang Tang Keletang", "source": "Obtainable", "acquisition_method": None},
    {"name": "Ketupat Kepat", "source": "Obtainable", "acquisition_method": None},
    {"name": "Tictac Sahur", "source": "Obtainable", "acquisition_method": None},
    {"name": "Orcaledon", "source": "Unobtainable", "acquisition_method": "Fishing"},
    {"name": "Ketchuru and Musturu", "source": "Obtainable", "acquisition_method": None},
    {"name": "Rico Dinero", "source": "Unobtainable", "acquisition_method": None},
    {"name": "Lavadorito Spinito", "source": "Obtainable", "acquisition_method": None},
    {"name": "Fishino Clownino", "source": "Unobtainable", "acquisition_method": "Fishing"},
    {"name": "Garama and Madundung", "source": "Obtainable", "acquisition_method": None},
    {"name": "Hopilikalika", "source": "Obtainable", "acquisition_method": None},
    {"name": "Hopilikalako", "source": "Obtainable", "acquisition_method": "Egg Lucky Block"},
    {"name": "Spaghetti Tualetti", "source": "Obtainable", "acquisition_method": "Lucky Block"},
    {"name": "Ventoliero Pavonero", "source": "Obtainable", "acquisition_method": None},
    {"name": "Quackini Snackini", "source": "Obtainable", "acquisition_method": None},
    {"name": "Sammyni Fattini", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block"},
    {"name": "Boppin Bunny", "source": "Obtainable", "acquisition_method": "In Stock"},
    {"name": "La Food Combinas", "source": "Unobtainable", "acquisition_method": "Taco Lucky Block"},
    {"name": "Cash or Car", "source": "Obtainable", "acquisition_method": None},
    {"name": "Lahs", "source": "Unobtainable", "acquisition_method": "Los Lucky Blocks"},
    {"name": "La Secret Combinasion", "source": "Obtainable", "acquisition_method": "Lucky Block"},
    {"name": "Los Amigos", "source": "Unobtainable", "acquisition_method": "Los Taco Blocks"},
    {"name": "Burguro And Fryuro", "source": "Obtainable", "acquisition_method": None},
    {"name": "Capitano Moby", "source": "Obtainable", "acquisition_method": None},
    {"name": "Hydra Bunny", "source": "Obtainable", "acquisition_method": "Egg Lucky Block"},
    {"name": "Cerberus", "source": "Obtainable", "acquisition_method": None},
    {"name": "Celestial Pegasus", "source": "Obtainable", "acquisition_method": "Lucky Block"},
    {"name": "Dragon Cannelloni", "source": "Obtainable", "acquisition_method": None},
    {"name": "Skibidi", "source": "Obtainable", "acquisition_method": None},
    {"name": "Strawberry Elephant", "source": "Obtainable", "acquisition_method": None},
]

def categorize_brainrot(item):
    """Categorize brainrot based on acquisition method"""
    method = item.get("acquisition_method")
    if not method:
        return "Standard"
    method_lower = method.lower()
    if "lucky block" in method_lower or "lucky" in method_lower:
        return "Lucky Block"
    if "fishing" in method_lower:
        return "Fishing"
    if "ritual" in method_lower:
        return "Ritual"
    if "event" in method_lower:
        return "Event"
    if "divine" in method_lower or "fuse" in method_lower:
        return "Divine Fuse"
    if "ltm" in method_lower:
        return "LTM"
    if "egg" in method_lower or "easter" in method_lower:
        return "Easter"
    if "store" in method_lower or "stock" in method_lower:
        return "Store"
    if "sammy" in method_lower:
        return "Fat Sammy"
    if "taco" in method_lower:
        return "Taco"
    return "Other"

async def seed_brainrots():
    """Seed brainrot collection if empty"""
    count = await db.brainrots.count_documents({})
    if count == 0:
        brainrots_to_insert = []
        for i, item in enumerate(BRAINROT_DATA):
            brainrot = {
                "id": f"brainrot_{i+1}",
                "name": item["name"],
                "source": item["source"],
                "acquisition_method": item["acquisition_method"],
                "category": categorize_brainrot(item)
            }
            brainrots_to_insert.append(brainrot)
        await db.brainrots.insert_many(brainrots_to_insert)
        logger.info(f"Seeded {len(brainrots_to_insert)} brainrots")

async def seed_admin():
    """Seed admin user if not exists"""
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@example.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "admin123")
    existing = await db.users.find_one({"email": admin_email})
    if existing is None:
        hashed = hash_password(admin_password)
        await db.users.insert_one({
            "email": admin_email,
            "password_hash": hashed,
            "name": "Admin",
            "role": "admin",
            "collected_brainrots": [],
            "created_at": datetime.now(timezone.utc)
        })
        logger.info(f"Created admin user: {admin_email}")
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one(
            {"email": admin_email},
            {"$set": {"password_hash": hash_password(admin_password)}}
        )
        logger.info(f"Updated admin password for: {admin_email}")

async def create_indexes():
    """Create MongoDB indexes"""
    await db.users.create_index("email", unique=True)
    await db.login_attempts.create_index("identifier")
    await db.brainrots.create_index("id", unique=True)
    await db.brainrots.create_index("category")

@app.on_event("startup")
async def startup_event():
    await create_indexes()
    await seed_admin()
    await seed_brainrots()
    # Write test credentials
    import os
    os.makedirs("/app/memory", exist_ok=True)
    with open("/app/memory/test_credentials.md", "w") as f:
        f.write("# Test Credentials\n\n")
        f.write("## Admin Account\n")
        f.write(f"- Email: {os.environ.get('ADMIN_EMAIL', 'admin@example.com')}\n")
        f.write(f"- Password: {os.environ.get('ADMIN_PASSWORD', 'admin123')}\n")
        f.write("- Role: admin\n\n")
        f.write("## Auth Endpoints\n")
        f.write("- POST /api/auth/register\n")
        f.write("- POST /api/auth/login\n")
        f.write("- POST /api/auth/logout\n")
        f.write("- GET /api/auth/me\n")
        f.write("- POST /api/auth/refresh\n")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
