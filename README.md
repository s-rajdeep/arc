# Arc — AI-Powered Fitness & Nutrition Coach

> **Arc** is an authenticated, evidence-grounded, safety-aware AI fitness and nutrition coaching platform. Combining Retrieval-Augmented Generation (RAG) over sports science, a curated exercise database, saved training splits, a deterministic PR engine, live workout logging, and adaptive progressive overload algorithms, Arc provides individualized coaching tailored to your specific goals, available equipment, and actual logged performance history.

[![Build Status](https://img.shields.io/badge/build-passing-brightgreen)](file:///Users/rajdeep/Documents/Project%20S/arc)
[![Stack](https://img.shields.io/badge/stack-React_19_•_Express_•_MongoDB_•_Gemini-00f0ff)](file:///Users/rajdeep/Documents/Project%20S/arc)
[![RAG](https://img.shields.io/badge/RAG-Vector_Search_•_38_Chunks-blue)](file:///Users/rajdeep/Documents/Project%20S/arc)
[![Tests](https://img.shields.io/badge/tests-115%2F115_Passing-success)](file:///Users/rajdeep/Documents/Project%20S/arc)

---

## 1. System Architecture & Personalization Pipeline

```text
                         ARC
                          │
                  Authentication (JWT)
                          │
                          ▼
                    User Account
                          │
             ┌────────────┼─────────────┐
             │            │             │
             ▼            ▼             ▼
          Profile     Health Data    Preferences
             │            │             │
             └────────────┼─────────────┘
                          │
          ┌───────────────┼────────────────┐
          │               │                │
          ▼               ▼                ▼
     Exercise DB     Saved Routines    Performance DB
          │               │                │
          └───────────────┼────────────────┘
                          │
                          ▼
                   Workout Engine
                          │
                          ▼
                  Live Workout Session
                          │
                          ▼
                 Logged Performance
                          │
             ┌────────────┼─────────────┐
             │            │             │
             ▼            ▼             ▼
            PRs       Analytics      Exercise History
             │            │             │
             └────────────┼─────────────┘
                          │
                          ▼
                    AI Context Engine
                          │
          ┌───────────────┼────────────────┐
          │               │                │
          ▼               ▼                ▼
    Fitness RAG      Health/Safety RAG   Conversation
          │               │                │
          └───────────────┼────────────────┘
                          │
                          ▼
                   Safety Constraint
                       Engine
                          │
                          ▼
                         LLM
                          │
          ┌───────────────┼────────────────┐
          │               │                │
          ▼               ▼                ▼
    AI Coaching     Adaptive Workout    Weekly Review
                          │
                          ▼
                     User trains
                          │
                          └──────→ New data
```

---

## 2. Implemented Feature Pillars

### 🔐 1. Authentication & Cross-Device Access
- Multi-device signup, login, and secure session management.
- Cryptographic password hashing via `bcryptjs` with salt factor 10.
- Stateless, signed JWT bearer tokens (`Authorization: Bearer <token>`).
- Strict user ownership verification ensuring User A never accesses User B's profiles, workouts, PRs, or health constraints.

### 📚 2. Standardized Exercise Catalog (`/exercises`)
- Curated database of 24+ foundational compound and isolation exercises.
- Search and category filters (Chest, Back, Legs, Shoulders, Arms, Core, Full Body).
- Rich movement metadata: Movement patterns, primary/secondary muscles, difficulty, technique execution cues, and safety notes.
- Historical performance breakdown and PR stats per exercise.
- **"▶ Start Exercise Directly"**: Log sets for a single movement on-demand.

### 📋 3. Saved Training Splits & Routines (`/routines`)
- Support for PPL (Push/Pull/Legs), Upper/Lower 4-Day, Full Body, and Custom splits.
- Full split builder with exercise selector, target sets, rep ranges, and rest intervals.
- Duplicate templates into custom routines and activate splits directly into your active dashboard.

### 🏆 4. PR Engine & 1RM Statistics
- Automatic detection of new Personal Records upon logging workout sessions.
- Tracks Heaviest Load, Best Reps at weight, Best Volume Set, and Estimated 1RM (Epley formula: $1\text{RM} = \text{weight} \times (1 + \text{reps}/30)$).

### 📈 5. Adaptive Workout Progression & "Ask About My Data"
- Double-progression algorithm comparing actual logged sets against planned rep ceilings to recommend micro-load increases (+2.5kg / +5kg).
- Structured "Ask About My Data" context aggregator for questions on stalled lifts, consistency, and volume trends.

### 🛡️ 6. Health & Safety Constraint Engine & Medical Safety RAG
- User-disclosed physical limitations (injuries, spinal herniations, shoulder impingement, tendinopathy).
- Dedicated clinical safety knowledge layer indexing medical precautions.
- Pre-generation workout filter that automatically substitutes contraindicated movements (e.g. replacing axial squats with Leg Press) before reaching the user.
- Strict medical boundaries prohibiting unauthorized diagnoses or curative claims.

### 🍱 7. Nutrition & College Mess Assistant (`/nutrition`)
- Evidence-based macronutrient targets (2.0 g/kg protein, 0.8-1.0 g/kg fats, calibrated calories).
- Interactive College Mess / Cafeteria Meal Assistant calculating portion estimates and protein totals for user-selected mess items (*Rice, Dal, Paneer, Eggs, Curd, etc.*).

### 🏆 8. AI Weekly Review Generator
- One-click synthesis of completed sessions, consistency %, strength PRs, and volume lifted with actionable focus areas for the upcoming week.

---

## 3. Technology Stack

* **Frontend**: React 19, Vite 8, React Router v7, Vanilla CSS Tokens (Dark Mode, Glassmorphism).
* **Backend**: Node.js, Express 5, Mongoose 9, JWT, Bcryptjs, CORS, Dotenv.
* **AI & Embeddings**: Google Gemini `gemini-2.0-flash` (Chat & JSON Mode), `text-embedding-004` (768-dimensional embeddings).
* **Database & Vector Store**: MongoDB / MongoDB Atlas Vector Search.

---

## 4. API Endpoints Reference

### Authentication
* `POST /api/auth/register` — Register account with credentials & profile.
* `POST /api/auth/login` — Authenticate and receive JWT token.
* `GET /api/auth/me` — Retrieve current authenticated user profile.
* `PUT /api/auth/health-constraints` — Update sensitive health & safety constraints.

### Exercises & Catalog
* `GET /api/exercises` — List exercises with category, search, and equipment filters.
* `GET /api/exercises/:id` — Get single exercise details.
* `GET /api/exercises/:id/history` — Get historical set logs and PR stats for an exercise.

### Saved Routines
* `GET /api/routines` — List saved routines & system templates.
* `POST /api/routines` — Create custom routine split.
* `POST /api/routines/:id/duplicate` — Duplicate routine to user collection.
* `POST /api/routines/:id/activate` — Set routine as user's active program.

### AI Coach & Intelligence Tools
* `POST /api/ai/chat` — Grounded AI Coach conversation (Profile + RAG + History + Health Constraints).
* `POST /api/ai/substitute` — Dynamic in-session exercise substitution.
* `POST /api/ai/weekly-review` — Generate data-backed weekly coaching review.
* `POST /api/ai/ask-data` — Ask structured questions about user fitness data.

### Workouts & Progress
* `POST /api/workouts/generate` — Generate AI workout program with safety filtering.
* `POST /api/workout-sessions` — Log completed workout session (auto-detects PRs).
* `GET /api/progress/:userId` — Aggregated progress dashboard summary + PRs.
* `GET /api/progress/prs/:userId` — List user personal records.

### Nutrition & Mess Assistant
* `GET /api/nutrition?userId=...` — Personalized macro targets and sports nutrition principles.
* `POST /api/nutrition/mess-assistant` — Optimize meals from cafeteria/mess food items.

---

## 5. Quick Start & Local Setup

```bash
# 1. Clone & Setup Backend
cd server
npm install
cp .env.example .env
# Set your GEMINI_API_KEY and MONGODB_URI

# 2. Ingest Evidence Base & Seed Demo Data
npm run ingest
npm run seed

# 3. Start Backend Server (Port 5000)
npm run dev

# 4. Start Frontend Client (Port 5173)
cd ../client
npm install
npm run dev
```

---

## 6. Automated Testing

```bash
# Run expansion test suite (37 tests)
cd server && node test-expansion.js

# Run Day 1-7 comprehensive regression audit (78 tests)
node test-audit-full.js

# Run frontend production build test
cd ../client && npm run build
```
