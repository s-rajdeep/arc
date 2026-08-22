# Arc System Architecture & Technical Specifications

> **Comprehensive architectural specification for Arc: An AI-Powered Fitness & Nutrition Coach with Evidence-Based Retrieval-Augmented Generation (RAG) and Closed-Loop Workout Personalization.**

---

## 1. System Overview & Core Personalization Pipeline

Arc solves the problem of generic, non-contextual fitness and nutrition advice by combining four distinct information streams into a single evidence-grounded inference engine:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                 ARC CONTEXT ENGINE                                     │
├───────────────────┬───────────────────┬─────────────────────────┬──────────────────────┤
│ 1. User Profile   │ 2. Workout History│ 3. RAG Knowledge Base   │ 4. Conversation      │
│ • Age, Weight     │ • Logged Sessions │ • Exercise Science      │ • Last 8 Turns       │
│ • Goal & Exp      │ • Actual Sets     │ • Nutrition Guidelines  │ • Multi-turn Context │
│ • Equipment       │ • Weight × Reps   │ • Peer-reviewed Chunks  │ • User Queries       │
└─────────┬─────────┴─────────┬─────────┴────────────┬────────────┴──────────┬───────────┘
          │                   │                      │                       │
          └───────────────────┴──────────┬───────────┴───────────────────────┘
                                         ▼
                         Prompt Construction & Grounding
                               (aiService.js)
                                         ▼
                      OpenAI LLM (gpt-4o-mini / JSON Mode)
                                         ▼
                    ┌────────────────────────────────────────┐
                    │ • Personalized Workout Programs        │
                    │ • Contextual Progressive Overload      │
                    │ • Grounded Scientific Citations        │
                    └───────────────────┬────────────────────┘
                                        ▼
                   User Trains & Logs Actual Sets in App
                                        ▼
                  MongoDB Storage (Closes Personalization Loop)
