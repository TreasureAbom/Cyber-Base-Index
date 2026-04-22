from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, Depends
from fastapi.responses import StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
import os
import logging
import bcrypt
import jwt
import secrets
import httpx
import asyncio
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
    username: str
    password: str

class UserLogin(BaseModel):
    username: str
    password: str

class UserResponse(BaseModel):
    id: str
    name: str
    role: str

MASTER_PASSWORD = "TreasureCyberIndex"

class BrainrotItem(BaseModel):
    id: str
    name: str
    source: str
    acquisition_method: Optional[str] = None
    category: str
    rarity: str
    image_url: Optional[str] = None

class CollectionToggle(BaseModel):
    brainrot_id: str

class UserProgress(BaseModel):
    collected_ids: List[str]
    total: int
    collected_count: int

class StoreDiscoAssign(BaseModel):
    brainrot_id: str
    account: str

class StoreDiscoUnassign(BaseModel):
    brainrot_id: str

class BrainrotCreate(BaseModel):
    name: str
    source: str = "Obtainable"
    acquisition_method: Optional[str] = None
    rarity: str = "common"
    category: Optional[str] = None

class BrainrotUpdate(BaseModel):
    name: Optional[str] = None
    source: Optional[str] = None
    acquisition_method: Optional[str] = None
    rarity: Optional[str] = None
    category: Optional[str] = None

class SettingsUpdate(BaseModel):
    estimated_total: Optional[int] = None

class ChatMessage(BaseModel):
    message: str

class WalletUpdate(BaseModel):
    person: str
    wallets: dict

class PurchaseCreate(BaseModel):
    buyer: str
    brainrot_name: str
    amount: float
    currency: str = "USD"

CREW_MEMBERS = ["Treasure", "JJ", "Lis", "Brawli", "Zag", "Lunar", "Andi", "Mystic", "Zoe", "Jackson"]

STORE_DISCO_ACCOUNTS = [f"StoreDisco{str(i).zfill(2)}" for i in range(1, 13)]
STORE_DISCO_CAPACITY = 24

# Create FastAPI app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# Auth Router
auth_router = APIRouter(prefix="/auth")

@auth_router.post("/register")
async def register(user_data: UserRegister, request: Request, response: Response):
    # Register is the same as login with master password
    username = user_data.username.strip()
    if not username:
        raise HTTPException(status_code=400, detail="Username is required")
    if user_data.password != MASTER_PASSWORD:
        raise HTTPException(status_code=401, detail="Invalid password")
    
    user = await db.users.find_one({"name": username})
    if not user:
        user_doc = {"name": username, "role": "user", "created_at": datetime.now(timezone.utc)}
        result = await db.users.insert_one(user_doc)
        user_id = str(result.inserted_id)
    else:
        user_id = str(user["_id"])
    
    access_token = create_access_token(user_id, username)
    refresh_token = create_refresh_token(user_id)
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    return {"id": user_id, "name": username, "role": "user"}

@auth_router.post("/login")
async def login(user_data: UserLogin, request: Request, response: Response):
    username = user_data.username.strip()
    if not username:
        raise HTTPException(status_code=400, detail="Username is required")
    
    # Check master password
    if user_data.password != MASTER_PASSWORD:
        raise HTTPException(status_code=401, detail="Invalid password")
    
    # Find or create user by username
    user = await db.users.find_one({"name": username})
    if not user:
        user_doc = {
            "name": username,
            "role": "user",
            "created_at": datetime.now(timezone.utc)
        }
        result = await db.users.insert_one(user_doc)
        user_id = str(result.inserted_id)
    else:
        user_id = str(user["_id"])
    
    access_token = create_access_token(user_id, username)
    refresh_token = create_refresh_token(user_id)
    
    response.set_cookie(key="access_token", value=access_token, httponly=True, secure=False, samesite="lax", max_age=900, path="/")
    response.set_cookie(key="refresh_token", value=refresh_token, httponly=True, secure=False, samesite="lax", max_age=604800, path="/")
    
    return {"id": user_id, "name": username, "role": user.get("role", "user") if user else "user"}

