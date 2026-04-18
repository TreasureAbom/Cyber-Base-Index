# Cyber Base Tracker - PRD

## Original Problem Statement
Global shared Brainrot collection tracker with StoreDisco accounts, chat, notifications, and manage panel.

## What's Implemented
- [x] JWT Auth + global shared collection state
- [x] 202 Brainrots with wiki images (proxied)
- [x] 12 StoreDisco accounts (24 cap each, no dupes)
- [x] Missing brainrots list with copy button, grouped by rarity
- [x] Global chat system
- [x] Activity notifications (collection events)
- [x] Easy deselect (hover X button on collected cards)
- [x] Manage page: add/edit/delete brainrots + editable estimated total
- [x] Cyber-themed UI (cyan accents, dark backgrounds)
- [x] Dragon Cannelloni = secret rarity

## API Endpoints
- Auth: register, login, logout, refresh, me
- Brainrots: GET list, categories, rarities, missing | POST create | PUT edit | DELETE remove
- Progress: GET progress | POST toggle (global)
- StoreDisco: GET accounts | POST assign/unassign (global)
- Chat: GET messages | POST send
- Activity: GET recent events
- Settings: GET/PUT estimated_total
- Images: GET proxy

## Backlog
- P1: Sorting options
- P2: Export/share progress