```

---

## 2. Layer-by-Layer Architectural Breakdown

### 2.1 Client Layer (Frontend React SPA)
* **Framework**: React 19 with Vite 8 bundler.
* **Routing**: React Router v7 client-side SPA routing (`/dashboard`, `/profile`, `/workout`, `/coach`, `/progress`).
* **Design System**: Vanilla CSS custom properties (`--bg-primary`, `--accent-cyan`, `--gradient-primary`), dark mode surfaces, accessible contrast ratios, and glassmorphism cards.
* **State & Storage**: Component-level state with `localStorage` persistence for active user session identity (`arc_user_id`).
* **API Client**: [client/src/services/api.js](file:///Users/rajdeep/Documents/Project%20S/arc/client/src/services/api.js) — centralized HTTP wrapper with environment-aware `VITE_API_URL` handling and unified error propagation.

### 2.2 Server Layer (Node.js & Express REST API)
* **Runtime**: Node.js with Express 5 framework.
* **Middleware**:
  * `cors()`: Cross-Origin Resource Sharing.
  * `express.json()`: JSON body parsing.
  * `errorHandler.js`: Centralized error middleware concealing internal stack traces in production.
  * `express.static`: Serves production React build assets in single-container deployment mode.
* **Modular Routing**:
  * `/api/health`: Health status & timestamp.
  * `/api/users`: Profile creation, retrieval, updates, and deletion.
  * `/api/ai`: Grounded chat completions, vector retrieval, and RAG status.
  * `/api/workouts`: AI workout program generation and retrieval.
  * `/api/workout-sessions`: Live session logging and exercise performance queries.
  * `/api/progress`: Body weight check-ins and aggregated consistency metrics.
  * `/api/nutrition`: Evidence-based macronutrient targets calculation.

### 2.3 Database & Vector Store Layer (MongoDB & MongoDB Atlas)
* **Driver**: Mongoose 9 ODM with strict schema validation.
* **Collections**:
  1. `users`: Demographic, physical metrics, training schedule, and equipment constraints.
  2. `workoutprograms`: Multi-day structured AI-generated workout routines.
  3. `workoutsessions`: Actual completed training sessions and set-by-set logs (weight kg, reps).
  4. `weightentries`: Historical body weight entries with date timestamps and notes.
  5. `knowledgechunks`: Vectorized exercise science and nutrition chunks (1536-dim embeddings).

---

## 3. Database Schema Models

### User Model (`models/User.js`)
```javascript
{
  name: { type: String, required: true, trim: true },
  email: { type: String, lowercase: true, trim: true },
  age: { type: Number, min: 13, max: 120 },
  gender: { type: String, enum: ['Male', 'Female', 'Non-binary', 'Prefer not to say'] },
  height: { type: Number, min: 50, max: 300 }, // cm
  weight: { type: Number, min: 20, max: 500 }, // kg
  goal: { type: String, enum: ['Muscle Gain', 'Fat Loss', 'Strength', 'Endurance', 'General Fitness'] },
  experience: { type: String, enum: ['Beginner', 'Intermediate', 'Advanced'] },
  daysPerWeek: { type: Number, min: 1, max: 7, default: 3 },
  equipment: [{ type: String }],
  diet: { type: String, default: 'No Preference' },
  notes: { type: String },
  createdAt: { type: Date, default: Date.now }
}
```

### WorkoutProgram Model (`models/WorkoutProgram.js`)
```javascript
{
  userId: { type: ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true },
  goal: { type: String },
  daysPerWeek: { type: Number },
  experience: { type: String },
  equipment: [{ type: String }],
  source: { type: String, enum: ['AI-Generated', 'Manual', 'Template'], default: 'AI-Generated' },
  isActive: { type: Boolean, default: true },
  days: [{
    dayNumber: { type: Number, required: true },
    name: { type: String, required: true },
    exercises: [{
      name: { type: String, required: true },
      sets: { type: Number, required: true, min: 1 },
      targetReps: { type: String, required: true },
      restSeconds: { type: Number, default: 90 },
      notes: { type: String }
    }]
  }],
  createdAt: { type: Date, default: Date.now }
}
```

### WorkoutSession Model (`models/WorkoutSession.js`)
```javascript
{
  userId: { type: ObjectId, ref: 'User', required: true, index: true },
  workoutProgramId: { type: ObjectId, ref: 'WorkoutProgram' },
  workoutDayName: { type: String, required: true },
  date: { type: Date, default: Date.now, index: true },
  durationMinutes: { type: Number, default: 0 },
  exercises: [{
    exerciseName: { type: String, required: true },
    sets: [{
      setNumber: { type: Number, required: true },
      weight: { type: Number, required: true, min: 0 }, // kg
      reps: { type: Number, required: true, min: 0 },
      completed: { type: Boolean, default: true }
    }],
    notes: { type: String }
  }]
}
```

### WeightEntry Model (`models/WeightEntry.js`)
```javascript
{
  userId: { type: ObjectId, ref: 'User', required: true, index: true },
  weight: { type: Number, required: true, min: 20, max: 500 }, // kg
  date: { type: Date, default: Date.now, index: true },
  notes: { type: String, default: '' }
}
```

### KnowledgeChunk Model (`models/KnowledgeChunk.js`)
```javascript
{
  docId: { type: String, required: true, index: true },
  title: { type: String, required: true },
  category: { type: String, enum: ['training', 'nutrition', 'recovery', 'safety'], required: true, index: true },
  topic: { type: String },
  chunkIndex: { type: Number, required: true },
  totalChunks: { type: Number, required: true },
  text: { type: String, required: true },
  embedding: { type: [Number], required: true }, // 1536 float elements
  source: { type: String },
  sourceUrl: { type: String },
  createdAt: { type: Date, default: Date.now }
}
```

---

## 4. The RAG Knowledge Engine

### 4.1 Ingestion Pipeline
1. **Curated Research**: Stored in `server/data/knowledge/` as Markdown documents with YAML frontmatter containing verifiable DOI/URL citations.
2. **Sentence-Aware Chunking (`chunkingService.js`)**: Splits text into 100–250 word overlapping chunks along sentence boundaries to preserve syntactic meaning.
3. **Embeddings (`embeddingService.js`)**: Generates 1536-dimensional embeddings using OpenAI `text-embedding-3-small`.
4. **Vector Storage**: Upserts vectors and metadata into the `knowledgechunks` collection.

### 4.2 Retrieval & Grounding Pipeline
1. **Query Vectorization**: The incoming user query is embedded into a query vector.
2. **Cosine Similarity Search (`retrievalService.js`)**:
   $$\text{similarity} = \frac{\mathbf{A} \cdot \mathbf{B}}{\|\mathbf{A}\|_2 \|\mathbf{B}\|_2}$$
3. **Threshold Filtering & Deduplication**: Discards chunks below a similarity threshold (0.20) to filter off-topic questions. Deduplicates multiple chunks from the same document.
4. **Context Injection**: Top relevant chunks are formatted into an evidence block and injected into the LLM system prompt.
5. **Transparent Source Attribution**: Returned to the client as clean metadata badges (Title, Category, Publication URL).

---

## 5. End-to-End Data Flow Sequence

```
1. User types message in Coach UI ("Should I increase my bench press weight?")
   │
2. Client sends POST /api/ai/chat { userId, message, history }
   │
3. Express Server triggers aiController.js
   ├── a. Fetch User Profile from MongoDB (Goal: Muscle Gain, Experience: Intermediate)
   ├── b. Fetch Workout History via workoutHistoryService.js (Bench Press: 80kg×8, 82.5kg×8, 85kg×7)
   ├── c. Query RAG vector knowledge base for progressive overload & bench mechanics
   └── d. Assemble dynamic Grounded Prompt:
          • Profile block
          • Performance metrics block
          • Science evidence block
          • Anti-hallucination & grounding constraints
          • Conversation history (last 8 turns)
   │
4. OpenAI gpt-4o-mini processes request and returns tailored coaching advice
   │
5. Server extracts response + source citations and returns HTTP 200 JSON
   │
6. Client UI renders assistant message + expandable Evidence Source chips
```
