# Arc

**Your AI-powered fitness and nutrition coach.**

Arc is a full-stack web application that provides personalized fitness coaching, nutrition guidance, and workout planning powered by AI. It combines a modern React interface with an intelligent backend and a Retrieval-Augmented Generation (RAG) knowledge engine to deliver evidence-grounded recommendations based on peer-reviewed exercise science, nutrition research, and your individual profile stats.

---

## Sprint Features & Roadmap

Arc is being built over a 7-day development sprint:

| Feature | Description | Status |
|---|---|---|
| **RAG Knowledge Engine** | Vector retrieval over peer-reviewed fitness & nutrition research | ✅ Functional (Day 4) |
| **AI Fitness Coach** | Conversational AI coach with personalized profile & scientific grounding | ✅ Functional (Day 3 & 4) |
| **Personalized Workouts** | AI-generated workout plans based on your profile & equipment | 🔜 Planned (Day 5) |
| **Workout Tracking** | Log and track your workouts over time | 🔜 Planned (Day 6) |
| **Progress Tracking** | Visualize your strength & physique progress with charts | 🔜 Planned (Day 7) |
| **Nutrition Guidance** | Evidence-grounded protein and caloric targets tailored to user stats | ✅ Functional (Day 3 & 4) |
| **User Profiles** | Personalized profiles with goals, stats, equipment, and diet preferences | ✅ Functional (Day 2) |
| **Full-Stack Architecture** | React → Express → MongoDB pipeline | ✅ Complete (Day 1) |

---

## Tech Stack

### Frontend
- **React** — UI library for building responsive interactive components
- **Vite** — Fast development server and production bundler
- **React Router** — Client-side SPA routing and navigation
- **Vanilla CSS** — Modern dark-mode aesthetic, CSS variables, glassmorphism, responsive cards

### Backend
- **Node.js** & **Express** — REST API framework
- **Mongoose** — MongoDB object modeling and collection schema enforcement
- **OpenAI API** — `gpt-4o-mini` for grounded chat completion & `text-embedding-3-small` for 1536-dim vector embeddings

### Database & Vector Store
- **MongoDB** — Unified database for:
  - User profiles (`users` collection)
  - Vector knowledge chunks & embeddings (`knowledgechunks` collection)
  - Application data & future workout/nutrition logs

---

## RAG (Retrieval-Augmented Generation) Architecture

### What is RAG and Why Does Arc Use It?
Standard LLMs can hallucinate incorrect numbers, recommend arbitrary diets, or generate bro-science fitness advice. 

**Retrieval-Augmented Generation (RAG)** grounds the AI in a verified repository of peer-reviewed sports science, nutrition consensus statements (e.g., Morton et al., Schoenfeld et al., ACSM, ISSN), and injury-prevention guidelines. When a user asks a question, Arc retrieves the most relevant scientific knowledge chunks from MongoDB before the LLM generates a response, synthesizing scientific evidence with the user's specific profile metrics (weight, goals, equipment, diet).

### RAG Pipeline Flow

```
KNOWLEDGE INGESTION PIPELINE (Offline / npm run ingest)
======================================================
Knowledge Documents (JSON under server/data/knowledge/)
       ↓
Sentence-Boundary Chunking (chunkingService.js)
       ↓
1536-dim Vector Embeddings (embeddingService.js)
       ↓
MongoDB Collection (KnowledgeChunk model)
       ↓
MongoDB Atlas Vector Search Index (vector_index)

LIVE CHAT & GROUNDED REASONING PIPELINE (Online)
================================================
User Question ("How much protein should I eat?")
       ↓
Query Vector Embedding (embeddingService.js)
       ↓
MongoDB Vector Search ($vectorSearch / Cosine Ranking)
       ↓
Top-K Relevant Evidence Chunks (retrievalService.js)
       ↓
System Prompt Assembly (aiService.js):
  ┌──────────────────────────────────────────────────────────┐
  │ • User Profile (Goal, Weight: 78kg, Diet: Vegetarian)    │
  │ • Retrieved Evidence ([ISSN/Morton]: 1.6–2.2 g/kg/day)   │
  │ • Recent Conversation History Window                     │
  │ • Grounding & Anti-Hallucination Directives              │
  └──────────────────────────────────────────────────────────┘
       ↓
LLM Completion (gpt-4o-mini)
       ↓
Response + Transparent Source Attributions
       ↓
React Frontend (Coach UI with Expandable Source Cards)
```

---

## Knowledge Base Structure

Arc organizes evidence documents under `server/data/knowledge/` across four core disciplines:

