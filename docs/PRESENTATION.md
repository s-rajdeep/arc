# Arc — AI Fitness & Nutrition Coach
## Presentation Outline (10-Slide Deck)

---

### Slide 1 — Title & Executive Summary
* **Title**: Arc — Evidence-Grounded AI Fitness & Nutrition Coach
* **Subtitle**: Context-Aware Workout Generation & Performance Feedback Loops Powered by RAG
* **Presenter**: Project Arc Development Team
* **One-Line Pitch**: Arc transforms generic, disjointed fitness advice into an individualized, evidence-grounded coaching experience that continuously adapts to your profile, equipment, and real workout logs.

---

### Slide 2 — The Problem
* **Generic Advice Overload**: Millions of articles exist on lifting and dieting, yet beginners and intermediates struggle to know what applies to their specific body, schedule, and equipment.
* **Disconnected Tools**: Traditional workout loggers don't provide intelligent coaching; general LLMs hallucinate non-scientific routines and have zero awareness of what you lifted yesterday.
* **The Context Gap**: Without connecting user goals + past workout logs + exercise science, AI fitness advice remains superficial and generic.

---

### Slide 3 — The Solution: Arc
* **Holistic Coaching System**: Merges a structured profile, scientific retrieval (RAG), live workout session tracking, and a closed-loop LLM feedback system.
* **Grounded Intelligence**: Every recommendation is anchored in peer-reviewed exercise science and sports nutrition guidelines.
* **True Progressive Overload**: Arc analyzes actual logged set data (loads and reps) to give actionable advice on when to increase weight, deload, or adjust volume.

---

### Slide 4 — Core Feature Pillars
1. **User Profile Engine**: Fine-grained tracking of physical metrics, training goals, days/week, available equipment, and dietary preferences.
2. **Interactive AI Coach**: Real-time conversational coach with multi-turn memory and verifiable source citations.
3. **Evidence-Based RAG Engine**: 38 indexed chunks across training volume, progressive overload, energy balance, protein intake, and recovery.
4. **Structured AI Workout Generator**: Generates custom weekly routines matching frequency, experience, and equipment.
5. **Live Workout Session Logger**: Active workout stopwatch and set logging (weights and reps) with instant MongoDB persistence.
6. **Progress & Consistency Analytics**: Body weight tracking with delta indicators, weekly consistency meters, and recent performance breakdown.

---

### Slide 5 — System Architecture
```
┌────────────────────────────────────────────────────────┐
│             React 19 Frontend SPA (Vite)               │
│  (Command Center Dashboard, Coach, Workout, Progress)  │
└───────────────────────────┬────────────────────────────┘
                            │ REST API Calls (/api)
                            ▼
┌────────────────────────────────────────────────────────┐
│            Express 5 Backend REST Server               │
│      (Auth Guard, RAG Pipeline, Context Engine)        │
└───────┬───────────────────┬────────────────────┬───────┘
        │                   │                    │
        ▼                   ▼                    ▼
┌───────────────┐   ┌───────────────┐   ┌────────────────┐
│ MongoDB Atlas │   │ OpenAI LLM    │   │ OpenAI Vectors │
│ (Mongoose ODM)│   │ (gpt-4o-mini) │   │ (Embeddings)   │
└───────────────┘   └───────────────┘   └────────────────┘
```

---

### Slide 6 — The RAG Knowledge Pipeline
* **Knowledge Base**: Curated scientific papers and consensus guidelines across 4 pillars: Training, Nutrition, Recovery, and Safety.
* **Sentence-Aware Chunking**: Chunks preserved at 100–250 words along sentence boundaries.
* **1536-Dimensional Embeddings**: Generated using OpenAI `text-embedding-3-small`.
* **Cosine Similarity Retrieval**: Queries scored against knowledge vectors with a 0.20 threshold to reject off-topic noise.
* **Source Attribution**: Returns verifiable DOI/URL citations without leaking MongoDB IDs or internal scores.

---

### Slide 7 — The Personalization Feedback Loop
```
User Profile (Goal: Muscle Gain, 4 days/wk)
       +
Past Workout Session Logs (Bench Press: 80kg × 8, 82.5kg × 8, 85kg × 7)
       +
RAG Evidence (Progressive Overload Guidelines)
       +
Conversation Context (User: "Should I increase weight?")
       ↓
Dynamic System Prompt Assembly
       ↓
Grounded LLM Response ("Yes, you hit the top of your 6-8 rep range across 3 sets...")
```

---

### Slide 8 — Live Product Demo & User Journey
* **Step 1**: Instant seed demo profile (`npm run seed`) — Alex Rivera (Muscle Gain, 4 days/week).
* **Step 2**: Command Center Dashboard greeting, stats ribbon, and Today's Workout hero card.
* **Step 3**: Grounded AI Coach conversation asking *"How much protein should I aim for?"* with expandable citation badges.
* **Step 4**: One-click AI workout program generation adhering to user equipment.
* **Step 5**: Live workout session logging with active timer and validated sets.
* **Step 6**: Progress analytics displaying updated weight trends and exercise performance history.

---

### Slide 9 — Key Technical Challenges Overcome
* **Eliminating AI Hallucinations**: Enforced strict prompt boundaries requiring the model to cite retrieved research or state when data is unavailable.
* **Structured Output Reliability**: Leveraged OpenAI JSON mode with strict server-side schema verification for workout plan generation.
* **Context Assembly Optimization**: Windowed conversation turns (last 8) and summarized targeted exercise history to avoid context bloating.
* **Seamless Local & Cloud Vector Search**: Built a portable cosine ranking engine compatible with local development and MongoDB Atlas Vector Search.

---

### Slide 10 — Future Roadmap
* **User Authentication & Social Sharing**: JWT / OAuth2 multi-tenant account security.
* **Wearable Health Integrations**: Apple HealthKit, Garmin, and WHOOP heart rate & sleep sync.
* **Computer Vision Form Analysis**: On-device video form critique for compound barbell lifts.
* **Long-Term Periodization AI**: Automated multi-month macrocycle and deload scheduling based on cumulative fatigue metrics.
