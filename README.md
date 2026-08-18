# Arc

**Your AI-powered fitness and nutrition coach.**

Arc is a full-stack web application that provides personalized fitness coaching, nutrition guidance, and workout planning powered by AI. It combines a modern React interface with an intelligent backend to deliver tailored recommendations based on your goals, experience, and progress.

---

## Planned Features

Arc is being built over a 7-day development sprint. The following features are planned:

| Feature | Description | Status |
|---------|-------------|--------|
| **AI Fitness Coach** | Conversational AI coach for personalized fitness advice | 🔜 Planned (Day 3) |
| **RAG Knowledge Base** | Retrieval-augmented generation using fitness/nutrition research | 🔜 Planned (Day 4) |
| **Personalized Workouts** | AI-generated workout plans based on your profile | 🔜 Planned (Day 5) |
| **Workout Tracking** | Log and track your workouts over time | 🔜 Planned (Day 6) |
| **Progress Tracking** | Visualize your fitness progress with charts | 🔜 Planned (Day 7) |
| **Nutrition Guidance** | Protein and nutrition recommendations | 🔜 Planned |
| **User Profiles** | Personalized profiles with goals and preferences | ✅ Functional (Day 2) |
| **Full-Stack Architecture** | React → Express → MongoDB pipeline | ✅ Complete (Day 1) |

## Tech Stack

### Frontend
- **React** — UI library for building the interface
- **Vite** — Fast development server and build tool
- **React Router** — Client-side routing and navigation
- **CSS** — Custom styling with CSS variables and clean design

### Backend
- **Node.js** — JavaScript runtime
- **Express** — Web framework for REST API
- **Mongoose** — MongoDB object modeling

### Database
- **MongoDB** — NoSQL database for flexible data storage

### Communication
- **REST API** — Frontend ↔ Backend communication

## Architecture

```
React Frontend (Vite)
       ↓
  Express REST API
       ↓
  MongoDB (Mongoose)
```

### Future AI Architecture

```
User
  ↓
React Frontend
  ↓
Backend API
  ↓
User Profile + Workout History
  ↓
RAG Retrieval (Vector DB)
  ↓
Relevant Fitness Knowledge
  ↓
LLM (AI Model)
  ↓
Personalized Response
```

## Installation

### Prerequisites

- **Node.js** (v18 or higher)
- **npm** (comes with Node.js)
- **MongoDB** (local installation or MongoDB Atlas cloud)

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

Edit `server/.env` and set your MongoDB connection string:

```
MONGODB_URI=mongodb://localhost:27017/arc
PORT=5000
```

If using **MongoDB Atlas**, replace the URI with your Atlas connection string.

### 5. Start MongoDB

**Local MongoDB:**

```bash
mongod
```

**MongoDB Atlas:** No action needed — your Atlas URI handles the connection.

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

### Quick Verification & Testing Profile Flow

1. Open `http://localhost:5173` in your browser.
2. Navigate to **Profile** and fill in your details (Name, Age, Height, Weight, Goal, Training days, Equipment, Diet).
3. Click **Create Profile**. Data will be validated and saved in MongoDB.
4. Navigate to **Dashboard** to see your personalized stats, training information, and current goal loaded from the database.
5. Return to **Profile**, update a value (e.g. weight), and save. The changes persist across page reloads and update the dashboard.

## Demo User System (Temporary)

Authentication (login/signup, JWT, OAuth) will be implemented in later stages. For Day 2, a demo-user approach is used:
- When a profile is created, the generated MongoDB `_id` is stored in browser `localStorage`.
- Subsequent visits use this stored ID to fetch and update the profile via `GET /api/users/:id` and `PUT /api/users/:id`.

## API Endpoints

### Available (Days 1 & 2)

| Method | Endpoint | Description | Status |
|--------|----------|-------------|--------|
| GET | `/api/health` | Backend health check | ✅ Active |
| GET | `/api/users` | Get all users | ✅ Active |
| GET | `/api/users/:id` | Get user by ID | ✅ Active |
| POST | `/api/users` | Create user profile (with validation) | ✅ Active |
| PUT | `/api/users/:id` | Update user profile (with validation) | ✅ Active |
| DELETE | `/api/users/:id` | Delete user profile | ✅ Active |

### Placeholder (Future Days)

| Method | Endpoint | Description | Status |
|--------|----------|-------------|--------|
| * | `/api/workouts/*` | Workout management | 🔜 Planned |
| * | `/api/nutrition/*` | Nutrition tracking | 🔜 Planned |
| * | `/api/ai/*` | AI coach interface | 🔜 Planned |

## Project Structure

```
arc/
├── client/                  # React frontend
│   ├── src/
│   │   ├── components/      # Reusable UI components (Navbar, StatusBadge)
│   │   ├── pages/           # Pages (Home, Dashboard, Profile, Coach, Progress)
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
│   │   ├── healthController.js
│   │   ├── userController.js  # User CRUD + validation
│   │   ├── workoutController.js (placeholder)
│   │   ├── nutritionController.js (placeholder)
│   │   └── aiController.js (placeholder)
│   ├── models/              # Mongoose schemas
│   │   ├── User.js          # User profile model
│   │   ├── Workout.js       # Workout model (placeholder)
│   │   └── Nutrition.js     # Nutrition model (placeholder)
│   ├── routes/              # Express routes
│   │   ├── health.js
│   │   ├── users.js
│   │   ├── workouts.js
│   │   ├── nutrition.js
│   │   └── ai.js
│   ├── middleware/
│   │   └── errorHandler.js
│   ├── server.js            # Server entry point
│   ├── .env.example
│   └── package.json
│
├── .gitignore
└── README.md
```

## Current Status

**Day 2 — User Profile System Complete**

- ✅ Full-stack architecture established (React → Express → MongoDB)
- ✅ User Profile system with Mongoose schema & validation
- ✅ Full User CRUD API (`GET`, `POST`, `PUT`, `DELETE` `/api/users`)
- ✅ Client-side & server-side form validation
- ✅ Dynamic Dashboard displaying real database profile data
- ✅ Frontend API service layer with error handling
- ✅ Demo-user mechanism via localStorage
- ⬜ AI/RAG coaching functionality (Day 3 & 4)
- ⬜ Workout generation & tracking (Day 5 & 6)
- ⬜ Progress analytics charts (Day 7)

## License

This project is part of a 7-day development sprint and is currently in active development.