```
server/data/knowledge/
├── training/
│   ├── progressive-overload.json         # Mechanical tension, progression schemes
│   ├── training-volume.json              # Weekly set landmarks (MEV, MAV, MRV)
│   ├── training-frequency.json           # Split design (PPL, Upper/Lower, Full Body)
│   ├── hypertrophy-and-strength.json     # Rep ranges (1-5, 6-12, 15+), RIR/RPE
│   ├── exercise-selection.json           # Movement patterns & compound vs isolation
│   ├── rest-periods.json                 # Rest intervals (2-3.5 min vs 60-90 sec)
│   └── beginner-training-principles.json # Neuromuscular adaptations & linear progression
├── nutrition/
│   ├── protein-intake.json               # 1.6–2.2 g/kg guidelines & per-meal distribution
│   ├── energy-balance-and-calories.json  # TDEE, surplus for bulk, deficit for cut
│   ├── macronutrients.json               # Protein, fat (0.5–1.2g/kg), and carbs
│   ├── meal-timing-and-distribution.json # Peri-workout window & leucine threshold
│   └── dietary-considerations.json       # Plant-based protein blending & micronutrients
├── recovery/
│   ├── sleep-and-recovery.json           # NREM Stage 3 GH release, 7–9h targets
│   ├── rest-days-and-deloads.json        # Active recovery & deload protocols (-40% volume)
│   └── fatigue-management.json           # CNS vs peripheral fatigue, autoregulation
└── safety/
    ├── technique-and-injury-prevention.json # Valsalva bracing, tempo, warm-up protocols
    └── when-to-stop-and-medical-advice.json  # Red flag pain signals & clinical boundaries
```

### Knowledge Document Format

```json
{
  "title": "Protein Intake for Resistance Training and Body Composition",
  "category": "nutrition",
  "topic": "protein",
  "source": "Morton, R. W., et al. (2018). British Journal of Sports Medicine, 52(6), 376-384.",
  "sourceUrl": "https://pubmed.ncbi.nlm.nih.gov/28698222/",
  "content": "Dietary protein is essential for muscle protein synthesis..."
}
```

---

## Document Chunking & Embeddings

### Chunking (`chunkingService.js`)
- Uses sentence-boundary detection to avoid splitting mid-sentence.
- Budget: ~550 characters per chunk with 1-sentence overlap between consecutive chunks.
- Preserves full document metadata (`title`, `category`, `topic`, `source`, `sourceUrl`, `chunkIndex`, `totalChunks`).

### Embeddings (`embeddingService.js`)
- Model: OpenAI `text-embedding-3-small` (1536 dimensions), configurable via `OPENAI_EMBEDDING_MODEL`.
- The exact same embedding model is used for both knowledge chunks and user queries to maintain embedding space consistency.
- Includes a signed multi-slot feature projection generator for deterministic offline development and test execution.

---

## MongoDB Vector Search Configuration

### Atlas Vector Search Index Definition
When using MongoDB Atlas, create a Search Index on the `knowledgechunks` collection:

```json
{
  "mappings": {
    "dynamic": false,
    "fields": {
      "embedding": {
        "dimensions": 1536,
        "similarity": "cosine",
        "type": "knnVector"
      },
      "metadata": {
        "fields": {
          "category": {
            "type": "token"
          }
        },
        "type": "document"
      }
    }
  }
}
```

### Local Development Support
`retrievalService.js` detects the database deployment. On MongoDB Atlas, it executes the high-speed `$vectorSearch` aggregation stage; on local standalone MongoDB instances, it smoothly falls back to exact vector cosine ranking over stored embeddings.

---

## Ingestion Script

To ingest and index the knowledge base into MongoDB:

```bash
cd server
npm run ingest
```

The script:
1. Loads all JSON files under `server/data/knowledge/`.
2. Chunks documents respecting sentence boundaries.
3. Generates 1536-dimensional embeddings.
4. Resets previous knowledge chunks to prevent duplicate bloat.
5. Saves indexed chunks with metadata into MongoDB.

---

## Installation & Setup

### Prerequisites
- **Node.js** (v18 or higher)
- **MongoDB** (local `mongod` or MongoDB Atlas URI)
- **OpenAI API Key** (optional for offline testing; required for live LLM completions)

### 1. Configure Environment Variables
Copy the example environment configuration in `server/`:

```bash
cp server/.env.example server/.env
```

Edit `server/.env`:

```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/arc
NODE_ENV=development

# LLM & Embedding Configuration
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_MODEL=gpt-4o-mini
OPENAI_EMBEDDING_MODEL=text-embedding-3-small

# Vector Search Configuration
VECTOR_INDEX_NAME=vector_index
SIMILARITY_THRESHOLD=0.35
```

