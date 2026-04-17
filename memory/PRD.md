# Brainrot Collection Tracker - PRD

## Original Problem Statement
Create a web app to track/display a collection of "Brainrot" characters from a provided dataset/spreadsheet. Features required: Search by name, Progress tracking (collected vs total), Category/source filtering, Filter by obtainable/unobtainable status, and Rarity tiers. Visual style: Dark theme, modern tracker interface with a chaotic/maximalist gaming aesthetic. Must include user accounts/authentication to save progress.

## Tech Stack
- **Frontend**: React, Tailwind CSS, Shadcn/UI components
- **Backend**: FastAPI, Motor (async MongoDB driver)
- **Database**: MongoDB
- **Auth**: Custom JWT with httpOnly cookies, bcrypt password hashing, brute-force protection
- **Image Proxy**: httpx (backend fetches from Fandom wiki to bypass hotlink protection)

## Architecture
```
/app/
├── backend/
│   ├── server.py            # Main API, auth, brainrot routes, image proxy, StoreDisco
│   ├── brainrot_images.py   # Corrected image URL mapping (202 entries from Fandom API)
│   ├── requirements.txt
│   └── tests/test_brainrot_api.py
├── frontend/
│   ├── src/
│   │   ├── App.js
│   │   ├── index.css
│   │   ├── contexts/AuthContext.js
│   │   ├── pages/Dashboard.js, Login.js, Register.js
│   │   └── components/ui/
│   └── .env
├── memory/PRD.md, test_credentials.md
└── design_guidelines.json
```

## What's Been Implemented

### Phase 1 - Core App (Completed)
- [x] JWT Authentication (register, login, logout, refresh)
- [x] Admin user seeding with env-based credentials
- [x] 202 Brainrot characters seeded from spreadsheet data
- [x] Dashboard with collection grid, progress bar, stats
- [x] Search by name
- [x] Filter by source (Obtainable/Unobtainable)
- [x] Filter by rarity (Common, Rare, Epic, Legendary, Mythic, Brainrot God, Secret, OG)
- [x] Filter by category (Standard, Lucky Block, Ritual, Event, etc.)
- [x] Click-to-collect toggle with user progress persistence
- [x] Retro Brutalist dark theme with neon accents

### Phase 2 - Character Images (Completed April 17, 2026)
- [x] Sourced correct image URLs for all 202 characters via Fandom MediaWiki API
- [x] Backend image proxy (/api/images/{brainrot_id}) bypasses Fandom hotlink protection
- [x] In-memory image caching (up to 250 images, Cache-Control: 24h)
- [x] Frontend renders actual character images with fallback to initials placeholder

### Phase 3 - StoreDisco Accounts (Completed April 17, 2026)
- [x] 12 StoreDisco accounts (StoreDisco01-12), each with 24 brainrot capacity
- [x] Assignment modal: click collected brainrot image to assign to an account
- [x] No duplicates: brainrot can only be on one account; auto-moves on reassign
- [x] Unassign: remove brainrot from its current account
- [x] Capacity enforcement: 400 error when account is full (24/24)
- [x] Sidebar panel: collapsible StoreDisco panel showing all 12 accounts with capacity bars
- [x] Account filtering: click an account in sidebar to filter grid to its brainrots
- [x] Search hints: when searching, shows which StoreDisco account matched brainrots are on
- [x] Yellow SD badge on cards showing their assigned account

## API Endpoints
- POST /api/auth/register - Register new user
- POST /api/auth/login - Login (sets httpOnly cookies)
- POST /api/auth/logout - Clear auth cookies
- GET /api/auth/me - Get current user
- POST /api/auth/refresh - Refresh access token
- GET /api/brainrots - List all brainrot items (with image_url)
- GET /api/brainrots/categories - List distinct categories
- GET /api/brainrots/rarities - List rarities in order
- GET /api/progress - Get user's collected IDs and totals
- POST /api/progress/toggle - Toggle a brainrot as collected/uncollected
- GET /api/images/{brainrot_id} - Proxy character image from Fandom wiki
- GET /api/store-discos - Get all 12 StoreDisco accounts with assigned brainrots
- POST /api/store-discos/assign - Assign brainrot to a StoreDisco account
- POST /api/store-discos/unassign - Remove brainrot from its StoreDisco account

## DB Schema
- `users`: {_id, email, password_hash, name, role, collected_brainrots[], store_disco: {SD01:[], ...}, created_at}
- `brainrots`: {id, name, source, acquisition_method, category, rarity, image_url}
- `login_attempts`: {identifier, count, locked_until}

## Backlog
- P1: Sorting options (alphabetical, by rarity)
- P2: Export/share collection progress
