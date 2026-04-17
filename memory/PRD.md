# Cyber Base Tracker - PRD

## Original Problem Statement
Create a web app to track/display a collection of "Brainrot" characters from a provided dataset. Features: Search, progress tracking, category/source/rarity filtering, user accounts, StoreDisco account management. All data is GLOBALLY SHARED - any user's changes are visible to everyone.

## Tech Stack
- Frontend: React, Tailwind CSS | Backend: FastAPI, Motor (MongoDB) | Auth: JWT cookies

## What's Implemented
- [x] JWT Auth (register/login/logout) + admin seed
- [x] 202 Brainrot characters with wiki images (proxied via backend)
- [x] **Global shared collection** - all users see same collected/StoreDisco state
- [x] 12 StoreDisco accounts (SD01-12), 24 capacity each, no duplicates
- [x] Assignment modal, sidebar panel, search hints, SD badges
- [x] Search, rarity/category/source filtering
- [x] Dragon Cannelloni = secret rarity
- [x] Title: "Cyber Base Tracker"

## API Endpoints
- Auth: POST /api/auth/register, /login, /logout, /refresh | GET /api/auth/me
- Brainrots: GET /api/brainrots, /brainrots/categories, /brainrots/rarities
- Global Progress: GET /api/progress | POST /api/progress/toggle
- Global StoreDisco: GET /api/store-discos | POST /api/store-discos/assign, /unassign
- Images: GET /api/images/{brainrot_id}

## DB Schema
- `users`: {email, password_hash, name, role}
- `brainrots`: {id, name, source, acquisition_method, category, rarity, image_url}
- `global_state`: {_id:"global", collected_brainrots[], store_disco:{SD01:[],...}}

## Backlog
- P1: Sorting options (alphabetical, by rarity)
- P2: Export/share collection progress
