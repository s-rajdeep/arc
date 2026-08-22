# Arc System Architecture & Technical Specifications

> **Comprehensive architectural specification for Arc: An Authenticated, Safety-Aware, Adaptive AI Fitness & Nutrition Platform with Evidence-Based RAG, PR Engine, Standardized Exercise Catalog, Saved Training Splits, and Closed-Loop Performance Progression.**

---

## 1. System Overview & Core Personalization Pipeline

Arc integrates user identity, physical metrics, health constraints, exercise catalogs, saved splits, and actual workout session logs into a safety-grounded context engine:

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

## 2. Layer-by-Layer Architectural Breakdown

### 2.1 Client Layer (Frontend React SPA)
* **Framework**: React 19 with Vite 8 bundler.
* **Routing**: React Router v7 client-side SPA routing (`/dashboard`, `/coach`, `/workout`, `/routines`, `/exercises`, `/progress`, `/nutrition`, `/profile`, `/auth`).
* **Design System**: Vanilla CSS tokens (`--bg-surface`, `--accent-cyan`, `--gradient-primary`), dark mode surfaces, accessible contrast ratios, and glassmorphism cards.
* **State & Authentication**: JWT Bearer token stored in `localStorage` (`arc_auth_token`) and active user ID (`arc_user_id`).
* **API Client**: [client/src/services/api.js](file:///Users/rajdeep/Documents/Project%20S/arc/client/src/services/api.js) — centralized HTTP wrapper with environment-aware `VITE_API_URL` handling and unified error propagation.

### 2.2 Server Layer (Node.js & Express REST API)
* **Runtime**: Node.js with Express 5 framework.
* **Middleware**:
  * `cors()`: Cross-Origin Resource Sharing.
  * `express.json()`: JSON body parsing.
  * `middleware/auth.js`: JWT token verification and user ownership enforcement.
  * `middleware/errorHandler.js`: Centralized error middleware concealing internal stack traces in production.
  * `express.static`: Serves production React build assets in single-container deployment mode.
* **Modular Routing**:
  * `/api/health`: Health status & timestamp.
  * `/api/auth`: Register, login, session validation, and health constraint updates.
  * `/api/users`: Profile creation, retrieval, updates, and deletion.
  * `/api/exercises`: Standard exercise catalog, filters, exercise history, and PR stats.
  * `/api/routines`: Saved splits (PPL, Upper/Lower, custom), duplicate, and activation.
  * `/api/ai`: Grounded chat, in-session substitution, weekly review, and "Ask About My Data".
  * `/api/workouts`: AI workout generation and retrieval.
  * `/api/workout-sessions`: Live session logging and set validation.
  * `/api/progress`: Body weight check-ins, PR timelines, and consistency analytics.
  * `/api/nutrition`: Macro calculations and College Mess Assistant.

### 2.3 Database & Vector Store Layer (MongoDB & MongoDB Atlas)
* **Driver**: Mongoose 9 ODM with strict schema validation.
* **Collections**:
  1. `users`: Auth credentials, physical metrics, training schedule, and sensitive health constraints.
  2. `exercises`: Standard exercise catalog with movement patterns, cues, and contraindications.
  3. `routines`: Saved multi-day training splits and templates.
  4. `workoutprograms`: Multi-day structured AI-generated workout routines.
  5. `workoutsessions`: Actual completed training sessions and set-by-set logs (weight kg, reps).
  6. `personalrecords`: Deterministic PR records (Heaviest Weight, Est. 1RM, Best Volume).
  7. `weightentries`: Historical body weight entries with date timestamps and notes.
  8. `knowledgechunks`: Vectorized fitness and clinical safety chunks (1536-dim embeddings).

---

## 3. Detailed Subsystem Specifications

### 3.1 Authentication & Cross-Device Access
* Passwords hashed using `bcryptjs` with salt factor 10.
* Stateless, signed JWT tokens signed with server secret (`HS256`).
* User ownership verified on every user-dependent request (`requireOwnership` in `auth.js`).

### 3.2 Standard Exercise Database (`models/Exercise.js`)
* Standard catalog of 24+ foundational movements.
* Indexed by `category`, `equipment`, and `movementPattern`.
* Includes technique cues, safety notes, and medical contraindications.

### 3.3 Saved Routines & Training Splits (`models/Routine.js`)
* Support for PPL, Upper/Lower, Full Body, and Custom splits.
* Full CRUD + duplicate + activate capabilities.
* Direct integration with the Live Workout Session Engine.

### 3.4 PR & Statistics Engine (`services/prService.js`)
* Real-time PR detection upon session logging.
* Calculates Heaviest Load, Best Reps, Best Volume Set, and Estimated 1RM via Epley formula:
  $$\text{1RM} = \text{Weight} \times \left(1 + \frac{\text{Reps}}{30}\right)$$

### 3.5 Adaptive Workout Progression (`services/progressionService.js`)
* Evidence-based Double Progression evaluation comparing actual logged reps vs. planned rep ranges.
* Determines when to increase load (+2.5kg / +5kg), progress reps, or consider deloads.

### 3.6 Safety Constraint Engine & Medical Safety RAG (`services/safetyConstraintEngine.js`)
* Curated clinical safety documents for Lumbar Spine, Shoulder Impingement, Knee Tendinopathy, and Hernia safety.
* Pre-generation and post-generation workout filtering: Contraindicated movements are automatically substituted with safe alternatives before the workout reaches the user.
* Strict medical disclaimers preventing unauthorized diagnostic claims.

### 3.7 Nutrition & College Mess Assistant (`services/nutritionService.js`)
* Portion and macro distribution estimator for user-selected cafeteria items (*Rice, Dal, Paneer, Eggs, Curd, etc.*) tailored to protein goals (~2.0 g/kg) and caloric targets.
