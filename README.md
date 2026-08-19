# Arc

**Your AI-powered fitness and nutrition coach.**

Arc is a full-stack web application that provides personalized fitness coaching, nutrition guidance, and workout planning powered by AI. It combines a modern React interface with an intelligent backend to deliver tailored recommendations based on your goals, experience, and progress.

---

## Sprint Features & Roadmap

Arc is being built over a 7-day development sprint:

| Feature | Description | Status |
|---------|-------------|--------|
| **AI Fitness Coach** | Conversational AI coach with personalized profile context | ✅ Functional (Day 3) |
| **RAG Knowledge Base** | Retrieval-augmented generation using fitness/nutrition research | 🔜 Planned (Day 4) |
| **Personalized Workouts** | AI-generated workout plans based on your profile | 🔜 Planned (Day 5) |
| **Workout Tracking** | Log and track your workouts over time | 🔜 Planned (Day 6) |
| **Progress Tracking** | Visualize your fitness progress with charts | 🔜 Planned (Day 7) |
| **Nutrition Guidance** | Protein and nutrition recommendations tailored to user stats | ✅ Functional (Day 3) |
| **User Profiles** | Personalized profiles with goals and preferences | ✅ Functional (Day 2) |
| **Full-Stack Architecture** | React → Express → MongoDB pipeline | ✅ Complete (Day 1) |

## Tech Stack

### Frontend
- **React** — UI library for building the interface
- **Vite** — Fast development server and build tool
- **React Router** — Client-side routing and navigation
- **CSS** — Custom styling with CSS variables, modern dark-mode aesthetic, and responsive layout

### Backend
- **Node.js** — JavaScript runtime
- **Express** — Web framework for REST API
- **Mongoose** — MongoDB object modeling
- **OpenAI API** — LLM integration for personalized coaching

### Database
- **MongoDB** — NoSQL database for user profiles and application data

### Communication
- **REST API** — Frontend ↔ Backend communication (`/api/users`, `/api/ai`, `/api/health`)

## Architecture

### Day 3 AI Architecture

```
User Message + Session History
        ↓
React Frontend (Vite)
        ↓
POST /api/ai/chat
        ↓
AI Controller (`aiController.js`)
        ↓
MongoDB Profile Lookup (`User.findById`)
        ↓
AI Service Layer (`aiService.js`)
[User Profile Context + Coaching System Prompt + History Window]
        ↓
OpenAI Chat Completion API (`gpt-4o-mini`)
        ↓
Personalized Coach Response
        ↓
React Conversational UI
```

### Future Architecture (Day 4+)

```
User Question + Profile + History
        ↓
RAG Retrieval (Vector DB Knowledge Base)  <-- Planned for Day 4
        ↓
Relevant Fitness Knowledge + User Profile
        ↓
LLM API
        ↓
Personalized Evidence-Grounded Response
```

> **Note on RAG**: RAG (Retrieval-Augmented Generation), vector databases, embeddings, and document chunking are **not** implemented in Day 3 and are planned for **Day 4**.

## Installation & Setup

### Prerequisites

- **Node.js** (v18 or higher)
- **npm** (comes with Node.js)
- **MongoDB** (local installation or MongoDB Atlas)
- **OpenAI API Key** (for AI coaching)

### 1. Clone the Repository

```bash
git clone https://github.com/your-username/arc.git
cd arc
```

### 2. Install Backend Dependencies

```bash
cd server
npm install
```

### 3. Install Frontend Dependencies

```bash
cd ../client
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the `server/` directory:

```bash
cp server/.env.example server/.env
```

Edit `server/.env` and configure:

```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/arc
NODE_ENV=development

# LLM Configuration (Day 3)
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_MODEL=gpt-4o-mini
```

### 5. Start MongoDB

**Local MongoDB:**
```bash
mongod
```

### 6. Start the Backend

```bash
cd server
npm run dev
```

The backend runs at `http://localhost:5000`.

### 7. Start the Frontend

In a new terminal:

```bash
cd client
npm run dev
```

The frontend runs at `http://localhost:5173`.

## Testing the AI Coach (Day 3)

