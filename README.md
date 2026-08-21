# Arc

**Your AI-powered fitness and nutrition coach.**

Arc is a full-stack web application that provides personalized fitness coaching, nutrition guidance, and intelligent workout planning powered by AI. It combines a modern React interface with an intelligent backend and a Retrieval-Augmented Generation (RAG) knowledge engine to deliver evidence-grounded recommendations based on peer-reviewed exercise science, nutrition research, your profile metrics, and your real logged workout performance.

---

## Sprint Features & Roadmap

Arc is being built over a 7-day development sprint:

| Feature | Description | Status |
|---|---|---|
| **RAG Knowledge Engine** | Vector retrieval over peer-reviewed fitness & nutrition research | ✅ Functional (Day 4) |
| **AI Fitness Coach** | Conversational AI coach with profile grounding & source citations | ✅ Functional (Day 3 & 4) |
| **Personalized AI Workouts** | Structured workout program generation with RAG evidence | ✅ Functional (Day 5) |
| **Workout Session Logging** | Live workout session tracker, set logging (weight & reps) | ✅ Functional (Day 5) |
| **Progress-Aware AI Coach** | Coach accesses real exercise logs for progression advice | ✅ Functional (Day 5) |
| **Body Weight & Trend Tracking** | Historical body weight logging with delta tracking | ✅ Functional (Day 5) |
| **Progress & Consistency Dashboard** | Weekly consistency, total workouts, recent performance | ✅ Functional (Day 5) |
| **User Profiles** | Goals, experience, frequency, equipment, and diet preferences | ✅ Functional (Day 2) |
| **Full-Stack Architecture** | React SPA → Express REST API → MongoDB database | ✅ Complete (Day 1) |
| **Product & Visual Polishing** | Advanced charts, animations, responsive polish | 🔜 Planned (Day 6) |
| **Final Deployment & Demo** | Production builds, staging deployment, presentation demo | 🔜 Planned (Day 7) |

---

## Tech Stack

### Frontend
- **React** — Component-driven UI library
- **Vite** — Fast development server and optimized build tool
- **React Router** — Client-side SPA routing (`/dashboard`, `/profile`, `/workout`, `/coach`, `/progress`)
- **Vanilla CSS** — Custom theme tokens, dark-mode styling, glassmorphism, responsive grid layouts

### Backend
- **Node.js** & **Express** — Modular REST API architecture
- **Mongoose** — Strict MongoDB schemas and validation
- **OpenAI API** — `gpt-4o-mini` for chat completions & structured JSON mode, `text-embedding-3-small` for 1536-dim vector embeddings

### Database & Vector Store
- **MongoDB** — Unified database for:
  - User profiles (`users` collection)
  - AI workout programs (`workoutprograms` collection)
  - Completed workout sessions & set logs (`workoutsessions` collection)
  - Body weight records (`weightentries` collection)
  - Vector knowledge chunks & embeddings (`knowledgechunks` collection)

---

## Day 5 Architecture & Personalization Feedback Loop

```
User Question / Interaction
          ↓
     React SPA
          ↓
    Express Server
          ↓
┌──────────────────┬──────────────────┬──────────────────┐
│   User Profile   │   Workout Data   │  RAG Knowledge   │
│ (Goal, Exp, Eqp) │ (Sessions, Logs) │ (Science Chunks) │
└──────────────────┴──────────────────┴──────────────────┘
          ↓
   AI Context Engine (aiService.js + workoutHistoryService.js)
          ↓
  OpenAI LLM (Structured JSON / Chat Completion)
          ↓
┌────────────────────────────────────────────────────────┐
│  • Personalized Workout Programs (Days, Sets, Reps)    │
│  • Contextual Coaching Advice (e.g. Weight Increases)  │
│  • Grounded Scientific Citations & Source URLs         │
└────────────────────────────────────────────────────────┘
          ↓
User Logs Workout Sets (Actual Weight × Reps)
          ↓
MongoDB WorkoutSession & Progress Updates (Feedback Loop)
```

---

## Core Systems Added in Day 5

### 1. Workout Data Models & Separation of Targets vs Actuals
- **`WorkoutProgram`**: Represents a multi-day weekly training plan containing planned exercise targets (`sets`, `targetReps`, `restSeconds`, `notes`).
- **`WorkoutSession`**: Stores actual logged performance (`setNumber`, `weight` in kg, `reps`, `completed`, `durationMinutes`, `date`).
- **`WeightEntry`**: Historical weight entries that preserve weight trajectory over time rather than overwriting historical data.

### 2. AI Structured Workout Generation
- Endpoint: `POST /api/workouts/generate`
- Integrates user goals, training experience, frequency, available equipment, and retrieved RAG training science documents.
- Uses OpenAI structured JSON mode with comprehensive server-side schema validation (ensuring positive set counts, realistic rep ranges, and rest periods).

### 3. Interactive Workout Page & Live Session Logger
- View active weekly routine organized by day tabs.
- "Start Workout" launches a live workout session with an active timer.
- Dynamic set table for entering actual load (kg) and repetitions completed per set.
- Add/remove sets dynamically with full keyboard input support.
- Submits completed sessions to MongoDB and updates consistency analytics.