@auth_router.post("/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return {"message": "Logged out"}

@auth_router.get("/me")
async def get_me(request: Request):
    user = await get_current_user(request)
    return {"id": user["_id"], "name": user.get("name", "Unknown"), "role": user.get("role", "user")}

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
        access_token = create_access_token(user_id, user.get("name", ""))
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

@api_router.get("/brainrots/rarities")
async def get_rarities():
    rarities = await db.brainrots.distinct("rarity")
    order = ["common", "rare", "epic", "legendary", "mythic", "brainrot god", "secret", "og"]
    return [r for r in order if r in rarities]

# Settings
@api_router.get("/settings")
async def get_settings():
    settings = await db.settings.find_one({"_id": "global"}, {"_id": 0})
    if not settings:
        total = await db.brainrots.count_documents({})
        settings = {"estimated_total": total}
        await db.settings.insert_one({"_id": "global", **settings})
    return settings

@api_router.put("/settings")
async def update_settings(data: SettingsUpdate, request: Request):
    await get_current_user(request)
    update = {}
    if data.estimated_total is not None:
        update["estimated_total"] = data.estimated_total
    if update:
        await db.settings.update_one({"_id": "global"}, {"$set": update}, upsert=True)
    settings = await db.settings.find_one({"_id": "global"}, {"_id": 0})
    return settings

# Brainrot CRUD
@api_router.post("/brainrots")
async def create_brainrot(data: BrainrotCreate, request: Request):
    await get_current_user(request)
    # Generate next ID - get all IDs and find max numerically (string sort doesn't work for numeric IDs)
    all_ids = await db.brainrots.find({}, {"id": 1, "_id": 0}).to_list(500)
    if all_ids:
        max_num = max(int(item["id"].split("_")[1]) for item in all_ids)
        new_id = f"brainrot_{max_num + 1}"
    else:
        new_id = "brainrot_1"

    category = data.category
    if not category:
        category = categorize_brainrot({"acquisition_method": data.acquisition_method})

    # Try to fetch image from wiki
    image_url = None
    try:
        import urllib.parse
        title = data.name.replace(" ", "_")
        api_url = f"https://stealabrainrot.fandom.com/api.php?action=query&titles={urllib.parse.quote(title)}&prop=pageimages&format=json&pithumbsize=400"
        client = await get_http_client()
        resp = await client.get(api_url)
        pages = resp.json().get("query", {}).get("pages", {})
        for page_data in pages.values():
            thumb = page_data.get("thumbnail", {})
            if thumb:
                import re
                base_match = re.match(r'(https://static\.wikia\.nocookie\.net/stealabr/images/[^/]+/[^/]+/[^/]+)', thumb.get("source", ""))
                if base_match:
                    image_url = base_match.group(1) + "/revision/latest"
    except Exception:
        pass

    brainrot = {
        "id": new_id,
        "name": data.name,
        "source": data.source,
        "acquisition_method": data.acquisition_method,
        "category": category,
        "rarity": data.rarity,
        "image_url": image_url
    }
    await db.brainrots.insert_one(brainrot)
    brainrot.pop("_id", None)
    return brainrot

@api_router.put("/brainrots/{brainrot_id}")
async def update_brainrot(brainrot_id: str, data: BrainrotUpdate, request: Request):
    await get_current_user(request)
    existing = await db.brainrots.find_one({"id": brainrot_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Brainrot not found")

    update = {}
    if data.name is not None:
        update["name"] = data.name
    if data.source is not None:
        update["source"] = data.source
    if data.acquisition_method is not None:
        update["acquisition_method"] = data.acquisition_method if data.acquisition_method != "" else None
    if data.rarity is not None:
        update["rarity"] = data.rarity
    if data.category is not None:
        update["category"] = data.category

    if update:
        await db.brainrots.update_one({"id": brainrot_id}, {"$set": update})

    result = await db.brainrots.find_one({"id": brainrot_id}, {"_id": 0})
    return result

@api_router.delete("/brainrots/{brainrot_id}")
async def delete_brainrot(brainrot_id: str, request: Request):
    await get_current_user(request)
    existing = await db.brainrots.find_one({"id": brainrot_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Brainrot not found")

    await db.brainrots.delete_one({"id": brainrot_id})

    # Clean up from global state
    state = await get_global_state()
    collected = state.get("collected_brainrots", [])
    if brainrot_id in collected:
        collected.remove(brainrot_id)
    store_disco = state.get("store_disco", {})
    for acct in STORE_DISCO_ACCOUNTS:
        acct_list = store_disco.get(acct, [])
        if brainrot_id in acct_list:
            acct_list.remove(brainrot_id)
            store_disco[acct] = acct_list
    await db.global_state.update_one({"_id": "global"}, {"$set": {"collected_brainrots": collected, "store_disco": store_disco}})

    return {"deleted": brainrot_id}

# Global Progress Routes (shared across all users)
async def get_global_state():
    """Get or create the single global state document"""
    state = await db.global_state.find_one({"_id": "global"}, {"_id": 0})
    if not state:
        state = {"collected_brainrots": [], "store_disco": {}}
        await db.global_state.insert_one({"_id": "global", **state})
    return state

@api_router.get("/progress")
async def get_progress(request: Request):
    await get_current_user(request)
    state = await get_global_state()
    collected = state.get("collected_brainrots", [])
    total = await db.brainrots.count_documents({})
    return {"collected_ids": collected, "total": total, "collected_count": len(collected)}

@api_router.post("/progress/toggle")
async def toggle_collected(data: CollectionToggle, request: Request):
    user = await get_current_user(request)
    state = await get_global_state()
    collected = state.get("collected_brainrots", [])
    
    if data.brainrot_id in collected:
        collected.remove(data.brainrot_id)
        action = "removed"
        # Also remove from StoreDisco when uncollecting
        store_disco = state.get("store_disco", {})
        for acct in STORE_DISCO_ACCOUNTS:
            acct_list = store_disco.get(acct, [])
            if data.brainrot_id in acct_list:
                acct_list.remove(data.brainrot_id)
                store_disco[acct] = acct_list
        await db.global_state.update_one(
            {"_id": "global"},
            {"$set": {"collected_brainrots": collected, "store_disco": store_disco}}
        )
    else:
        collected.append(data.brainrot_id)
        action = "added"
        await db.global_state.update_one(
            {"_id": "global"},
            {"$set": {"collected_brainrots": collected}}
        )
    
    # Log activity
    brainrot = await db.brainrots.find_one({"id": data.brainrot_id}, {"_id": 0, "name": 1, "rarity": 1})
    br_name = brainrot["name"] if brainrot else data.brainrot_id
    br_rarity = brainrot.get("rarity", "") if brainrot else ""
    user_name = user.get("name", user.get("email", "Someone"))
    activity = {
        "action": action,
        "brainrot_id": data.brainrot_id,
        "brainrot_name": br_name,
        "brainrot_rarity": br_rarity,
        "user_name": user_name,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await db.activity.insert_one(activity)
    
    # Return updated StoreDisco too
    updated_state = await get_global_state()
    sd = updated_state.get("store_disco", {})
    accounts = {}
    for acct in STORE_DISCO_ACCOUNTS:
        accounts[acct] = sd.get(acct, [])
    
    total = await db.brainrots.count_documents({})
    return {"action": action, "collected_ids": collected, "total": total, "collected_count": len(collected), "store_disco": accounts}

# Global StoreDisco Routes (shared across all users)
@api_router.get("/store-discos")
async def get_store_discos(request: Request):
    await get_current_user(request)
    state = await get_global_state()
    store_disco = state.get("store_disco", {})
    accounts = {}
    for acct in STORE_DISCO_ACCOUNTS:
        accounts[acct] = store_disco.get(acct, [])
    return {"accounts": accounts, "capacity": STORE_DISCO_CAPACITY}

@api_router.post("/store-discos/assign")
async def assign_to_store_disco(data: StoreDiscoAssign, request: Request):
    await get_current_user(request)
    if data.account not in STORE_DISCO_ACCOUNTS:
        raise HTTPException(status_code=400, detail="Invalid StoreDisco account")
    
    state = await get_global_state()
    store_disco = state.get("store_disco", {})
    
    # Remove from any existing account first
    for acct in STORE_DISCO_ACCOUNTS:
        acct_list = store_disco.get(acct, [])
        if data.brainrot_id in acct_list:
            acct_list.remove(data.brainrot_id)
            store_disco[acct] = acct_list
    
    # Check capacity
    target_list = store_disco.get(data.account, [])
    if len(target_list) >= STORE_DISCO_CAPACITY:
        raise HTTPException(status_code=400, detail=f"{data.account} is full ({STORE_DISCO_CAPACITY}/{STORE_DISCO_CAPACITY})")
    
    target_list.append(data.brainrot_id)
    store_disco[data.account] = target_list
    
    await db.global_state.update_one(
        {"_id": "global"},
        {"$set": {"store_disco": store_disco}}
    )
    
    accounts = {}
    for acct in STORE_DISCO_ACCOUNTS:
        accounts[acct] = store_disco.get(acct, [])
    return {"accounts": accounts, "capacity": STORE_DISCO_CAPACITY}

@api_router.post("/store-discos/unassign")
async def unassign_from_store_disco(data: StoreDiscoUnassign, request: Request):
    await get_current_user(request)
    state = await get_global_state()
    store_disco = state.get("store_disco", {})
    
    for acct in STORE_DISCO_ACCOUNTS:
        acct_list = store_disco.get(acct, [])
        if data.brainrot_id in acct_list:
            acct_list.remove(data.brainrot_id)
            store_disco[acct] = acct_list
    
    await db.global_state.update_one(
        {"_id": "global"},
        {"$set": {"store_disco": store_disco}}
    )
    
    accounts = {}
    for acct in STORE_DISCO_ACCOUNTS:
        accounts[acct] = store_disco.get(acct, [])
    return {"accounts": accounts, "capacity": STORE_DISCO_CAPACITY}

# Chat Routes
@api_router.get("/chat")
async def get_chat(request: Request):
    await get_current_user(request)
    messages = await db.chat.find({}, {"_id": 0}).sort("timestamp", -1).limit(50).to_list(50)
    messages.reverse()
    return messages

@api_router.post("/chat")
async def send_chat(data: ChatMessage, request: Request):
    user = await get_current_user(request)
    msg = {
        "user_name": user.get("name", user.get("email", "Unknown")),
        "message": data.message[:500],
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await db.chat.insert_one(msg)
    msg.pop("_id", None)
    return msg

# Activity Feed
@api_router.get("/activity")
async def get_activity(request: Request):
    await get_current_user(request)
    activities = await db.activity.find({}, {"_id": 0}).sort("timestamp", -1).limit(100).to_list(100)
    return activities

# Missing Brainrots
@api_router.get("/brainrots/missing")
async def get_missing_brainrots(request: Request):
    await get_current_user(request)
    state = await get_global_state()
    collected = set(state.get("collected_brainrots", []))
    all_brainrots = await db.brainrots.find({}, {"_id": 0, "id": 1, "name": 1, "rarity": 1}).to_list(500)
    missing = [b for b in all_brainrots if b["id"] not in collected]
    return missing

# Payments / Wallet Routes
@api_router.get("/payments/wallets")
async def get_wallets(request: Request):
    await get_current_user(request)
    doc = await db.payments.find_one({"_id": "wallets"}, {"_id": 0})
    if not doc:
        doc = {"members": {m: {} for m in CREW_MEMBERS}}
        await db.payments.insert_one({"_id": "wallets", **doc})
    return doc

@api_router.put("/payments/wallets")
async def update_wallet(data: WalletUpdate, request: Request):
    await get_current_user(request)
    if data.person not in CREW_MEMBERS:
        raise HTTPException(status_code=400, detail="Unknown crew member")
    await db.payments.update_one(
        {"_id": "wallets"},
        {"$set": {f"members.{data.person}": data.wallets}},
        upsert=True
    )
    doc = await db.payments.find_one({"_id": "wallets"}, {"_id": 0})
    return doc

@api_router.get("/payments/purchases")
async def get_purchases(request: Request):
    await get_current_user(request)
    purchases = await db.purchases.find({}, {"_id": 0}).sort("timestamp", -1).limit(100).to_list(100)
    return purchases

@api_router.post("/payments/purchases")
async def add_purchase(data: PurchaseCreate, request: Request):
    user = await get_current_user(request)
    split = round(data.amount / len(CREW_MEMBERS), 2)
    purchase = {
        "buyer": data.buyer,
        "brainrot_name": data.brainrot_name,
        "amount": data.amount,
        "currency": data.currency,
        "split": split,
        "members": CREW_MEMBERS,
        "paid": {m: (m == data.buyer) for m in CREW_MEMBERS},
        "added_by": user.get("name", "Unknown"),
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await db.purchases.insert_one(purchase)
    purchase.pop("_id", None)
    return purchase

@api_router.delete("/payments/purchases/{timestamp}")
async def delete_purchase(timestamp: str, request: Request):
    await get_current_user(request)
    r = await db.purchases.delete_one({"timestamp": timestamp})
    return {"deleted": r.deleted_count}

class TogglePaid(BaseModel):
    timestamp: str
    person: str

@api_router.post("/payments/purchases/toggle-paid")
async def toggle_paid(data: TogglePaid, request: Request):
    await get_current_user(request)
    doc = await db.purchases.find_one({"timestamp": data.timestamp})
    if not doc:
        raise HTTPException(status_code=404, detail="Purchase not found")
    paid = doc.get("paid", {})
    paid[data.person] = not paid.get(data.person, False)
    await db.purchases.update_one({"timestamp": data.timestamp}, {"$set": {"paid": paid}})
    return {"paid": paid}

# Image proxy to bypass Fandom hotlink protection
_image_cache = {}
_http_client = None

async def get_http_client():
    global _http_client
    if _http_client is None:
        _http_client = httpx.AsyncClient(timeout=15.0, follow_redirects=True)
    return _http_client

@api_router.get("/images/{brainrot_id}")
async def proxy_image(brainrot_id: str):
    # Check memory cache
    if brainrot_id in _image_cache:
        data, content_type = _image_cache[brainrot_id]
        return Response(content=data, media_type=content_type, headers={"Cache-Control": "public, max-age=86400"})
    
    # Look up the brainrot's image URL from DB
    brainrot = await db.brainrots.find_one({"id": brainrot_id}, {"_id": 0, "image_url": 1})
    if not brainrot or not brainrot.get("image_url"):
        raise HTTPException(status_code=404, detail="Image not found")
    
    image_url = brainrot["image_url"]
    
    try:
        client = await get_http_client()
        resp = await client.get(image_url, headers={"User-Agent": "Mozilla/5.0"})
        if resp.status_code != 200:
            raise HTTPException(status_code=404, detail="Image fetch failed")
        
        content_type = resp.headers.get("content-type", "image/png")
        data = resp.content
        
        # Cache in memory (limit to ~50MB total)
        if len(_image_cache) < 250:
            _image_cache[brainrot_id] = (data, content_type)
        
        return Response(content=data, media_type=content_type, headers={"Cache-Control": "public, max-age=86400"})
    except httpx.RequestError:
        raise HTTPException(status_code=502, detail="Failed to fetch image")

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

# Complete Brainrot data from user's spreadsheet with rarity
BRAINROT_DATA = [
    # COMMON
    {"name": "Noobini Pizzanini", "source": "Obtainable", "acquisition_method": None, "rarity": "common"},
    {"name": "Lirilì Larilà", "source": "Obtainable", "acquisition_method": "StoreDisco01, StoreDisco09", "rarity": "common"},
    {"name": "Tim Cheese", "source": "Obtainable", "acquisition_method": "StoreDisco02, StoreDisco10", "rarity": "common"},
    {"name": "Fluriflura", "source": "Obtainable", "acquisition_method": "StoreDisco03, StoreDisco11", "rarity": "common"},
    {"name": "Talpa Di Fero", "source": "Obtainable", "acquisition_method": "StoreDisco04, StoreDisco12", "rarity": "common"},
    {"name": "Svinina Bombardino", "source": "Obtainable", "acquisition_method": "StoreDisco05", "rarity": "common"},
    {"name": "Pipi Kiwi", "source": "Obtainable", "acquisition_method": "StoreDisco06", "rarity": "common"},
    # RARE
    {"name": "Trippi Troppi", "source": "Obtainable", "acquisition_method": "StoreDisco07", "rarity": "rare"},
    {"name": "Gangster Footera", "source": "Obtainable", "acquisition_method": "StoreDisco08", "rarity": "rare"},
    {"name": "Bandito Bobritto", "source": "Obtainable", "acquisition_method": None, "rarity": "rare"},
    {"name": "Boneca Ambalabu", "source": "Obtainable", "acquisition_method": None, "rarity": "rare"},
    {"name": "Cacto Hipopotamo", "source": "Obtainable", "acquisition_method": None, "rarity": "rare"},
    {"name": "Ta Ta Ta Ta Sahur", "source": "Obtainable", "acquisition_method": None, "rarity": "rare"},
    {"name": "Tric Trac Baraboom", "source": "Obtainable", "acquisition_method": None, "rarity": "rare"},
    # EPIC
    {"name": "Cappuccino Assassino", "source": "Obtainable", "acquisition_method": None, "rarity": "epic"},
    {"name": "Brr Brr Patapim", "source": "Obtainable", "acquisition_method": None, "rarity": "epic"},
    {"name": "Avocadini Antilopini", "source": "Obtainable", "acquisition_method": None, "rarity": "epic"},
    {"name": "Trulimero Trulicina", "source": "Obtainable", "acquisition_method": None, "rarity": "epic"},
    {"name": "Bambini Crostini", "source": "Obtainable", "acquisition_method": None, "rarity": "epic"},
    {"name": "Bananita Dolphinita", "source": "Obtainable", "acquisition_method": None, "rarity": "epic"},
    {"name": "Perochello Lemonchello", "source": "Obtainable", "acquisition_method": None, "rarity": "epic"},
    {"name": "Brri Brri Bicus Dicus Bombicus", "source": "Obtainable", "acquisition_method": None, "rarity": "epic"},
    {"name": "Avocadini Guffo", "source": "Obtainable", "acquisition_method": None, "rarity": "epic"},
    {"name": "Salamino Penguino", "source": "Obtainable", "acquisition_method": None, "rarity": "epic"},
    {"name": "Wombo Rollo", "source": "Obtainable", "acquisition_method": None, "rarity": "epic"},
    # LEGENDARY
    {"name": "Burbaloni Loliloli", "source": "Obtainable", "acquisition_method": None, "rarity": "legendary"},
    {"name": "Chimpanzini Bananini", "source": "Obtainable", "acquisition_method": None, "rarity": "legendary"},
    {"name": "Ballerina Cappuccina", "source": "Obtainable", "acquisition_method": None, "rarity": "legendary"},
    {"name": "Chef Crabracadabra", "source": "Obtainable", "acquisition_method": None, "rarity": "legendary"},
    {"name": "Lionel Cactuseli", "source": "Obtainable", "acquisition_method": None, "rarity": "legendary"},
    {"name": "Glorbo Fruttodrillo", "source": "Obtainable", "acquisition_method": None, "rarity": "legendary"},
    {"name": "Quivioli Ameleonni", "source": "Obtainable", "acquisition_method": None, "rarity": "legendary"},
    {"name": "Blueberrinni Octopusini", "source": "Obtainable", "acquisition_method": None, "rarity": "legendary"},
    {"name": "Pipi Potato", "source": "Obtainable", "acquisition_method": None, "rarity": "legendary"},
    {"name": "Strawberrelli Flamingelli", "source": "Obtainable", "acquisition_method": None, "rarity": "legendary"},
    {"name": "Pandaccini Bananini", "source": "Obtainable", "acquisition_method": None, "rarity": "legendary"},
    {"name": "Sigma Boy", "source": "Obtainable", "acquisition_method": None, "rarity": "legendary"},
    {"name": "Puffaball", "source": "Unobtainable", "acquisition_method": "Fishing", "rarity": "legendary"},
    # MYTHIC
    {"name": "Frigo Camelo", "source": "Obtainable", "acquisition_method": None, "rarity": "mythic"},
    {"name": "Orangutini Ananassini", "source": "Obtainable", "acquisition_method": None, "rarity": "mythic"},
    {"name": "Rhino Toasterino", "source": "Obtainable", "acquisition_method": None, "rarity": "mythic"},
    {"name": "Bombardiro Crocodilo", "source": "Obtainable", "acquisition_method": None, "rarity": "mythic"},
    {"name": "Spioniro Golubiro", "source": "Obtainable", "acquisition_method": "Lucky Block", "rarity": "mythic"},
    {"name": "Bombombini Gusini", "source": "Obtainable", "acquisition_method": None, "rarity": "mythic"},
    {"name": "Zibra Zubra Zibralini", "source": "Obtainable", "acquisition_method": "Lucky Block", "rarity": "mythic"},
    {"name": "Tigrilini Watermelini", "source": "Obtainable", "acquisition_method": "Lucky Block", "rarity": "mythic"},
    {"name": "Cavallo Virtuoso", "source": "Obtainable", "acquisition_method": None, "rarity": "mythic"},
    {"name": "Gorillo Watermelondrillo", "source": "Obtainable", "acquisition_method": None, "rarity": "mythic"},
    {"name": "Lerulerulerule", "source": "Obtainable", "acquisition_method": None, "rarity": "mythic"},
    {"name": "Te Te Te Sahur", "source": "Obtainable", "acquisition_method": None, "rarity": "mythic"},
    {"name": "Tracoducotulu Delapeladustuz", "source": "Obtainable", "acquisition_method": None, "rarity": "mythic"},
    {"name": "Cachorrito Melonito", "source": "Obtainable", "acquisition_method": None, "rarity": "mythic"},
    {"name": "Carloo", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block", "rarity": "mythic"},
    {"name": "Carrotini Brainini", "source": "Obtainable", "acquisition_method": "Lucky Block", "rarity": "mythic"},
    {"name": "Toiletto Focaccino", "source": "Obtainable", "acquisition_method": None, "rarity": "mythic"},
    {"name": "Bananito Bandito", "source": "Obtainable", "acquisition_method": "Lucky Block", "rarity": "mythic"},
    # BRAINROT GOD
    {"name": "Cocofanto Elefanto", "source": "Obtainable", "acquisition_method": None, "rarity": "brainrot god"},
    {"name": "Girafa Celestre", "source": "Obtainable", "acquisition_method": None, "rarity": "brainrot god"},
    {"name": "Chihuanini Taconini", "source": "Unobtainable", "acquisition_method": "Taco Lucky Block", "rarity": "brainrot god"},
    {"name": "Tralalero Tralala", "source": "Obtainable", "acquisition_method": None, "rarity": "brainrot god"},
    {"name": "Los Crocodillitos", "source": "Obtainable", "acquisition_method": "Ritual", "rarity": "brainrot god"},
    {"name": "Tigroligre Frutonni", "source": "Obtainable", "acquisition_method": "Lucky Block", "rarity": "brainrot god"},
    {"name": "Odin Din Din Dun", "source": "Obtainable", "acquisition_method": None, "rarity": "brainrot god"},
    {"name": "Tipi Topi Taco", "source": "Unobtainable", "acquisition_method": "Fat Sammy", "rarity": "brainrot god"},
    {"name": "Alessio", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block", "rarity": "brainrot god"},
    {"name": "Orcalero Orcala", "source": "Obtainable", "acquisition_method": "Lucky Block", "rarity": "brainrot god"},
    {"name": "Tralalita Tralala", "source": "Obtainable", "acquisition_method": None, "rarity": "brainrot god"},
    {"name": "Trenostruzzo Turbo 3000", "source": "Obtainable", "acquisition_method": None, "rarity": "brainrot god"},
    {"name": "Urubini Flamenguini", "source": "Obtainable", "acquisition_method": "LTM", "rarity": "brainrot god"},
    {"name": "Capi Taco", "source": "Unobtainable", "acquisition_method": "Fat Sammy", "rarity": "brainrot god"},
    {"name": "Los Chihuaninis", "source": "Unobtainable", "acquisition_method": "Los Taco Blocks", "rarity": "brainrot god"},
    {"name": "Gattito Tacoto", "source": "Unobtainable", "acquisition_method": "Taco Lucky Block", "rarity": "brainrot god"},
    {"name": "Trippi Troppi Troppa Trippa", "source": "Obtainable", "acquisition_method": None, "rarity": "brainrot god"},
    {"name": "Ballerino Lololo", "source": "Obtainable", "acquisition_method": None, "rarity": "brainrot god"},
    {"name": "Bulbito Bandito Traktorito", "source": "Obtainable", "acquisition_method": "Lucky Block", "rarity": "brainrot god"},
    {"name": "Los Tungtungtungcitos", "source": "Unobtainable", "acquisition_method": "Los Lucky Blocks", "rarity": "brainrot god"},
    {"name": "Pakrahmatmamat", "source": "Obtainable", "acquisition_method": None, "rarity": "brainrot god"},
    {"name": "Los Bombinitos", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block", "rarity": "brainrot god"},
    {"name": "Bombardini Tortinii", "source": "Unobtainable", "acquisition_method": "Fat Sammy", "rarity": "brainrot god"},
    {"name": "Pakrahmatmatina", "source": "Unobtainable", "acquisition_method": "Event", "rarity": "brainrot god"},
    {"name": "Piccione Macchina", "source": "Obtainable", "acquisition_method": None, "rarity": "brainrot god"},
    {"name": "Tractoro Dinosauro", "source": "Obtainable", "acquisition_method": None, "rarity": "brainrot god"},
    {"name": "Crabbo Limonetta", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block", "rarity": "brainrot god"},
    {"name": "Los Orcalitos", "source": "Obtainable", "acquisition_method": "Ritual", "rarity": "brainrot god"},
    {"name": "Orcalita Orcala", "source": "Unobtainable", "acquisition_method": "Fishing", "rarity": "brainrot god"},
    {"name": "Cacasito Satalito", "source": "Obtainable", "acquisition_method": None, "rarity": "brainrot god"},
    {"name": "Aquanaut", "source": "Obtainable", "acquisition_method": None, "rarity": "brainrot god"},
    {"name": "Corn Corn Corn Sahur", "source": "Unobtainable", "acquisition_method": "Event", "rarity": "brainrot god"},
    {"name": "Squalanana", "source": "Unobtainable", "acquisition_method": "Fishing", "rarity": "brainrot god"},
    {"name": "Granchiello Spiritell", "source": "Unobtainable", "acquisition_method": "Fishing", "rarity": "brainrot god"},
    {"name": "Los Tipi Tacos", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block", "rarity": "brainrot god"},
    {"name": "Bunny Tralala", "source": "Obtainable", "acquisition_method": "Egg Lucky Block", "rarity": "brainrot god"},
    {"name": "Los Gattitos", "source": "Unobtainable", "acquisition_method": "Los Taco Blocks", "rarity": "brainrot god"},
    {"name": "Mastodontico Telepiedone", "source": "Obtainable", "acquisition_method": "Lucky Block", "rarity": "brainrot god"},
    {"name": "Bambu Bambu Sahur", "source": "Unobtainable", "acquisition_method": "Event", "rarity": "brainrot god"},
    {"name": "Brasilini Berimbini", "source": "Unobtainable", "acquisition_method": "Event", "rarity": "brainrot god"},
    {"name": "Belula Beluga", "source": "Unobtainable", "acquisition_method": "Fishing", "rarity": "brainrot god"},
    {"name": "Krupuk Pagi Pagi", "source": "Unobtainable", "acquisition_method": "Event", "rarity": "brainrot god"},
    {"name": "Tentacolo Tecnico", "source": "Unobtainable", "acquisition_method": "Fishing", "rarity": "brainrot god"},
    {"name": "Pop Pop Sahur", "source": "Obtainable", "acquisition_method": "Lucky Block", "rarity": "brainrot god"},
    {"name": "Appelini", "source": "Obtainable", "acquisition_method": None, "rarity": "brainrot god"},
    # SECRET
    {"name": "Eggdin Egg Egg Dun", "source": "Obtainable", "acquisition_method": "Egg Lucky Block", "rarity": "secret"},
    {"name": "Dumborino Miracello", "source": "Obtainable", "acquisition_method": "Divine Fuse", "rarity": "secret"},
    {"name": "Los Matteos", "source": "Obtainable", "acquisition_method": "Ritual", "rarity": "secret"},
    {"name": "Karkerkar Kurkur", "source": "Obtainable", "acquisition_method": "LTM", "rarity": "secret"},
    {"name": "La Vacca Saturno Saturnita", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Bisonte Giuppitere", "source": "Unobtainable", "acquisition_method": "Event", "rarity": "secret"},
    {"name": "Sammyni Spyderini", "source": "Unobtainable", "acquisition_method": "Event", "rarity": "secret"},
    {"name": "Torrtuginni Dragonfrutini", "source": "Obtainable", "acquisition_method": "Lucky Block", "rarity": "secret"},
    {"name": "Dul Dul Dul", "source": "Obtainable", "acquisition_method": "LTM", "rarity": "secret"},
    {"name": "Blackhole Goat", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block", "rarity": "secret"},
    {"name": "Chachechi", "source": "Obtainable", "acquisition_method": "LTM", "rarity": "secret"},
    {"name": "Los Spyderinis", "source": "Obtainable", "acquisition_method": "Ritual", "rarity": "secret"},
    {"name": "Extinct Tralalero", "source": "Unobtainable", "acquisition_method": "Fishing", "rarity": "secret"},
    {"name": "La Cucaracha", "source": "Obtainable", "acquisition_method": "LTM", "rarity": "secret"},
    {"name": "Zombie Tralala", "source": "Unobtainable", "acquisition_method": "Fishing", "rarity": "secret"},
    {"name": "Los Tortus", "source": "Unobtainable", "acquisition_method": "Los Lucky Blocks", "rarity": "secret"},
    {"name": "Los Tralaleritos", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Boatito Auratito", "source": "Unobtainable", "acquisition_method": "Event", "rarity": "secret"},
    {"name": "Guerriro Digitale", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block", "rarity": "secret"},
    {"name": "Yess my examine", "source": "Obtainable", "acquisition_method": "Ritual", "rarity": "secret"},
    {"name": "Job Job Job Sahur", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Los Karkeritos", "source": "Obtainable", "acquisition_method": "Ritual", "rarity": "secret"},
    {"name": "Las Vaquitas Saturnitas", "source": "Obtainable", "acquisition_method": "Ritual", "rarity": "secret"},
    {"name": "Fishboard", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Buntteo", "source": "Obtainable", "acquisition_method": "Easter Hour", "rarity": "secret"},
    {"name": "Graipuss Medussi", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "1x1x1x1", "source": "Obtainable", "acquisition_method": "Ritual", "rarity": "secret"},
    {"name": "Los Cucarachas", "source": "Unobtainable", "acquisition_method": "Los Taco Blocks", "rarity": "secret"},
    {"name": "Easter Easter Easter Sahur", "source": "Obtainable", "acquisition_method": "Egg Lucky Block", "rarity": "secret"},
    {"name": "Tung Tung Tung Sahur", "source": "Unobtainable", "acquisition_method": "Event", "rarity": "secret"},
    {"name": "Berryno", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Los Jobcitos", "source": "Unobtainable", "acquisition_method": "Los Lucky Blocks", "rarity": "secret"},
    {"name": "Nooo My Hotspot", "source": "Unobtainable", "acquisition_method": "Fat Sammy", "rarity": "secret"},
    {"name": "Noo my examine", "source": "Obtainable", "acquisition_method": "Ritual", "rarity": "secret"},
    {"name": "To to to Sahur", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Bunny Bunny Bunny Sahur", "source": "Obtainable", "acquisition_method": "Easter Hour", "rarity": "secret"},
    {"name": "Pot Hotspot", "source": "Obtainable", "acquisition_method": "Lucky Block", "rarity": "secret"},
    {"name": "Horegini Boom", "source": "Unobtainable", "acquisition_method": "Event", "rarity": "secret"},
    {"name": "Quesadilla Crocodila", "source": "Unobtainable", "acquisition_method": "Taco Lucky Block", "rarity": "secret"},
    {"name": "Chicleteira Bicicleteira", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Burrito Bandito", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block", "rarity": "secret"},
    {"name": "Chicleteirina Bicicleteirina", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Los Bunitos", "source": "Obtainable", "acquisition_method": "Egg Lucky Block", "rarity": "secret"},
    {"name": "Los Quesadillas", "source": "Unobtainable", "acquisition_method": "Los Taco Blocks", "rarity": "secret"},
    {"name": "Serafinna Medusella", "source": "Obtainable", "acquisition_method": "Divine Fuse", "rarity": "secret"},
    {"name": "Los Nooo My Hotspotsitos", "source": "Unobtainable", "acquisition_method": "Taco Lucky Block", "rarity": "secret"},
    {"name": "Rang Ring Bus", "source": "Unobtainable", "acquisition_method": "Event", "rarity": "secret"},
    {"name": "Los Mi Gatitos", "source": "Obtainable", "acquisition_method": "Ritual", "rarity": "secret"},
    {"name": "Strawberrita", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Guest 666", "source": "Obtainable", "acquisition_method": "Ritual", "rarity": "secret"},
    {"name": "Los Chicleteiras", "source": "Obtainable", "acquisition_method": "Ritual", "rarity": "secret"},
    {"name": "Noo my Eggs", "source": "Obtainable", "acquisition_method": "Easter Hour", "rarity": "secret"},
    {"name": "67", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block", "rarity": "secret"},
    {"name": "Los Burritos", "source": "Unobtainable", "acquisition_method": "Los Taco Blocks", "rarity": "secret"},
    {"name": "La Grande Combinasion", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Tacorillo Crocodillo", "source": "Obtainable", "acquisition_method": "In Stock", "rarity": "secret"},
    {"name": "Mariachi Corazoni", "source": "Unobtainable", "acquisition_method": "Event", "rarity": "secret"},
    {"name": "Los Combinasionas", "source": "Unobtainable", "acquisition_method": "Los Lucky Blocks", "rarity": "secret"},
    {"name": "Bananito", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Nuclearo Dinossauro", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Baskito", "source": "Obtainable", "acquisition_method": "Egg Lucky Block", "rarity": "secret"},
    {"name": "DJ Panda", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Cigno Fulgoro", "source": "Obtainable", "acquisition_method": "Divine Fuse", "rarity": "secret"},
    {"name": "Churrito Bunnito", "source": "Obtainable", "acquisition_method": "Egg Lucky Block", "rarity": "secret"},
    {"name": "Money Money Puggy", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Los 67", "source": "Unobtainable", "acquisition_method": "Los Lucky Blocks", "rarity": "secret"},
    {"name": "Tralaledon", "source": "Unobtainable", "acquisition_method": "Fishing", "rarity": "secret"},
    {"name": "Globa Steppa", "source": "Unobtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Los Cupids", "source": "Obtainable", "acquisition_method": "Divine Fuse", "rarity": "secret"},
    {"name": "Esok Sekolah", "source": "Obtainable", "acquisition_method": "Lucky Block", "rarity": "secret"},
    {"name": "Los Primos", "source": "Unobtainable", "acquisition_method": "Fishing", "rarity": "secret"},
    {"name": "Eviledon", "source": "Unobtainable", "acquisition_method": "Fishing", "rarity": "secret"},
    {"name": "Tang Tang Keletang", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Ketupat Kepat", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Tictac Sahur", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Orcaledon", "source": "Unobtainable", "acquisition_method": "Fishing", "rarity": "secret"},
    {"name": "Ketchuru and Musturu", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Rico Dinero", "source": "Unobtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Lavadorito Spinito", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Fishino Clownino", "source": "Unobtainable", "acquisition_method": "Fishing", "rarity": "secret"},
    {"name": "Garama and Madundung", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Hopilikalika Hopilikalako", "source": "Obtainable", "acquisition_method": "Egg Lucky Block", "rarity": "secret"},
    {"name": "Spaghetti Tualetti", "source": "Obtainable", "acquisition_method": "Lucky Block", "rarity": "secret"},
    {"name": "Ventoliero Pavonero", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Quackini Snackini", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Sammyni Fattini", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block", "rarity": "secret"},
    {"name": "Boppin Bunny", "source": "Obtainable", "acquisition_method": "In Stock", "rarity": "secret"},
    {"name": "La Food Combinasion", "source": "Unobtainable", "acquisition_method": "Taco Lucky Block", "rarity": "secret"},
    {"name": "Cash or Card", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Los Sekolahs", "source": "Unobtainable", "acquisition_method": "Los Lucky Blocks", "rarity": "secret"},
    {"name": "La Secret Combinasion", "source": "Obtainable", "acquisition_method": "Lucky Block", "rarity": "secret"},
    {"name": "Los Amigos", "source": "Unobtainable", "acquisition_method": "Los Taco Blocks", "rarity": "secret"},
    {"name": "Burguro And Fryuro", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Capitano Moby", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Hydra Bunny", "source": "Obtainable", "acquisition_method": "Egg Lucky Block", "rarity": "secret"},
    {"name": "Cerberus", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Celestial Pegasus", "source": "Obtainable", "acquisition_method": "Lucky Block", "rarity": "secret"},
    # OG
    {"name": "Dragon Cannelloni", "source": "Obtainable", "acquisition_method": None, "rarity": "secret"},
    {"name": "Skibidi Toilet", "source": "Obtainable", "acquisition_method": None, "rarity": "og"},
    {"name": "Meowl", "source": "Obtainable", "acquisition_method": None, "rarity": "og"},
    {"name": "Strawberry Elephant", "source": "Obtainable", "acquisition_method": None, "rarity": "og"},
    # Cyber Craft
    {"name": "Grillini Spyderini", "source": "Obtainable", "acquisition_method": "Cyber Craft", "rarity": "legendary"},
    {"name": "Los Chilis", "source": "Obtainable", "acquisition_method": "Cyber Craft", "rarity": "legendary"},
    {"name": "Gym Bros", "source": "Obtainable", "acquisition_method": "Cyber Craft", "rarity": "legendary"},
    {"name": "Pretzo Robo", "source": "Obtainable", "acquisition_method": "Cyber Craft", "rarity": "legendary"},
    {"name": "Robotto Axolotto", "source": "Obtainable", "acquisition_method": "Cyber Craft", "rarity": "legendary"},
    {"name": "Digi Narwhal", "source": "Obtainable", "acquisition_method": "Cyber Craft", "rarity": "legendary"},
    {"name": "Tirilikalika Bros", "source": "Obtainable", "acquisition_method": "Cyber Craft", "rarity": "legendary"},
    {"name": "Los Noobinis", "source": "Obtainable", "acquisition_method": "Cyber Craft", "rarity": "rare"},
    {"name": "Bandito Axolito", "source": "Obtainable", "acquisition_method": "Cyber Craft", "rarity": "rare"},
    # New from PDF - Common
    {"name": "Noobini Santanini", "source": "Unobtainable", "acquisition_method": "Santa Fuse", "rarity": "common"},
    {"name": "Raccooni Jandelini", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block", "rarity": "common"},
    {"name": "Tartaragno", "source": "Unobtainable", "acquisition_method": "Witch Fuse", "rarity": "common"},
    {"name": "Pipi Corni", "source": "Unobtainable", "acquisition_method": "Fuse Machine", "rarity": "common"},
    {"name": "Holy Arepa", "source": "Obtainable", "acquisition_method": "Divine Fuse", "rarity": "common"},
    {"name": "Cupcake Koala", "source": "Unobtainable", "acquisition_method": "Brainrot Trader", "rarity": "common"},
    {"name": "Frogo Elfo", "source": "Unobtainable", "acquisition_method": "Santa Fuse", "rarity": "common"},
    {"name": "Pipi Avocado", "source": "Unobtainable", "acquisition_method": "Fuse Machine", "rarity": "common"},
    {"name": "Pengolino Nuvoletto", "source": "Obtainable", "acquisition_method": "Divine Fuse", "rarity": "common"},
    {"name": "Pinealotto Fruttarino", "source": "Unobtainable", "acquisition_method": "Witch Fuse", "rarity": "common"},
    # New from PDF - Rare
    {"name": "Malame Amarele", "source": "Unobtainable", "acquisition_method": "Craft Machine", "rarity": "rare"},
    {"name": "Ti Ti Ti Sahur", "source": "Unobtainable", "acquisition_method": "Fuse Machine", "rarity": "rare"},
    {"name": "Mangolini Parrocini", "source": "Unobtainable", "acquisition_method": "Brainrot Trader", "rarity": "rare"},
    {"name": "Frogato Pirato", "source": "Unobtainable", "acquisition_method": "Witch Fuse", "rarity": "rare"},
    {"name": "Gato Celesto", "source": "Obtainable", "acquisition_method": "Divine Fuse", "rarity": "rare"},
    {"name": "Doi Doi Do", "source": "Unobtainable", "acquisition_method": "Brainrot Trader", "rarity": "rare"},
    {"name": "Penguin Tree", "source": "Unobtainable", "acquisition_method": "Santa Fuse", "rarity": "rare"},
    {"name": "Penguino Cocosino", "source": "Unobtainable", "acquisition_method": "Fuse Machine", "rarity": "rare"},
    {"name": "Mummio Rappitto", "source": "Unobtainable", "acquisition_method": "Witch Fuse", "rarity": "rare"},
    # New from PDF - Epic
    {"name": "Clickerino Crabo", "source": "Unobtainable", "acquisition_method": "Brainrot Trader", "rarity": "epic"},
    {"name": "Caramello Filtrello", "source": "Unobtainable", "acquisition_method": "Craft Machine", "rarity": "epic"},
    {"name": "Cocosini Mama", "source": "Unobtainable", "acquisition_method": "Fuse Machine", "rarity": "epic"},
    {"name": "Quackula", "source": "Unobtainable", "acquisition_method": "Witch Fuse", "rarity": "epic"},
    {"name": "Pi Pi Watermelon", "source": "Unobtainable", "acquisition_method": "Fuse Machine", "rarity": "epic"},
    {"name": "Buho del Cielo", "source": "Obtainable", "acquisition_method": "Divine Fuse", "rarity": "epic"},
    {"name": "Chocco Bunny", "source": "Unobtainable", "acquisition_method": "Santa Fuse", "rarity": "epic"},
    {"name": "Sigma Girl", "source": "Unobtainable", "acquisition_method": "Brainrot Trader", "rarity": "epic"},
    {"name": "Sealo Regalo", "source": "Unobtainable", "acquisition_method": "Santa Fuse", "rarity": "epic"},
    {"name": "Electro Quacko", "source": "Obtainable", "acquisition_method": "Craft Machine", "rarity": "epic"},
    {"name": "Buho de Fuego", "source": "Unobtainable", "acquisition_method": "Witch Fuse", "rarity": "epic"},
    {"name": "Seraphino Gruyero", "source": "Obtainable", "acquisition_method": "Divine Fuse", "rarity": "epic"},
    # New from PDF - Legendary
    {"name": "Brutto Gialutto", "source": "Unobtainable", "acquisition_method": "Craft Machine", "rarity": "legendary"},
    {"name": "Avocadorilla", "source": "Unobtainable", "acquisition_method": "Fuse Machine", "rarity": "legendary"},
    {"name": "Gorillo Subwoofero", "source": "Unobtainable", "acquisition_method": "Craft Machine", "rarity": "legendary"},
    {"name": "Stoppo Luminino", "source": "Unobtainable", "acquisition_method": "Brainrot Trader", "rarity": "legendary"},
    {"name": "Tob Tobi Tobi", "source": "Unobtainable", "acquisition_method": "Fuse Machine", "rarity": "legendary"},
    {"name": "Ganganzelli Trulala", "source": "Unobtainable", "acquisition_method": "Fuse Machine", "rarity": "legendary"},
    {"name": "Rhino Helicopterino", "source": "Unobtainable", "acquisition_method": "Craft Machine", "rarity": "legendary"},
    {"name": "Magi Ribbitini", "source": "Unobtainable", "acquisition_method": "Witch Fuse", "rarity": "legendary"},
    {"name": "Spongini Quackini", "source": "Unobtainable", "acquisition_method": "Fuse Machine", "rarity": "legendary"},
    {"name": "Harpuccino", "source": "Unobtainable", "acquisition_method": "Admin Lucky Block", "rarity": "legendary"},
    {"name": "Centrucci Nuclucci", "source": "Obtainable", "acquisition_method": "Lucky Block", "rarity": "legendary"},
    {"name": "Jacko Spaventosa", "source": "Obtainable", "acquisition_method": "Witch Fuse", "rarity": "legendary"},
    {"name": "Berenjello Angello", "source": "Obtainable", "acquisition_method": "Divine Fuse", "rarity": "legendary"},
    {"name": "Orbi Mochi", "source": "Obtainable", "acquisition_method": "Craft Machine", "rarity": "legendary"},
    {"name": "Gattatino Nyanino", "source": "Obtainable", "acquisition_method": "LTM", "rarity": "legendary"},
    {"name": "Matteo", "source": "Obtainable", "acquisition_method": "LTM", "rarity": "legendary"},
    {"name": "Money Money Man", "source": "Unobtainable", "acquisition_method": "Brainrot Trader", "rarity": "legendary"},
    {"name": "Espresso Signora", "source": "Obtainable", "acquisition_method": "LTM", "rarity": "legendary"},
    {"name": "Unclito Samito", "source": "Unobtainable", "acquisition_method": "Event", "rarity": "legendary"},
    {"name": "Tukanno Bananno", "source": "Unobtainable", "acquisition_method": "Fuse Machine", "rarity": "legendary"},
    {"name": "Extinct Ballerina", "source": "Unobtainable", "acquisition_method": "Extinct Event", "rarity": "legendary"},
    {"name": "Vampira Cappuccina", "source": "Unobtainable", "acquisition_method": "Witch Fuse", "rarity": "legendary"},
    {"name": "Jacko Jack Jack", "source": "Unobtainable", "acquisition_method": "Witch Fuse", "rarity": "legendary"},
    {"name": "Divino Platypio", "source": "Obtainable", "acquisition_method": "Divine Fuse", "rarity": "legendary"},
    {"name": "Las Capuchinas", "source": "Unobtainable", "acquisition_method": "Craft Machine", "rarity": "legendary"},
    {"name": "Pineaplino", "source": "Unobtainable", "acquisition_method": "Witch Fuse", "rarity": "legendary"},
    {"name": "Ballerina Peppermintina", "source": "Unobtainable", "acquisition_method": "Santa Fuse", "rarity": "legendary"},
    {"name": "Brr es Teh Patipum", "source": "Unobtainable", "acquisition_method": "Fuse Machine", "rarity": "legendary"},
    # New from PDF - Mythic
    {"name": "Mummy Ambalabu", "source": "Unobtainable", "acquisition_method": "Witch Fuse", "rarity": "mythic"},
    {"name": "Trenoturbo Axolotrico 9000", "source": "Obtainable", "acquisition_method": "Craft Machine", "rarity": "mythic"},
    {"name": "Tartaruga Cisterna", "source": "Obtainable", "acquisition_method": "LTM", "rarity": "mythic"},
    {"name": "Snailenzo", "source": "Unobtainable", "acquisition_method": "Witch Fuse", "rarity": "mythic"},
    {"name": "Lazy Ducky", "source": "Unobtainable", "acquisition_method": "Fuse Machine", "rarity": "mythic"},
    {"name": "Tootini Shrimpini", "source": "Unobtainable", "acquisition_method": "Event", "rarity": "mythic"},
    {"name": "Frio Ninja", "source": "Unobtainable", "acquisition_method": "Witch Fuse", "rarity": "mythic"},
    {"name": "Buho de Noelo", "source": "Unobtainable", "acquisition_method": "Santa Fuse", "rarity": "mythic"},
    {"name": "Piccionetta Macchina", "source": "Unobtainable", "acquisition_method": "Brainrot Trader", "rarity": "mythic"},
    {"name": "Boba Panda", "source": "Unobtainable", "acquisition_method": "Fuse Machine", "rarity": "mythic"},
    {"name": "Chrismasmamat", "source": "Obtainable", "acquisition_method": "Festive Lucky Block", "rarity": "mythic"},
    {"name": "Astrolero Cervalero", "source": "Obtainable", "acquisition_method": "Divine Fuse", "rarity": "mythic"},
    {"name": "Anpali Babel", "source": "Unobtainable", "acquisition_method": "Brainrot Trader", "rarity": "mythic"},
    {"name": "Cappuccino Clownino", "source": "Unobtainable", "acquisition_method": "Witch Fuse", "rarity": "mythic"},
    {"name": "Patteo", "source": "Obtainable", "acquisition_method": "Leprechaun Lucky Block", "rarity": "mythic"},
    {"name": "Skull Skull Skull", "source": "Unobtainable", "acquisition_method": "LTM", "rarity": "mythic"},
    {"name": "Cocoa Assassino", "source": "Unobtainable", "acquisition_method": "Santa Fuse", "rarity": "mythic"},
    {"name": "Pandanini Frostini", "source": "Unobtainable", "acquisition_method": "Festive Lucky Block", "rarity": "mythic"},
    {"name": "Dolphini Jetskini", "source": "Unobtainable", "acquisition_method": "Fuse Machine", "rarity": "mythic"},
    {"name": "Karkerheart Luvkur", "source": "Unobtainable", "acquisition_method": "Heart Lucky Block", "rarity": "mythic"},
    {"name": "Clovkur Kurkur", "source": "Unobtainable", "acquisition_method": "Leprechaun Lucky Block", "rarity": "mythic"},
    {"name": "Jackorilla", "source": "Obtainable", "acquisition_method": "Divine Fuse", "rarity": "mythic"},
    {"name": "Trenostruzzo Turbo 4000", "source": "Unobtainable", "acquisition_method": "Craft Machine", "rarity": "mythic"},
    {"name": "Agarrini la Palini", "source": "Unobtainable", "acquisition_method": "Fuse Machine", "rarity": "mythic"},
    {"name": "Fragola La La La", "source": "Unobtainable", "acquisition_method": "Craft Machine", "rarity": "mythic"},
    {"name": "Vulturino Skeletono", "source": "Unobtainable", "acquisition_method": "Witch Fuse", "rarity": "mythic"},
    {"name": "Extinct Matteo", "source": "Unobtainable", "acquisition_method": "Extinct Event", "rarity": "mythic"},
    {"name": "Las Tralaleritas", "source": "Obtainable", "acquisition_method": None, "rarity": "mythic"},
    {"name": "Rocco Disco", "source": "Unobtainable", "acquisition_method": "Event", "rarity": "mythic"},
    {"name": "Pumpkini Spyderini", "source": "Unobtainable", "acquisition_method": "Witch Fuse", "rarity": "mythic"},
    {"name": "Frankentteo", "source": "Unobtainable", "acquisition_method": "Witch Fuse", "rarity": "mythic"},
    {"name": "Karker Sahur", "source": "Unobtainable", "acquisition_method": "Craft Machine", "rarity": "mythic"},
    {"name": "Triplito Tralaleritos", "source": "Unobtainable", "acquisition_method": "Festive Lucky Block", "rarity": "mythic"},
    {"name": "Trickolino", "source": "Unobtainable", "acquisition_method": "Witch Fuse", "rarity": "mythic"},
    {"name": "Paradiso Axolottino", "source": "Obtainable", "acquisition_method": "Divine Fuse", "rarity": "mythic"},
]

def categorize_brainrot(item):
    """Categorize brainrot based on acquisition method"""
    method = item.get("acquisition_method")
    if not method:
        return "Standard"
    method_lower = method.lower()
    if "admin" in method_lower:
        return "Admin Lucky Block"
    if "los" in method_lower and "block" in method_lower:
        return "Los Lucky Blocks"
    if "los" in method_lower and "taco" in method_lower:
        return "Los Taco Blocks"
    if "taco" in method_lower and "block" in method_lower:
        return "Taco Lucky Block"
    if "egg" in method_lower and "block" in method_lower:
        return "Egg Lucky Block"
    if "lucky block" in method_lower or method_lower == "lucky block":
        return "Lucky Block"
    if "fishing" in method_lower:
        return "Fishing"
    if "ritual" in method_lower:
        return "Ritual"
    if "event" in method_lower:
        return "Event"
    if "divine" in method_lower or "fuse" in method_lower:
        return "Divine Fuse"
    if "cyber" in method_lower or "craft" in method_lower:
        return "Cyber Craft"
    if "ltm" in method_lower:
        return "LTM"
    if "easter" in method_lower:
        return "Easter Hour"
    if "store" in method_lower or "stock" in method_lower:
        return "Store"
    if "sammy" in method_lower:
        return "Fat Sammy"
    return "Other"

async def seed_brainrots():
    """Seed brainrot collection - only add missing ones, preserve manually added"""
    from brainrot_images import BRAINROT_IMAGE_MAP
    existing_ids = set()
    existing_names = set()
    async for doc in db.brainrots.find({}, {"id": 1, "name": 1}):
        existing_ids.add(doc["id"])
        existing_names.add(doc["name"])
    
    # Find the highest existing ID number
    max_num = 0
    for eid in existing_ids:
        try:
            num = int(eid.split("_")[1])
            if num > max_num:
                max_num = num
        except (IndexError, ValueError):
            pass
    
    added = 0
    for item in BRAINROT_DATA:
        if item["name"] not in existing_names:
            max_num += 1
            raw_url = BRAINROT_IMAGE_MAP.get(item["name"])
            image_url = f"{raw_url}/revision/latest?cb=20250101000000" if raw_url else None
            brainrot = {
                "id": f"brainrot_{max_num}",
                "name": item["name"],
                "source": item["source"],
                "acquisition_method": item["acquisition_method"],
                "category": categorize_brainrot(item),
                "rarity": item["rarity"],
                "image_url": image_url
            }
            await db.brainrots.insert_one(brainrot)
            added += 1
    
    total = await db.brainrots.count_documents({})
    logger.info(f"Brainrots: {total} total ({added} newly added)")

async def seed_admin():
    """No longer needed - master password auth"""
    pass

async def create_indexes():
    """Create MongoDB indexes"""
    # Drop old email index if exists
    try:
        await db.users.drop_index("email_1")
    except Exception:
        pass
    await db.users.create_index("name", unique=True, sparse=True)
    await db.brainrots.create_index("id", unique=True)
    await db.brainrots.create_index("category")
    await db.brainrots.create_index("rarity")

@app.on_event("startup")
async def startup_event():
    await create_indexes()
    await seed_admin()
    await seed_brainrots()

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