### 2. Ingest Knowledge Base

```bash
cd server
npm run ingest
```

### 3. Run Automated Test Suites

```bash
cd server
node test-day4.js   # Full Day 4 RAG and retrieval benchmark test suite
node test-day3.js   # Day 3 regression test suite
```

### 4. Start the Application

**Start Backend Server:**
```bash
cd server
npm run dev
```

**Start Frontend Application (in a separate terminal):**
```bash
cd client
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Interactive RAG Coach Testing

1. Navigate to **Profile** at `http://localhost:5173/profile` and configure your stats (e.g. 75 kg, Goal: Muscle Gain, Equipment: Dumbbells & Barbell, Diet: Vegetarian).
2. Open **Coach** (`/coach`).
3. Try asking:
   - *"How much protein should I eat?"* → Arc retrieves protein intake guidelines, calculates `1.6–2.2g × 75kg = 120–165g/day`, incorporates vegetarian protein strategies, and lists the scientific citations in the expandable **Knowledge Sources** dropdown.
   - *"What is progressive overload?"* → Arc retrieves double progression and mechanical tension principles.
   - *"How long should I rest between sets?"* → Arc retrieves rest interval guidelines distinguishing heavy compound lifts (2-3.5 min) from accessory work.
   - *"What is the capital of France?"* → Arc recognizes that the query is non-fitness related and politely guides the user back to fitness topics without retrieving irrelevant citations.

---

## API Endpoints

| Method | Endpoint | Description | Status |
|---|---|---|---|
| GET | `/api/health` | Backend health check | ✅ Active |
| GET | `/api/users` | Get all user profiles | ✅ Active |
| GET | `/api/users/:id` | Get user profile by ID | ✅ Active |
| POST | `/api/users` | Create user profile (server validated) | ✅ Active |
| PUT | `/api/users/:id` | Update user profile (server validated) | ✅ Active |
| DELETE | `/api/users/:id` | Delete user profile | ✅ Active |
| GET | `/api/ai/status` | AI Coach status, model, and indexed chunk count | ✅ Active (Day 4) |
| POST | `/api/ai/chat` | RAG-grounded personalized coach completion | ✅ Active (Day 4) |

---

## Project Structure

```
arc/
├── client/                  # React frontend
│   ├── src/
│   │   ├── components/      # Reusable UI components (Navbar, StatusBadge)
│   │   ├── pages/           # Pages (Home, Dashboard, Profile, Coach, Progress)
│   │   │   ├── Coach.jsx    # RAG-grounded AI Coach chat + expandable source cards
│   │   │   └── Coach.css    # Coach & Knowledge source badge styling
│   │   ├── services/        # Frontend API client (api.js)
│   │   ├── App.jsx          # Router & Layout
│   │   └── index.css        # Theme variables & glassmorphism
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
├── server/                  # Express backend
│   ├── config/
│   │   └── db.js            # MongoDB connection
│   ├── data/
│   │   └── knowledge/       # Curated evidence-based knowledge base
│   │       ├── training/    # 7 training science documents
│   │       ├── nutrition/   # 5 nutrition science documents
│   │       ├── recovery/    # 3 recovery & sleep documents
│   │       └── safety/      # 2 safety & biomechanics documents
│   ├── controllers/
│   │   ├── aiController.js    # AI Chat with RAG controller
│   │   ├── userController.js  # User CRUD + validation
│   │   └── healthController.js
│   ├── models/
│   │   ├── User.js            # User profile schema
│   │   └── KnowledgeChunk.js  # Knowledge chunk schema with vector embedding
│   ├── routes/
│   │   ├── ai.js              # AI routes
│   │   ├── users.js           # User profile routes
│   │   └── health.js          # Health check
│   ├── scripts/
│   │   └── ingest.js          # Knowledge ingestion & vector embedding script
│   ├── services/
│   │   ├── chunkingService.js   # Sentence-aware chunker
│   │   ├── embeddingService.js  # OpenAI embeddings + similarity math
│   │   ├── retrievalService.js  # Vector search & relevance ranking
│   │   └── aiService.js         # Grounded prompt engineering & LLM integration
│   ├── middleware/
│   │   └── errorHandler.js
│   ├── test-day4.js         # Day 4 RAG automated test suite
│   ├── test-day3.js         # Day 3 regression test suite
│   ├── server.js            # Express server entry point
│   ├── .env.example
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
- ⬜ **Day 5**: Personalized AI Workout Generation
- ⬜ **Day 6**: Workout Logging & Session Execution
- ⬜ **Day 7**: Progress Analytics & Volume Tracking
