# Arc

**Your AI-powered fitness and nutrition coach.**

Arc is a full-stack web application that provides personalized fitness coaching, evidence-based nutrition guidance, intelligent workout generation, and progress tracking powered by AI. It combines a modern, high-performance React interface with an Express backend, a Retrieval-Augmented Generation (RAG) knowledge engine, and MongoDB persistence to deliver individualized recommendations grounded in peer-reviewed exercise science, nutrition research, user profile metrics, and real logged workout history.

---

## Sprint Features & Roadmap

Arc is being built over a 7-day development sprint:

| Feature | Description | Status |
|---|---|---|
| **Full-Stack Architecture** | React SPA → Express REST API → MongoDB database | ✅ Complete (Day 1) |
| **User Profiles** | Goals, experience, frequency, equipment, and diet preferences | ✅ Complete (Day 2) |
| **AI Fitness Coach** | Conversational AI coach with profile grounding & context memory | ✅ Complete (Day 3) |
| **RAG Knowledge Engine** | Vector retrieval over peer-reviewed fitness & nutrition research | ✅ Complete (Day 4) |
| **Personalized AI Workouts** | Structured workout program generation with RAG evidence | ✅ Complete (Day 5) |
| **Workout Session Logging** | Live workout session tracker, set logging (weight & reps) | ✅ Complete (Day 5) |
| **Progress & Consistency Dashboard** | Weekly consistency, total workouts, weight analytics | ✅ Complete (Day 5) |
| **Progress-Aware AI Coach** | Coach accesses real exercise logs for progression advice | ✅ Complete (Day 5) |
| **Product & UX Polish** | Dark-mode design system, live session logger, command center dashboard, demo seed | ✅ Complete (Day 6) |
| **Final Deployment & Demo** | Production builds, staging deployment, presentation demo | 🔜 Planned (Day 7) |

---

## Tech Stack

### Frontend
- **React 19** — Modern component-driven UI
- **Vite 8** — High-speed development server and production bundler
- **React Router v7** — Client-side SPA routing (`/dashboard`, `/profile`, `/workout`, `/coach`, `/progress`)
- **Vanilla CSS (Design Tokens)** — Dark-mode system, glassmorphism, responsive grid layouts, custom variables

### Backend
- **Node.js** & **Express** — Modular REST API architecture
- **Mongoose** — Strict MongoDB schemas, indexing, and validation
- **OpenAI API** — `gpt-4o-mini` for chat completions & structured JSON mode, `text-embedding-3-small` for 1536-dim vector embeddings

### Database & Vector Store
- **MongoDB** — Unified database for:
  - User profiles (`users` collection)
  - AI workout programs (`workoutprograms` collection)
  - Completed workout sessions & set logs (`workoutsessions` collection)
  - Body weight records (`weightentries` collection)
  - Vector knowledge chunks & embeddings (`knowledgechunks` collection)

---

## Architecture & Personalization Feedback Loop

```
User Question / Interaction
          ↓
     React SPA (App Shell, Dashboard, Coach, Workout, Progress)
          ↓
     Express Server (/api routes)
          ↓
┌──────────────────┬──────────────────┬──────────────────┐
│   User Profile   │   Workout Data   │  RAG Knowledge   │
│ (Goal, Exp, Eqp) │ (Sessions, Logs) │ (Science Chunks) │
└──────────────────┴──────────────────┴──────────────────┘
          ↓
   AI Context Engine (aiService.js + workoutHistoryService.js + retrievalService.js)
          ↓
   OpenAI LLM (gpt-4o-mini Structured JSON / Grounded Chat)
          ↓
┌────────────────────────────────────────────────────────┐
│  • Personalized Workout Programs (Days, Sets, Reps)    │
│  • Contextual Coaching Advice (e.g. Weight Increases)  │
│  • Verifiable Scientific Citations & Source URLs       │
└────────────────────────────────────────────────────────┘
          ↓
User Logs Live Workout Sets (Actual Weight × Reps)
          ↓
MongoDB WorkoutSession & Progress Updates (Closed Feedback Loop)
```

---

## Quick Start & Setup

### Prerequisites
- **Node.js** (v18+ recommended)
- **MongoDB** running locally on port 27017 (or MongoDB Atlas connection string)
- **OpenAI API Key** with access to `gpt-4o-mini` and `text-embedding-3-small`

### 1. Backend Setup
```bash
cd server
npm install
cp .env.example .env
# Edit .env and supply your OPENAI_API_KEY and MONGODB_URI
```

### 2. Ingest Evidence Knowledge Base (RAG)
```bash
# Embeds and indexes the scientific exercise and nutrition documents
npm run ingest
```

### 3. Seed Realistic Demo Data (Optional for instant demo)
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

