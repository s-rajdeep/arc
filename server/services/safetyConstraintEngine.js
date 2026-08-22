/**
 * Arc Safety Constraint Engine
 * 
 * Enforces medical & physical constraint verification BEFORE candidate workouts or
 * exercise advice reach the user.
 * 
 * Rules:
 * 1. Never diagnose, cure, or provide medical clearance.
 * 2. Filter out contraindicated movements based on user-disclosed injuries/conditions.
 * 3. Proactively substitute contraindicated exercises with evidence-based safe alternatives.
 * 4. Advise consultation with a qualified medical professional when limitations are ambiguous.
 */

// Known clinical contraindication mappings
const CONTRAINDICATION_RULES = [
  {
    conditionKeywords: ['lumbar', 'lower back', 'disc herniation', 'spondylolisthesis', 'sciatica'],
    contraindicatedExercises: ['barbell back squat', 'conventional barbell deadlift', 'barbell deadlift', 'good morning', 'barbell bent-over row', 'standing overhead barbell press'],
    substitutions: {
      'barbell back squat': 'Leg Press',
      'conventional barbell deadlift': 'Lying Leg Curl',
      'barbell deadlift': 'Lying Leg Curl',
      'barbell bent-over row': 'Chest-Supported Dumbbell Row',
      'standing overhead barbell press': 'Incline Dumbbell Press'
    },
    safetyReason: 'Avoids excessive compressive axial spinal loading and shear forces on the lumbar column.'
  },
  {
    conditionKeywords: ['shoulder', 'impingement', 'rotator cuff', 'labrum'],
    contraindicatedExercises: ['behind-the-neck barbell press', 'overhead standing barbell press (ohp)', 'overhead standing barbell press', 'wide-grip barbell bench press'],
    substitutions: {
      'overhead standing barbell press (ohp)': 'Incline Dumbbell Press',
      'overhead standing barbell press': 'Incline Dumbbell Press',
      'wide-grip barbell bench press': 'Incline Dumbbell Press'
    },
    safetyReason: 'Limits subacromial narrowing and reduces extreme internal rotation in the coronal plane.'
  },
  {
    conditionKeywords: ['patellar', 'knee', 'patellofemoral', 'tendinitis'],
    contraindicatedExercises: ['leg extension', 'sissy squat', 'jumping plyometrics'],
    substitutions: {
      'leg extension': 'Romanian Deadlift (RDL)'
    },
    safetyReason: 'Minimizes peak patellofemoral joint contact stress and terminal open-chain quadriceps shearing.'
  },
  {
    conditionKeywords: ['hernia', 'inguinal'],
    contraindicatedExercises: ['conventional barbell deadlift', 'barbell back squat', 'hanging knee / leg raise'],
    substitutions: {
      'conventional barbell deadlift': 'Lying Leg Curl',
      'barbell back squat': 'Leg Press',
      'hanging knee / leg raise': 'Farmer\'s Walk'
    },
    safetyReason: 'Reduces extreme intra-abdominal pressure spikes caused by heavy Valsalva maneuvers.'
  }
];

/**
 * Check a single exercise name against health constraints
 */
