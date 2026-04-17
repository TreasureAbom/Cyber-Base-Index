# Brainrot Collection Tracker PRD

## Original Problem Statement
Build a web app to track/display a "Brainrot" meme collection with 200+ collectible items. Features needed: Search by name, Progress tracking (mark items as collected), Category/source filtering (Lucky Block, Fishing, Event, Ritual, etc.), Filter by obtainable/unobtainable status. Users need accounts to save progress.

## User Personas
1. **Brainrot Collector** - Primary user who wants to track their collection progress across 215+ items
2. **Casual Browser** - User exploring what items exist in the collection

## Core Requirements (Static)
- User authentication (register/login) to save collection progress
- Display all brainrot items in a grid layout
- Search functionality by item name
- Filter by obtainability status (Obtainable/Unobtainable)
- Filter by category (Lucky Block, Fishing, Event, Ritual, Divine Fuse, LTM, Easter, Store, Fat Sammy, Taco, Standard, Other)
- Toggle items as collected/uncollected
- Progress tracking with visual progress bar
- Persistent storage of user's collected items

## Architecture
- **Frontend**: React + Tailwind CSS + Custom Components
- **Backend**: FastAPI + Python
- **Database**: MongoDB
- **Auth**: JWT with httpOnly cookies

## What's Been Implemented (Feb 2026)
- [x] User authentication (register, login, logout, session persistence)
- [x] JWT-based auth with httpOnly cookies
- [x] Admin user seeding on startup
- [x] 215 brainrot items seeded from PDF data
- [x] Collection grid with card display
- [x] Search by name filter
- [x] Status filter (All/Obtainable/Unobtainable)
- [x] Category filter (12 categories)
- [x] Progress tracking with visual bar
- [x] Stats display (Total, Collected, Remaining, Showing)
- [x] Toggle collected items on click
- [x] Responsive design (mobile + desktop)
- [x] Dark theme with neon accents (Retro Brutalism aesthetic)
- [x] Brute force protection on login

## Prioritized Backlog

### P0 - Critical
(All completed for MVP)

### P1 - Important
- [ ] Add actual brainrot character images (currently using placeholders)
- [ ] Add password reset functionality
- [ ] Add email verification

### P2 - Nice to Have
- [ ] Add sorting options (alphabetical, category, collected status)
- [ ] Add bulk collection actions
- [ ] Add export/import collection data
- [ ] Add collection sharing feature
- [ ] Add achievement badges for collection milestones

## Next Tasks
1. Replace placeholder images with actual brainrot character images
2. Add sorting functionality to collection grid
3. Consider adding social sharing features
