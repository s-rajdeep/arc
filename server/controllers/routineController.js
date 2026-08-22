const Routine = require('../models/Routine');
const User = require('../models/User');
const WorkoutProgram = require('../models/WorkoutProgram');

// Standard split templates available to all users
const SYSTEM_TEMPLATES = [
  {
    name: 'Push / Pull / Legs (PPL) Split',
    description: 'Gold-standard 3 or 6-day split grouping synergistic pushing, pulling, and lower body musculature.',
    splitType: 'Push / Pull / Legs',
    daysPerWeek: 3,
    isTemplate: true,
    days: [
      {
        dayNumber: 1,
        name: 'Day 1 — Push (Chest, Shoulders, Triceps)',
        targetMuscleGroups: ['Chest', 'Shoulders', 'Arms'],
        exercises: [
          { exerciseName: 'Barbell Bench Press', sets: 4, targetReps: '6-8', restSeconds: 120, notes: 'Primary compound push' },
          { exerciseName: 'Incline Dumbbell Press', sets: 3, targetReps: '8-10', restSeconds: 90, notes: 'Upper chest focus' },
          { exerciseName: 'Dumbbell Lateral Raise', sets: 4, targetReps: '12-15', restSeconds: 60, notes: 'Side delt isolation' },
          { exerciseName: 'Cable Triceps Pushdown', sets: 3, targetReps: '10-12', restSeconds: 75, notes: 'Triceps lockout' }
        ]
      },
      {
        dayNumber: 2,
        name: 'Day 2 — Pull (Back, Rear Delts, Biceps)',
        targetMuscleGroups: ['Back', 'Shoulders', 'Arms'],
        exercises: [
          { exerciseName: 'Chest-Supported Dumbbell Row', sets: 4, targetReps: '8-10', restSeconds: 120, notes: 'Upper back and lat thickness' },
          { exerciseName: 'Lat Pulldown', sets: 3, targetReps: '10-12', restSeconds: 90, notes: 'Vertical pulling width' },
          { exerciseName: 'Face Pull', sets: 3, targetReps: '15-20', restSeconds: 60, notes: 'Rear delt and rotator cuff' },
          { exerciseName: 'Incline Dumbbell Biceps Curl', sets: 3, targetReps: '10-12', restSeconds: 75, notes: 'Long head biceps focus' }
        ]
      },
      {
        dayNumber: 3,
        name: 'Day 3 — Legs & Core',
        targetMuscleGroups: ['Legs', 'Core'],
        exercises: [
          { exerciseName: 'Barbell Back Squat', sets: 4, targetReps: '6-8', restSeconds: 150, notes: 'Quad and glute power' },
          { exerciseName: 'Romanian Deadlift (RDL)', sets: 4, targetReps: '8-10', restSeconds: 120, notes: 'Hamstring hinge' },
          { exerciseName: 'Bulgarian Split Squat', sets: 3, targetReps: '10-12', restSeconds: 90, notes: 'Unilateral leg strength' },
          { exerciseName: 'Standing Calf Raise', sets: 4, targetReps: '12-15', restSeconds: 60, notes: '2s pause at bottom' },
          { exerciseName: 'Hanging Knee / Leg Raise', sets: 3, targetReps: '12-15', restSeconds: 60, notes: 'Core stability' }
        ]
      }
    ]
  },
  {
    name: 'Upper / Lower 4-Day Split',
    description: 'Balanced frequency hitting every muscle group twice every 7 days for optimal hypertrophy.',
    splitType: 'Upper / Lower',
    daysPerWeek: 4,
    isTemplate: true,
    days: [
      {
        dayNumber: 1,
        name: 'Day 1 — Upper Body Heavy',
        targetMuscleGroups: ['Chest', 'Back', 'Shoulders', 'Arms'],
        exercises: [
          { exerciseName: 'Barbell Bench Press', sets: 4, targetReps: '6-8', restSeconds: 120, notes: 'Power pressing' },
          { exerciseName: 'Chest-Supported Dumbbell Row', sets: 4, targetReps: '8-10', restSeconds: 120, notes: 'Heavy row' },
          { exerciseName: 'Overhead Standing Barbell Press (OHP)', sets: 3, targetReps: '8-10', restSeconds: 90, notes: 'Vertical press' },
          { exerciseName: 'Incline Dumbbell Biceps Curl', sets: 3, targetReps: '10-12', restSeconds: 75, notes: 'Biceps' }
        ]
      },
      {
        dayNumber: 2,
        name: 'Day 2 — Lower Body Heavy',
        targetMuscleGroups: ['Legs', 'Core'],
        exercises: [
          { exerciseName: 'Barbell Back Squat', sets: 4, targetReps: '6-8', restSeconds: 150, notes: 'Heavy squat' },
          { exerciseName: 'Romanian Deadlift (RDL)', sets: 4, targetReps: '8-10', restSeconds: 120, notes: 'Hamstrings' },
          { exerciseName: 'Leg Press', sets: 3, targetReps: '10-12', restSeconds: 90, notes: 'Quad hypertrophy' },
          { exerciseName: 'Hanging Knee / Leg Raise', sets: 3, targetReps: '12-15', restSeconds: 60, notes: 'Core' }
        ]
      },
      {
        dayNumber: 3,
        name: 'Day 3 — Upper Body Hypertrophy',
        targetMuscleGroups: ['Chest', 'Back', 'Shoulders', 'Arms'],
        exercises: [
          { exerciseName: 'Incline Dumbbell Press', sets: 4, targetReps: '8-10', restSeconds: 90, notes: 'Upper chest' },
          { exerciseName: 'Lat Pulldown', sets: 4, targetReps: '10-12', restSeconds: 90, notes: 'Lats' },
          { exerciseName: 'Dumbbell Lateral Raise', sets: 4, targetReps: '12-15', restSeconds: 60, notes: 'Lateral delts' },
          { exerciseName: 'Cable Triceps Pushdown', sets: 3, targetReps: '12-15', restSeconds: 60, notes: 'Triceps' }
        ]
      },
      {
        dayNumber: 4,
        name: 'Day 4 — Lower Body & Posterior Chain',
        targetMuscleGroups: ['Legs', 'Core'],
        exercises: [
          { exerciseName: 'Bulgarian Split Squat', sets: 3, targetReps: '10-12', restSeconds: 90, notes: 'Unilateral' },
          { exerciseName: 'Lying Leg Curl', sets: 4, targetReps: '10-12', restSeconds: 75, notes: 'Hamstring isolation' },
          { exerciseName: 'Standing Calf Raise', sets: 4, targetReps: '12-15', restSeconds: 60, notes: 'Calves' }
        ]
      }
    ]
  }
];