1. Open `http://localhost:5173` in your browser.
2. If you haven't created a profile yet, navigate to **Profile** and enter your details (Goal, Weight, Experience, Training days, Diet).
3. Navigate to **Coach** in the top navigation bar.
4. Notice your active profile badge loaded in the AI Coach header.
5. Click one of the suggested quick prompts (e.g. *"How much protein should I aim for daily?"* or *"What should I focus on to reach my goal?"*).
6. Arc will return a personalized response tailored specifically to your weight, goal, and dietary preference.
7. Ask a follow-up question (e.g., *"What if I don't eat dairy?"* or *"Can you adjust this for 4 days?"*) — Arc remembers recent conversation turns during your session.

### Running Automated Day 3 Tests

```bash
cd server
node test-day3.js
```

## API Endpoints

### Active Endpoints

| Method | Endpoint | Description | Status |
|--------|----------|-------------|--------|
| GET | `/api/health` | Backend health check | ✅ Active |
| GET | `/api/users` | Get all users | ✅ Active |
| GET | `/api/users/:id` | Get user by ID | ✅ Active |
| POST | `/api/users` | Create user profile (validated) | ✅ Active |
| PUT | `/api/users/:id` | Update user profile (validated) | ✅ Active |
| DELETE | `/api/users/:id` | Delete user profile | ✅ Active |
| GET | `/api/ai/status` | AI Coach service status & config | ✅ Active (Day 3) |
| POST | `/api/ai/chat` | Personalized AI chat response | ✅ Active (Day 3) |

### Placeholder Endpoints (Future Days)

| Method | Endpoint | Description | Status |
|--------|----------|-------------|--------|
| * | `/api/workouts/*` | Workout management & generation | 🔜 Planned (Day 5 & 6) |
| * | `/api/nutrition/*` | Persistent nutrition tracking | 🔜 Planned |

## Project Structure

```
arc/
├── client/                  # React frontend
│   ├── src/
│   │   ├── components/      # Reusable UI components (Navbar, StatusBadge)
│   │   ├── pages/           # Pages (Home, Dashboard, Profile, Coach, Progress)
│   │   │   ├── Coach.jsx    # AI Coach chat interface (Day 3)
│   │   │   └── Coach.css    # AI Coach styles (Day 3)
│   │   ├── services/        # API service layer (api.js)
│   │   ├── App.jsx          # Main app with routing
│   │   ├── App.css          # App-level styles
│   │   ├── main.jsx         # Entry point
│   │   └── index.css        # Global styles & theme variables
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
├── server/                  # Express backend
│   ├── config/
│   │   └── db.js            # MongoDB connection
│   ├── controllers/         # Route handlers
│   │   ├── aiController.js    # AI Chat controller (Day 3)
│   │   ├── healthController.js
│   │   ├── userController.js  # User CRUD + validation
│   │   ├── workoutController.js (placeholder)
│   │   └── nutritionController.js (placeholder)
│   ├── services/            # Service layer
│   │   └── aiService.js     # AI prompt construction & LLM integration (Day 3)
│   ├── models/              # Mongoose schemas
│   │   ├── User.js          # User profile model
│   │   ├── Workout.js       # Workout model (placeholder)
│   │   └── Nutrition.js     # Nutrition model (placeholder)
│   ├── routes/              # Express routes
│   │   ├── ai.js            # AI routes (Day 3)
│   │   ├── health.js
│   │   ├── users.js
│   │   ├── workouts.js
│   │   └── nutrition.js
│   ├── middleware/
│   │   └── errorHandler.js
│   ├── test-day3.js         # Automated Day 3 test suite
│   ├── server.js            # Server entry point
│   ├── .env.example
│   └── package.json
│
├── .gitignore
└── README.md
```

## Current Status

**Day 3 — AI Fitness Coach Integration Complete**

- ✅ Modular AI service layer (`aiService.js`, `aiController.js`, `aiRoutes.js`)
- ✅ Profile context injection (Goal, Weight, Height, Experience, Equipment, Diet)
- ✅ Personalized prompt engineering with safety disclaimers & expert coach persona
- ✅ Multi-turn session conversation history support
- ✅ Interactive AI Coach conversational UI with thinking indicators & quick suggestions
- ✅ Server-side API key protection (no keys exposed to client)
- ✅ Day 1 (Foundation) & Day 2 (User Profiles) fully operational
- ⬜ RAG Knowledge Base Retrieval (Day 4)
- ⬜ Personalized Workout Generation (Day 5)
- ⬜ Workout Logging & Tracking (Day 6)
- ⬜ Progress Analytics (Day 7)

## License

This project is part of a 7-day development sprint and is currently in active development.