exports.evaluateExerciseSafety = (exerciseName, healthConstraints) => {
  if (!healthConstraints || !exerciseName) {
    return { isSafe: true, flagReason: null, recommendedSubstitute: null };
  }

  const nameLower = exerciseName.toLowerCase();
  const allUserConditionTexts = [];

  if (healthConstraints.injuries && Array.isArray(healthConstraints.injuries)) {
    healthConstraints.injuries.forEach(inj => {
      if (inj.bodyPart) allUserConditionTexts.push(inj.bodyPart.toLowerCase());
      if (inj.description) allUserConditionTexts.push(inj.description.toLowerCase());
      if (inj.restrictedMovements) {
        inj.restrictedMovements.forEach(m => allUserConditionTexts.push(m.toLowerCase()));
      }
    });
  }

  if (healthConstraints.diagnosedConditions && Array.isArray(healthConstraints.diagnosedConditions)) {
    healthConstraints.diagnosedConditions.forEach(cond => {
      if (cond.name) allUserConditionTexts.push(cond.name.toLowerCase());
      if (cond.contraindications) {
        cond.contraindications.forEach(c => allUserConditionTexts.push(c.toLowerCase()));
      }
    });
  }

  if (healthConstraints.movementLimitations && Array.isArray(healthConstraints.movementLimitations)) {
    healthConstraints.movementLimitations.forEach(m => allUserConditionTexts.push(m.toLowerCase()));
  }

  // Check matching rules
  for (const rule of CONTRAINDICATION_RULES) {
    const conditionMatched = rule.conditionKeywords.some(keyword =>
      allUserConditionTexts.some(userText => userText.includes(keyword))
    );

    if (conditionMatched) {
      const isContraindicated = rule.contraindicatedExercises.some(contra =>
        nameLower.includes(contra) || contra.includes(nameLower)
      );

      if (isContraindicated) {
        const substitute = rule.substitutions[nameLower] || 'Leg Press';
        return {
          isSafe: false,
          safe: false,
          flagReason: rule.safetyReason,
          recommendedSubstitute: substitute,
          substitutedWith: substitute
        };
      }
    }
  }

  return {
    isSafe: true,
    safe: true,
    flagReason: null,
    recommendedSubstitute: null,
    substitutedWith: null
  };
};


/**
 * Filter an entire candidate workout program to ensure no contraindicated exercises pass through
 */
exports.filterWorkoutCandidate = (candidateWorkout, healthConstraints) => {
  if (!candidateWorkout || !candidateWorkout.days || !healthConstraints) {
    return { workout: candidateWorkout, modifiedCount: 0, modifications: [] };
  }

  let modifiedCount = 0;
  const modifications = [];

  const sanitizedDays = candidateWorkout.days.map(day => {
    const sanitizedExercises = (day.exercises || []).map(ex => {
      const evaluation = exports.evaluateExerciseSafety(ex.name, healthConstraints);

      if (!evaluation.isSafe) {
        modifiedCount++;
        modifications.push({
          originalExercise: ex.name,
          substitutedWith: evaluation.recommendedSubstitute,
          reason: evaluation.flagReason
        });

        return {
          ...ex,
          name: evaluation.recommendedSubstitute,
          notes: `Modified for safety: Substituted for ${ex.name} (${evaluation.flagReason})`
        };
      }

      return ex;
    });

    return {
      ...day,
      exercises: sanitizedExercises
    };
  });

  return {
    workout: {
      ...candidateWorkout,
      days: sanitizedDays
    },
    modifiedCount,
    modifications
  };
};

/**
 * Build system prompt instructions containing user health constraints and strict medical disclaimers
 */
exports.buildSafetyPromptInstructions = (healthConstraints) => {
  if (!healthConstraints) return '';

  const constraintsList = [];

  if (healthConstraints.injuries && healthConstraints.injuries.length > 0) {
    healthConstraints.injuries.forEach(inj => {
      constraintsList.push(`- Injury: ${inj.bodyPart} (${inj.severity || 'Moderate'} severity) — ${inj.description || 'Movement restriction'}`);
    });
  }

  if (healthConstraints.diagnosedConditions && healthConstraints.diagnosedConditions.length > 0) {
    healthConstraints.diagnosedConditions.forEach(cond => {
      constraintsList.push(`- Diagnosed Condition: ${cond.name} (${cond.notes || 'Strict contraindication monitoring'})`);
    });
  }

  if (healthConstraints.movementLimitations && healthConstraints.movementLimitations.length > 0) {
    constraintsList.push(`- Movement Limitations: ${healthConstraints.movementLimitations.join(', ')}`);
  }

  if (constraintsList.length === 0) return '';

  return `
=== USER HEALTH & SAFETY CONSTRAINTS ===
The user has disclosed the following physical limitations:
${constraintsList.join('\n')}

CRITICAL MEDICAL SAFETY & ETHICAL RULES:
1. Arc is an AI fitness assistant, NOT a medical doctor or physiotherapist. Do not diagnose, claim to cure, or give medical clearance.
2. NEVER prescribe exercises that violate the user's disclosed limitations.
3. If an exercise is inappropriate, explain that it has been substituted to avoid spinal/joint strain, and suggest discussing alternatives with a qualified healthcare professional.
4. If a condition is ambiguous or safety is uncertain, recommend professional clinical evaluation rather than guessing.
=========================================
`;
};
