const path = require('path');
const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const connectDB = require('./config/db');
const errorHandler = require('./middleware/errorHandler');

dotenv.config();

// Connect to database
connectDB().then(async () => {
  try {
    const { seedExercisesIfEmpty } = require('./controllers/exerciseController');
    const { seedTemplatesIfEmpty } = require('./controllers/routineController');
    const { seedFoodsIfEmpty } = require('./controllers/nutritionController');
    await seedExercisesIfEmpty();
    await seedTemplatesIfEmpty();
    await seedFoodsIfEmpty();
  } catch (seedErr) {
    console.warn('Initial seeding note:', seedErr.message);
  }
});

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Mount API routers
app.use('/api/health', require('./routes/health'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/exercises', require('./routes/exercises'));
app.use('/api/routines', require('./routes/routines'));
app.use('/api/workouts', require('./routes/workouts'));
app.use('/api/workout-sessions', require('./routes/workoutSessions'));
app.use('/api/progress', require('./routes/progress'));
app.use('/api/nutrition', require('./routes/nutrition'));
app.use('/api/ai', require('./routes/ai'));


// Explicit 404 handler for unmatched API routes (guarantees JSON, never HTML)
app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    error: `API route not found: ${req.method} ${req.originalUrl}`
  });
});

// Serve static frontend assets in production if built
const clientDistPath = path.join(__dirname, '../client/dist');
app.use(express.static(clientDistPath));

app.get('{*splat}', (req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  res.sendFile(path.join(clientDistPath, 'index.html'), (err) => {
    if (err) {
      next();
    }
  });
});

// Error handling middleware (guarantees JSON error response)
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
}

module.exports = app;