## Core Systems & Day 6 Productization

### 1. Visual Identity & Design System
- Built in `client/src/index.css` and `client/src/App.css` using CSS custom properties (`--bg-primary: #07090e`, `--accent-cyan: #00f0ff`, `--accent-blue: #3b82f6`, `--accent-green: #10b981`).
- Glassmorphic card styling, responsive typography (`Plus Jakarta Sans`), accessible contrast ratios, and fluid transitions.

### 2. Command Center Dashboard
- **Dynamic Time-Aware Greeting**: Automatically renders `"Good morning / afternoon / evening, {name}"`.
- **Top Stats Ribbon**: Live weight with delta badge, weekly consistency meter, total completed sessions, and RAG status indicator.
- **Today's Workout Hero**: Direct `"▶ Start Workout"` launcher for the next scheduled routine.
- **AI Coach Launcher**: Quick prompt chips with instant navigation to Coach.

### 3. Profile Management
- Structured sections for Physical Metrics (with `cm`, `kg`, `yrs` unit badges), Training Goals (interactive days-per-week picker and equipment tags), and Diet preferences.
- Input validation with real-time feedback and profile switcher helper.

### 4. AI Coach & Chat Experience
- Evidence-grounded coaching synthesized with user metrics and recent workout history.
- Quick prompt chips:
  - *"What should I focus on in today's workout?"*
  - *"Should I increase my bench weight?"*
  - *"How much protein should I aim for?"*
  - *"How should I improve my recovery?"*
- Formatted markdown rendering (bolding, clean bullet points).
- Transparent, collapsible RAG source cards displaying document titles, categories, and references without leaking internal MongoDB IDs or vector scores.
- Duplicate submission protection, typing shimmer animation, and `Shift+Enter` multiline support.

### 5. Workout Planner & Live Session Logger
- Multi-day weekly workout routines tailored to equipment and experience.
- Interactive Live Workout Session Mode with active stopwatch, set-by-set weight and rep inputs, set add/remove controls, numeric validation, and completion banners.

### 6. Progress Analytics & Weight Tracking
- Weight tracker with previous entry comparison and modal check-in form.
- Weekly consistency progress bar tracking target days vs actual completed sessions.
- Recent exercise performance breakdown displaying exact logged set loads and repetitions.

---

## API Endpoints Summary

### Workouts & Programs
- `POST /api/workouts/generate` — Generate AI workout program from profile & RAG knowledge
- `GET /api/workouts/current?userId=...` — Retrieve active workout program for a user
- `GET /api/workouts/:id` — Retrieve workout program by ID
- `GET /api/workouts?userId=...` — List all programs
- `POST /api/workouts` — Save custom or edited program

### Workout Sessions & Logging
- `POST /api/workout-sessions` — Log a completed workout session with set details
- `GET /api/workout-sessions?userId=...` — List user's past workout sessions
- `GET /api/workout-sessions/:id` — Retrieve single session by ID
- `GET /api/workout-sessions/exercise-history?userId=...&exercise=...` — Historical set logs for an exercise

### Progress & Weight
- `GET /api/progress/:userId` — Aggregated progress summary (stats, weight trend, recent performance)
- `POST /api/progress/weight` — Log new body weight entry
- `GET /api/progress/weight/:userId` — List weight history

### Nutrition & Macro Targets
- `GET /api/nutrition?userId=...` — Evidence-based macro targets and personalized guidelines

### AI Coach & Knowledge Engine
- `POST /api/ai/chat` — Chat with grounded AI Coach (Profile + RAG + Workout History)
- `GET /api/ai/status` — Service status & indexed vector chunk count

### Users & Health
- `GET /api/health` — Backend health check
- `GET /api/users`, `POST /api/users`, `GET /api/users/:id`, `PUT /api/users/:id`, `DELETE /api/users/:id` — User profile CRUD

---

## Automated Verification Tests

Arc includes automated audit suites covering all functional systems:
```bash
# Run full comprehensive backend audit test suite (78 tests)
cd server
node test-audit-full.js

# Run frontend production build test
cd ../client
npm run build
```

---

## Project Status

- ✅ **Day 1**: Full-Stack Architecture & Health System
- ✅ **Day 2**: User Profile System & Schema Validation
- ✅ **Day 3**: AI Fitness Coach & Multi-Turn Context
- ✅ **Day 4**: RAG Knowledge Engine & Vector Retrieval
- ✅ **Day 5**: Personalized Workouts, Live Session Logger & Progress Feedback Loop
- ✅ **Day 6**: Productization, UI/UX Polish, Command Center Dashboard & Seed Data
- ⬜ **Day 7**: Production Deployment & Demo Presentation
