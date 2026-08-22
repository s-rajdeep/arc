# Arc — AI-Powered Fitness & Nutrition Coach

> **Arc** is a full-stack, evidence-grounded AI coaching platform that turns generic, disjointed workout advice into an individualized, context-aware training experience. Powered by a Retrieval-Augmented Generation (RAG) knowledge base, live session logging, and MongoDB persistence, Arc delivers scientific training routines and progressive overload guidance tailored to your specific goals, available equipment, and actual workout performance history.

[![Build Status](https://img.shields.io/badge/build-passing-brightgreen)](file:///Users/rajdeep/Documents/Project%20S/arc)
[![Stack](https://img.shields.io/badge/stack-React_19_•_Express_•_MongoDB_•_OpenAI-00f0ff)](file:///Users/rajdeep/Documents/Project%20S/arc)
[![RAG](https://img.shields.io/badge/RAG-Vector_Search_•_38_Chunks-blue)](file:///Users/rajdeep/Documents/Project%20S/arc)
[![Tests](https://img.shields.io/badge/tests-78%2F78_Passing-success)](file:///Users/rajdeep/Documents/Project%20S/arc)

---

## 1. The Problem Arc Solves

Generic fitness information is abundant on the internet, but lifters and athletes struggle to translate it into actionable advice appropriate for their individual goals, schedule, equipment access, dietary preferences, and real progression. 

* **Traditional workout loggers** are dumb notebooks that record numbers without offering intelligent advice.
* **Standard general-purpose LLMs** hallucinate ungrounded workout splits, lack exercise science domain grounding, and have zero awareness of what you lifted yesterday.

**Arc closes this gap** by creating an integrated feedback loop between your user profile, actual logged workout sets, peer-reviewed exercise science (RAG), and a conversational AI coach.

---

## 2. Implemented Features

* **Command Center Dashboard**: Dynamic time-aware greeting (`"Good morning / afternoon / evening, {name}"`), live stats ribbon (weight with previous delta indicator, weekly consistency meter, total sessions), Today's Workout hero card with direct `"▶ Start Workout"` action, and AI Coach quick launcher.
* **User Profile Management**: Physical metrics (`height cm`, `weight kg`, `age yrs`), fitness goals (`Muscle Gain`, `Fat Loss`, `Strength`, `Endurance`, `General Fitness`), training frequency (1–7 days/wk), equipment inventory tags, and dietary preferences.
* **Grounded AI Fitness & Nutrition Coach**: Conversational coach with multi-turn memory (last 8 turns), markdown formatting, typing indicators, auto-scroll, duplicate submission protection, and verifiable source citations.
* **Evidence-Based RAG Knowledge Base**: 17 peer-reviewed scientific documents chunked into 38 vector-indexed chunks across Training Volume, Progressive Overload, Energy Balance, Protein Intake, Sleep, and Safety.
* **Structured AI Workout Generator**: Generates custom multi-day training splits with target sets, target rep ranges, rest intervals, and coaching cues matching user equipment and schedule.
* **Live Workout Session Logger**: Active workout stopwatch, dynamic set table for logging actual load (kg) and reps, add/remove set functionality, input validation (preventing negative weights/0 reps), and completion feedback.
* **Progress Analytics & Weight Tracking**: Body weight tracking with delta indicators, weight check-in modal, weekly consistency target progress bar, and recent exercise performance breakdown.
* **Progress-Aware AI Coaching**: AI dynamically inspects recent workout logs and provides tailored progressive overload guidance (e.g. recommending weight increments when target rep ceilings are achieved).
* **Zero-Placeholder Nutrition Targets**: Evidence-based calculation of daily protein targets (2.0 g/kg), fats, and caloric targets based on user metrics.
* **Reproducible Demo Seeding**: Built-in seed mechanism (`npm run seed`) to populate a realistic demonstration user (Alex Rivera, 28 yrs, 78.5 kg, 4 days/week) with past sessions and weight logs.

---

## 3. Architecture & Data Flow

### 3.1 High-Level Architecture
```
┌────────────────────────────────────────────────────────┐
│             React 19 Frontend SPA (Vite)               │
│  (Command Center Dashboard, Coach, Workout, Progress)  │
└───────────────────────────┬────────────────────────────┘
                            │ REST API Calls (/api)
                            ▼
┌────────────────────────────────────────────────────────┐
│            Express 5 Backend REST Server               │
│      (CORS, Router, Error Guard, RAG Pipeline)         │
└───────┬───────────────────┬────────────────────┬───────┘
        │                   │                    │
        ▼                   ▼                    ▼
┌───────────────┐   ┌───────────────┐   ┌────────────────┐
│ MongoDB Atlas │   │ OpenAI LLM    │   │ OpenAI Vectors │
│ (Mongoose ODM)│   │ (gpt-4o-mini) │   │ (Embeddings)   │
└───────────────┘   └───────────────┘   └────────────────┘
```

### 3.2 The Personalization Feedback Loop
```
User Profile (Goal, Equipment, Schedule)
       +
Past Workout Session Logs (Actual Weight × Reps)
       +
RAG Evidence (Exercise Science & Nutrition Chunks)
       +
Conversation Context (Last 8 Turns)
       ↓
Dynamic System Prompt Assembly (aiService.js)
       ↓
OpenAI LLM (gpt-4o-mini / Structured JSON Mode)
       ↓
Tailored Coaching Advice & Structured Workout Output
       ↓
User Trains & Logs Actual Sets in Live Session Logger
       ↓
MongoDB Storage (Closes the Personalization Loop)
```

---

## 4. RAG Knowledge Pipeline

```
Evidence Documents (server/data/knowledge/)
       ↓
Sentence-Aware Chunker (chunkingService.js) — 100–250 word overlapping chunks
       ↓
OpenAI Embeddings (embeddingService.js) — text-embedding-3-small (1536 dims)
       ↓
Vector Storage (KnowledgeChunk Mongoose Model / MongoDB Atlas Vector Search)
       ↓
Query Vectorization & Cosine Similarity Ranking (retrievalService.js)
       ↓
Relevance Threshold Filtering (0.20 cutoff) & Deduplication
       ↓
Context Formatting & Injection into LLM System Prompt
       ↓
Transparent Source Attribution Metadata Badges (Title, Category, Source URL)
```

---

## 5. Technology Stack

* **Frontend**: React 19, Vite 8, React Router v7, Vanilla CSS (CSS Variables, Dark Mode Tokens, Glassmorphism).
* **Backend**: Node.js, Express 5, Mongoose 9, CORS, Dotenv.
* **AI & Embeddings**: OpenAI `gpt-4o-mini` (Chat & JSON Mode), `text-embedding-3-small` (1536-dimensional embeddings).
* **Database & Vector Store**: MongoDB / MongoDB Atlas Vector Search.

---

## 6. Quick Start & Local Setup

### Prerequisites
- Node.js (v18+)
- MongoDB running locally on port 27017 (or a MongoDB Atlas connection string)
- OpenAI API Key

### 1. Clone & Backend Setup
```bash
cd server
npm install
cp .env.example .env
# Edit .env and supply your OPENAI_API_KEY and MONGODB_URI
```

### 2. Ingest Evidence Knowledge Base (RAG)
```bash
# Ingests and vectorizes the peer-reviewed fitness knowledge base
npm run ingest
```

### 3. Seed Realistic Demo Data (Optional)
```bash
# Populates Alex Rivera demo profile, 4-day workout plan, session logs, and weight trends
npm run seed
```

### 4. Start Backend Server
```bash
npm run dev
# Server starts on http://localhost:5000
```

### 5. Start Frontend Client
```bash
cd ../client
npm install
npm run dev
# Client runs on http://localhost:5173
```

---

## 7. Environment Variables Reference

Create `server/.env` with the following parameters:

| Variable | Description | Example / Default |
|---|---|---|
| `PORT` | Port for Express backend server | `5000` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/arc` |
| `NODE_ENV` | Runtime environment mode | `development` or `production` |
| `OPENAI_API_KEY` | OpenAI API key for completions and embeddings | `sk-...` |
| `OPENAI_MODEL` | Chat completion model | `gpt-4o-mini` |
| `OPENAI_EMBEDDING_MODEL` | Vector embedding model | `text-embedding-3-small` |
| `VECTOR_INDEX_NAME` | MongoDB Atlas Vector Search index name | `vector_index` |
| `SIMILARITY_THRESHOLD` | Cosine similarity relevance cutoff | `0.20` |

---

## 8. API Reference

### Workouts & Programs
* `POST /api/workouts/generate` — Generate AI workout program from profile & RAG knowledge.
* `GET /api/workouts/current?userId=...` — Retrieve active workout program for a user.
* `GET /api/workouts/:id` — Retrieve workout program by ID.
* `GET /api/workouts?userId=...` — List all programs for a user.
* `POST /api/workouts` — Save custom or edited program.

### Workout Sessions & Logging
* `POST /api/workout-sessions` — Log a completed workout session with set details.
* `GET /api/workout-sessions?userId=...` — List user's past workout sessions.
* `GET /api/workout-sessions/:id` — Retrieve single session by ID.
* `GET /api/workout-sessions/exercise-history?userId=...&exercise=...` — Historical set logs for an exercise.

### Progress & Weight Tracking
* `GET /api/progress/:userId` — Aggregated progress summary (stats, weight trend, recent performance).
* `POST /api/progress/weight` — Log new body weight entry.
* `GET /api/progress/weight/:userId` — List weight history.

### Nutrition Guidelines
* `GET /api/nutrition?userId=...` — Evidence-based macro targets and personalized guidelines.

### AI Coach & Knowledge Engine
* `POST /api/ai/chat` — Chat with grounded AI Coach (Profile + RAG + Workout History).
* `GET /api/ai/status` — Service status & indexed vector chunk count.

### Users & Health
* `GET /api/health` — Backend health check.
* `GET /api/users`, `POST /api/users`, `GET /api/users/:id`, `PUT /api/users/:id`, `DELETE /api/users/:id` — User profile CRUD.

---

## 9. Production Deployment Guide

### Option A: Monolithic Single-Container Deployment (e.g. Render / Railway / Docker)
The Express backend is configured to automatically serve the built static React SPA from `client/dist` in production:
1. Build client: `cd client && npm run build`
2. Start server: `cd server && NODE_ENV=production npm start`
3. Configure environment variables (`MONGODB_URI`, `OPENAI_API_KEY`, `NODE_ENV=production`) in your hosting dashboard.

### Option B: Decoupled Deployment (Vercel Frontend + Render Backend)
1. **Frontend (Vercel)**:
   - Root directory: `client`
   - Build command: `npm run build`
   - Output directory: `dist`
   - Environment Variable: `VITE_API_URL=https://your-backend-service.onrender.com`
2. **Backend (Render)**:
   - Root directory: `server`
   - Build command: `npm install`
   - Start command: `npm start`
   - Environment Variables: `MONGODB_URI`, `OPENAI_API_KEY`, `NODE_ENV=production`.

---

## 10. Automated Test Suite

Arc features comprehensive automated test suites:
```bash
# Run full comprehensive audit test suite (78 tests)
cd server
node test-audit-full.js

# Run Day 4 RAG test suite (58 tests)
node test-day4.js

# Run Day 5 Workout & Progress test suite (49 tests)
node test-day5.js

# Run Client production build test
cd ../client
npm run build
```

---

## 11. Documentation & Presentation Materials

* **System Architecture Deep-Dive**: [docs/ARCHITECTURE.md](file:///Users/rajdeep/Documents/Project%20S/arc/docs/ARCHITECTURE.md)
* **10-Slide Presentation Deck Outline**: [docs/PRESENTATION.md](file:///Users/rajdeep/Documents/Project%20S/arc/docs/PRESENTATION.md)
* **5–10 Minute Live Demo Walkthrough Script**: [docs/DEMO_SCRIPT.md](file:///Users/rajdeep/Documents/Project%20S/arc/docs/DEMO_SCRIPT.md)

---

## 12. Future Improvements (Post-Sprint Roadmap)

* **Multi-Tenant User Authentication**: Integration with JWT / OAuth2 (Google, Apple Sign-In).
* **Wearable Health Sync**: Integrations with Apple HealthKit, Garmin Connect, and WHOOP for HRV and sleep sync.
* **Computer Vision Form Analysis**: On-device pose estimation to analyze barbell squat and deadlift mechanics in real-time.
* **Long-Term Macrocycle Periodization**: Automated multi-month periodization mesocycles with planned deload weeks.

---

## 13. Project Sprint Status

- ✅ **Day 1**: Full-Stack Architecture & Health System
- ✅ **Day 2**: User Profile System & Validation
- ✅ **Day 3**: AI Fitness Coach & Multi-Turn Context
- ✅ **Day 4**: RAG Knowledge Engine & Vector Search
- ✅ **Day 5**: Personalized Workouts, Live Session Logger & Progress Feedback Loop
- ✅ **Day 6**: Productization, UI/UX Polish, Command Center Dashboard & Seed Data
- ✅ **Day 7**: Production Finalization, Deployment Setup, Documentation & Presentation