/**
 * Seed system templates if empty
 */
exports.seedTemplatesIfEmpty = async () => {
  try {
    const count = await Routine.countDocuments({ isTemplate: true });
    if (count === 0) {
      await Routine.insertMany(SYSTEM_TEMPLATES);
    }
  } catch (err) {
    console.error('Error seeding routine templates:', err);
  }
};

/**
 * @desc    Get user routines + system templates
 * @route   GET /api/routines
 * @access  Public / Protected
 */
exports.getRoutines = async (req, res, next) => {
  try {
    const userId = req.query.userId || (req.user ? req.user._id : null);
    
    // Ensure system templates exist
    await exports.seedTemplatesIfEmpty();

    const query = { $or: [{ isTemplate: true }] };
    if (userId) {
      query.$or.push({ userId });
    }

    const routines = await Routine.find(query).sort({ isTemplate: -1, createdAt: -1 });

    res.status(200).json({
      success: true,
      count: routines.length,
      routines
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Get single routine by ID
 * @route   GET /api/routines/:id
 * @access  Public / Protected
 */
exports.getRoutineById = async (req, res, next) => {
  try {
    const routine = await Routine.findById(req.params.id);
    if (!routine) {
      return res.status(404).json({ success: false, message: 'Routine not found' });
    }

    res.status(200).json({
      success: true,
      routine
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Create a custom routine
 * @route   POST /api/routines
 * @access  Public / Protected
 */
exports.createRoutine = async (req, res, next) => {
  try {
    const userId = req.user ? req.user._id : req.body.userId;
    const { name, description, splitType, daysPerWeek, days, isActive } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: 'Routine name is required' });
    }

    if (!days || !Array.isArray(days) || days.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one workout day is required in the routine' });
    }

    // If marked active, deactivate other user routines
    if (isActive && userId) {
      await Routine.updateMany({ userId }, { isActive: false });
    }

    const routine = await Routine.create({
      userId,
      name,
      description,
      splitType: splitType || 'Custom',
      daysPerWeek: daysPerWeek || days.length,
      days,
      isTemplate: false,
      isActive: !!isActive
    });

    if (isActive && userId) {
      await User.findByIdAndUpdate(userId, { activeRoutineId: routine._id });
    }

    res.status(201).json({
      success: true,
      message: 'Routine created successfully',
      routine
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Update a custom routine
 * @route   PUT /api/routines/:id
 * @access  Public / Protected
 */
exports.updateRoutine = async (req, res, next) => {
  try {
    const routine = await Routine.findById(req.params.id);
    if (!routine) {
      return res.status(404).json({ success: false, message: 'Routine not found' });
    }

    if (routine.isTemplate) {
      return res.status(400).json({ success: false, message: 'System templates cannot be edited directly. Please duplicate it first.' });
    }

    if (req.user && routine.userId && routine.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to edit this routine' });
    }

    const { name, description, splitType, daysPerWeek, days, isActive } = req.body;

    if (isActive && routine.userId) {
      await Routine.updateMany({ userId: routine.userId }, { isActive: false });
      await User.findByIdAndUpdate(routine.userId, { activeRoutineId: routine._id });
    }

    const updated = await Routine.findByIdAndUpdate(
      req.params.id,
      {
        name: name || routine.name,
        description: description !== undefined ? description : routine.description,
        splitType: splitType || routine.splitType,
        daysPerWeek: daysPerWeek || routine.daysPerWeek,
        days: days || routine.days,
        isActive: isActive !== undefined ? isActive : routine.isActive
      },
      { returnDocument: 'after', runValidators: true }
    );

    res.status(200).json({
      success: true,
      message: 'Routine updated successfully',
      routine: updated
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Delete a custom routine
 * @route   DELETE /api/routines/:id
 * @access  Public / Protected
 */
exports.deleteRoutine = async (req, res, next) => {
  try {
    const routine = await Routine.findById(req.params.id);
    if (!routine) {
      return res.status(404).json({ success: false, message: 'Routine not found' });
    }

    if (routine.isTemplate) {
      return res.status(400).json({ success: false, message: 'System templates cannot be deleted.' });
    }

    if (req.user && routine.userId && routine.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this routine' });
    }

    await Routine.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Routine deleted successfully'
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Duplicate a routine or template to user's saved routines
 * @route   POST /api/routines/:id/duplicate
 * @access  Public / Protected
 */
exports.duplicateRoutine = async (req, res, next) => {
  try {
    const userId = req.user ? req.user._id : req.body.userId;
    if (!userId) {
      return res.status(400).json({ success: false, message: 'User ID is required to duplicate routine' });
    }

    const sourceRoutine = await Routine.findById(req.params.id);
    if (!sourceRoutine) {
      return res.status(404).json({ success: false, message: 'Source routine not found' });
    }

    const duplicate = await Routine.create({
      userId,
      name: `${sourceRoutine.name} (Copy)`,
      description: sourceRoutine.description,
      splitType: sourceRoutine.splitType,
      daysPerWeek: sourceRoutine.daysPerWeek,
      days: sourceRoutine.days,
      isTemplate: false,
      isActive: false
    });

    res.status(201).json({
      success: true,
      message: 'Routine duplicated successfully',
      routine: duplicate
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Activate a routine as current workout program
 * @route   POST /api/routines/:id/activate
 * @access  Public / Protected
 */
exports.activateRoutine = async (req, res, next) => {
  try {
    const userId = req.user ? req.user._id : req.body.userId;
    if (!userId) {
      return res.status(400).json({ success: false, message: 'User ID is required to activate routine' });
    }

    const routine = await Routine.findById(req.params.id);
    if (!routine) {
      return res.status(404).json({ success: false, message: 'Routine not found' });
    }

    // Deactivate all existing routines for user
    await Routine.updateMany({ userId }, { isActive: false });

    let activeRoutineId = routine._id;

    // If user activated a system template, duplicate it as their personal active routine
    if (routine.isTemplate) {
      const personalRoutine = await Routine.create({
        userId,
        name: routine.name,
        description: routine.description,
        splitType: routine.splitType,
        daysPerWeek: routine.daysPerWeek,
        days: routine.days,
        isTemplate: false,
        isActive: true
      });
      activeRoutineId = personalRoutine._id;
    } else {
      routine.isActive = true;
      await routine.save();
    }

    // Synchronize with User activeRoutineId
    await User.findByIdAndUpdate(userId, { activeRoutineId });

    // Also update WorkoutProgram active state so legacy views work synchronously
    await WorkoutProgram.updateMany({ userId }, { isActive: false });
    await WorkoutProgram.create({
      userId,
      name: routine.name,
      goal: 'Routine Active',
      daysPerWeek: routine.daysPerWeek,
      source: 'Manual',
      isActive: true,
      days: (routine.days || []).map(d => ({
        dayNumber: d.dayNumber,
        name: d.name,
        targetMuscleGroups: d.targetMuscleGroups || [],
        exercises: (d.exercises || []).map(e => ({
          name: e.exerciseName || e.name || 'Exercise',
          sets: e.sets || 3,
          targetReps: e.targetReps || '8-12',
          restSeconds: e.restSeconds || 90,
          notes: e.notes || ''
        }))
      }))
    });

    res.status(200).json({
      success: true,
      message: `Activated routine: "${routine.name}" as your active training split`,
      activeRoutineId
    });
  } catch (err) {
    next(err);
  }
};