### 4. Progress & Weight Analytics
- **Body Weight Tracker**: Displays current weight, previous weight, delta (+/- kg), and modal form to record new check-ins.
- **Weekly Workout Consistency**: Calculates workouts completed in the current calendar week against user frequency target.
- **Recent Performance Log**: Shows exact logged weights and reps for recently completed exercises (e.g., *Incline Dumbbell Press: 17.5 kg × 10, 17.5 kg × 9, 17.5 kg × 8*).

### 5. Progress-Aware AI Coaching
- The AI coaching system prompt dynamically injects recent completed sessions and targeted exercise performance.
- When the user asks progression questions (e.g., *"Should I increase the weight on incline dumbbell press?"*), Arc inspects their actual performance history and applies progressive overload principles grounded in science.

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

### AI Coach & Knowledge Engine
- `POST /api/ai/chat` — Chat with grounded AI Coach (Profile + RAG + Workout History)
- `GET /api/ai/status` — Service status & indexed vector chunk count

### Users & Health
- `GET /api/health` — Backend health check
- `GET /api/users`, `POST /api/users`, `GET /api/users/:id`, `PUT /api/users/:id`, `DELETE /api/users/:id` — User profile CRUD

---

## Repository Structure

```
arc/
├── client/                      # React frontend (Vite)
│   ├── src/
│   │   ├── components/          # Reusable UI components (Navbar, StatusBadge)
│   │   ├── pages/               # Application pages
│   │   │   ├── Home.jsx         # Landing page
│   │   │   ├── Dashboard.jsx    # Overview dashboard & program status
│   │   │   ├── Profile.jsx      # User profile form & stats editor
│   │   │   ├── Workout.jsx      # AI workout program & live session logger
│   │   │   ├── Workout.css      # Workout styling & live set tables
│   │   │   ├── Coach.jsx        # Grounded AI Coach chat + source citations
│   │   │   ├── Progress.jsx     # Weight tracker, consistency, exercise logs
│   │   │   └── Progress.css     # Progress & analytics dashboard styling
│   │   ├── services/
│   │   │   └── api.js           # Centralized API client
│   │   ├── App.jsx              # Router & layout
│   │   └── index.css            # Global CSS variables & dark mode theme
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
├── server/                      # Express backend
│   ├── config/
│   │   └── db.js                # MongoDB connection
│   ├── data/
│   │   └── knowledge/           # Curated peer-reviewed knowledge documents
│   │       ├── training/        # Training volume, overload, splits, rest
│   │       ├── nutrition/       # Protein intake, energy balance, macros
│   │       ├── recovery/        # Sleep, deloads, fatigue management
│   │       └── safety/          # Biomechanics & injury prevention
│   ├── controllers/
│   │   ├── workoutController.js        # AI program generation & retrieval
│   │   ├── workoutSessionController.js # Session logging & exercise history
│   │   ├── progressController.js       # Progress summary & weight logging
│   │   ├── aiController.js             # Grounded chat controller
│   │   ├── userController.js           # Profile CRUD controller
│   │   └── healthController.js
│   ├── models/
│   │   ├── User.js              # User profile schema
│   │   ├── WorkoutProgram.js    # Weekly structured workout program schema
│   │   ├── WorkoutSession.js    # Completed session & set logs schema
│   │   ├── WeightEntry.js       # Historical weight entries schema
│   │   └── KnowledgeChunk.js    # Knowledge chunks with 1536-d embeddings
│   ├── routes/
│   │   ├── workouts.js          # /api/workouts
│   │   ├── workoutSessions.js   # /api/workout-sessions
│   │   ├── progress.js          # /api/progress
│   │   ├── ai.js                # /api/ai
│   │   ├── users.js             # /api/users
│   │   └── health.js            # /api/health
│   ├── services/
│   │   ├── workoutGenerationService.js # AI structured workout generation
│   │   ├── workoutHistoryService.js    # Session queries, stats & AI context
│   │   ├── retrievalService.js         # Vector search & cosine ranking
│   │   ├── embeddingService.js         # Vector embeddings generator
│   │   ├── chunkingService.js          # Sentence-aware chunker
│   │   └── aiService.js                # Prompt engineering & coach LLM
│   ├── scripts/
│   │   └── ingest.js            # Knowledge base vector indexing script
│   ├── test-day5.js             # Day 5 automated test suite
│   ├── test-day4.js             # Day 4 RAG test suite
│   ├── server.js                # Server entry point
│   └── package.json
│
├── .gitignore
└── README.md
```

---

## Sprint Progress

- ✅ **Day 1**: Full-stack foundation (Express, MongoDB, React, Vite)
- ✅ **Day 2**: User Profile System (Mongoose schema, CRUD, client UI & validation)
- ✅ **Day 3**: AI Fitness Coach (Persona prompt engineering, multi-turn history, profile context)
- ✅ **Day 4**: RAG Knowledge Base Retrieval (Evidence chunking, embeddings, vector search, source attribution)
- ✅ **Day 5**: Personalized Workout & Progress System (AI workout generation, session logging, progress analytics, workout history context in AI coach)
- ⬜ **Day 6**: Product Polish & UI/UX Refinement
- ⬜ **Day 7**: Production Deployment & Presentation
