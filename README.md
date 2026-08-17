# Arc

**Your AI-powered fitness and nutrition coach.**

Arc is a full-stack web application that provides personalized fitness coaching, nutrition guidance, and workout planning powered by AI. It combines a modern React interface with an intelligent backend to deliver tailored recommendations based on your goals, experience, and progress.

---

## Planned Features

Arc is being built over a 7-day development sprint. The following features are planned:

| Feature | Description | Status |
|---------|-------------|--------|
| **AI Fitness Coach** | Conversational AI coach for personalized fitness advice | 🔜 Planned |
| **RAG Knowledge Base** | Retrieval-augmented generation using fitness/nutrition research | 🔜 Planned |
| **Personalized Workouts** | AI-generated workout plans based on your profile | 🔜 Planned |
| **Workout Tracking** | Log and track your workouts over time | 🔜 Planned |
| **Progress Tracking** | Visualize your fitness progress with charts | 🔜 Planned |
| **Nutrition Guidance** | Protein and nutrition recommendations | 🔜 Planned |
| **User Profiles** | Personalized profiles with goals and preferences | ✅ Foundation |
| **Full-Stack Architecture** | React → Express → MongoDB pipeline | ✅ Complete |

## Tech Stack

### Frontend
- **React** — UI library for building the interface
- **Vite** — Fast development server and build tool
- **React Router** — Client-side routing and navigation
- **CSS** — Custom styling with CSS variables and modern design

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

### Quick Verification

1. Open `http://localhost:5173` in your browser
2. Navigate to the Dashboard
3. Confirm the "Backend Status: Connected" badge appears
4. Visit `http://localhost:5000/api/health` to verify the API directly

## API Endpoints

### Available (Day 1)

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Backend health check |
| GET | `/api/users` | Get all users |
| GET | `/api/users/:id` | Get user by ID |
| POST | `/api/users` | Create a new user |
| PUT | `/api/users/:id` | Update a user |
| DELETE | `/api/users/:id` | Delete a user |

### Placeholder (Future)

| Method | Endpoint | Description |
|--------|----------|-------------|
| * | `/api/workouts/*` | Workout management (planned) |
| * | `/api/nutrition/*` | Nutrition tracking (planned) |
| * | `/api/ai/*` | AI coach interface (planned) |

## Project Structure

```
arc/
├── client/                  # React frontend
│   ├── src/
│   │   ├── components/      # Reusable UI components
│   │   ├── pages/           # Page components
│   │   ├── services/        # API service layer
│   │   ├── App.jsx          # Main app with routing
│   │   ├── App.css          # App-level styles
│   │   ├── main.jsx         # Entry point
│   │   └── index.css        # Global styles & theme
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
│
├── server/                  # Express backend
│   ├── config/
│   │   └── db.js            # MongoDB connection
│   ├── controllers/         # Route handlers
│   │   ├── healthController.js
│   │   ├── userController.js
│   │   ├── workoutController.js
│   │   ├── nutritionController.js
│   │   └── aiController.js
│   ├── models/              # Mongoose schemas
│   │   ├── User.js
│   │   ├── Workout.js
│   │   └── Nutrition.js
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

**Day 1 — Foundation Complete**

- ✅ Full-stack architecture established
- ✅ React frontend with routing and placeholder pages
- ✅ Express backend with REST API structure
- ✅ MongoDB connection with Mongoose
- ✅ User model defined
- ✅ Frontend ↔ Backend communication verified
- ✅ Environment variable configuration
- ⬜ AI/RAG functionality (planned for later days)
- ⬜ Authentication (planned for later days)
- ⬜ Workout generation (planned for later days)

## License

This project is part of a development sprint and is currently in active development.
