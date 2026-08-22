# Arc — 5–10 Minute Live Demonstration Script

This script provides a reproducible, step-by-step guide for demonstrating Arc during evaluation or presentation.

---

## Pre-Demo Setup (1 minute)

1. Ensure the backend server and frontend client are running:
   ```bash
   # Terminal 1: Backend
   cd server && npm run dev

   # Terminal 2: Frontend
   cd client && npm run dev
   ```
2. Populate the clean demonstration dataset:
   ```bash
   cd server && npm run seed
   ```
3. Open your browser to `http://localhost:5173`.
4. Open the browser DevTools Console and execute:
   ```javascript
   localStorage.setItem('arc_user_id', '6a8961f4c0240445d31405dd');
   window.location.reload();
   ```

---

## Live Demonstration Flow (6–8 minutes)

### Phase 1: Problem & Vision (1 minute)
* **Speaker Script**:
  > *"Fitness enthusiasts and beginners face a major problem: online advice is generic and disjointed. Generic AI assistants hallucinate routines and don't know what you lifted yesterday, while workout logging apps lack intelligence. Arc bridges this gap by combining an individualized user profile, past workout session logs, and peer-reviewed scientific retrieval (RAG) into a single closed-loop AI coach."*

### Phase 2: Command Center Dashboard (1 minute)
* **Action**: Navigate to `http://localhost:5173/dashboard`.
* **Talking Points**:
  * Point out the **dynamic time-aware greeting**: *"Good morning / afternoon, Alex."*
  * Highlight the **Stats Ribbon**: Live weight (`78.5 kg` with `+0.4 kg` delta pill), weekly consistency meter (`2 / 4 days`), and total completed workouts (`2`).
  * Show the **Today's Workout Hero Card**: Identifies the next scheduled workout (*"Day 3 — Upper Hypertrophy & Arms"*) with a direct `"▶ Start Workout"` action button.

### Phase 3: Grounded AI Coach & RAG Retrieval (2 minutes)
* **Action**: Click on the **Coach** tab in the navigation bar.
* **Talking Points & Actions**:
  1. Note the **RAG Online** status badge and user profile avatar pill.
  2. Click the quick prompt chip: *"How much protein should I aim for?"*
  3. Show the generated response:
     * Arc calculates a personalized target (~157g/day based on 78.5 kg body weight).
     * Arc cites peer-reviewed consensus (Morton et al., 2018 / ISSN guidelines).
  4. Expand the **Evidence Sources** badge at the bottom of the message:
     * Point out the clean citation cards linking to real literature without exposing internal MongoDB IDs or vector scores.
  5. Ask an off-topic question: *"What is the capital of France?"*
     * Show that Arc answers politely while declining to cite irrelevant exercise documents.

### Phase 4: AI Workout Program & Live Logger (2 minutes)
* **Action**: Click on the **Workout** tab in the navigation bar.
* **Talking Points & Actions**:
  1. Show the **4-Day Upper/Lower Hypertrophy Split** structured by AI for Alex's 4-day schedule and gym equipment.
  2. Click across the day tabs (*Day 1*, *Day 2*, *Day 3*, *Day 4*) showing target sets, reps, rest intervals, and coaching cues.
  3. Click **"▶ Start Workout: Day 1"** to enter the **Live Session Logger**.
  4. Demonstrate the active stopwatch timer.
  5. Modify Set 1 on Barbell Bench Press to `85 kg` × `8 reps`, and click `"✓ Mark Done"`.
  6. Click **"+ Add Set"** to dynamically insert Set 5.
  7. Click **"✓ Finish & Log Workout to Arc"**.
  8. Point out the success banner confirming persistence to MongoDB.

### Phase 5: Progress Analytics & Workout History to AI (2 minutes)
* **Action 1**: Navigate to the **Progress** tab.
* **Talking Points & Actions**:
  1. Show the updated **Weekly Consistency Meter** (`3 / 4 days` — 75% complete).
  2. Point out the **Recent Exercise Performance** card displaying the exact sets just logged for Barbell Bench Press.
  3. Click **"+ Log Body Weight"**, enter `78.8 kg`, and save.
* **Action 2**: Return to the **Coach** tab.
* **Talking Points & Actions**:
  1. Ask Arc: *"Should I increase my bench press weight?"*
  2. Observe the AI response: Arc inspects the actual sets just logged (`85 kg × 8 reps`), notes that the top of the target rep range was achieved, and gives a scientific progressive overload recommendation to increase by 2.5 kg on the next session.

### Phase 6: Conclusion (30 seconds)
* **Speaker Script**:
  > *"Arc successfully connects profile personalization, real-world workout tracking, and scientific knowledge retrieval into an intuitive, production-grade application that feels like a true fitness coach in your pocket."*
