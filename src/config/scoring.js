export const SCORING_WEIGHTS = Object.freeze({
  viajero: Object.freeze({
    precision: 500,
    tiempo: 100,
    pistas: 300,
    racha: 100
  }),
  explorador: Object.freeze({
    precision: 650,
    tiempo: 150,
    pistas: 150,
    racha: 50
  }),
  experto: Object.freeze({
    precision: 700,
    tiempo: 150,
    pistas: 100,
    racha: 50
  })
});

export const MAX_POINTS_PER_QUESTION = 1000;
export const MAX_HINTS_PER_QUESTION = 2;
export const QUESTIONS_PER_GAME = Object.freeze({
  viajero: 3,
  explorador: 4,
  experto: 5
});
export const DISTANCE_FULL_PRECISION_METERS = 50;
export const DISTANCE_ZERO_POINTS_METERS = 1000;
export const DISTANCE_GREEN_LIMIT_METERS = 300;
export const TIME_ZERO_POINTS_SECONDS = 120;

export function getHintPenaltyPoints(mode, hintsUsed) {
  const weights = SCORING_WEIGHTS[mode];
  if (!weights || !Number.isInteger(hintsUsed) || hintsUsed < 0) return null;

  const cappedHints = Math.min(hintsUsed, MAX_HINTS_PER_QUESTION);
  return Math.ceil(weights.pistas * cappedHints / MAX_HINTS_PER_QUESTION);
}

export function classifyDistance(distanceMeters) {
  if (!Number.isFinite(distanceMeters)) return 'unknown';
  if (distanceMeters < DISTANCE_GREEN_LIMIT_METERS) return 'precise';
  if (distanceMeters <= DISTANCE_ZERO_POINTS_METERS) return 'close';
  return 'incorrect';
}

export function calculateQuestionScore(mode, distanceMeters, elapsedSeconds, hintsUsed = 0, previousStreak = 0) {
  const weights = SCORING_WEIGHTS[mode];
  const hintPenaltyPoints = getHintPenaltyPoints(mode, hintsUsed);
  if (!weights || !Number.isFinite(distanceMeters) || !Number.isFinite(elapsedSeconds)
    || hintPenaltyPoints === null || !Number.isInteger(previousStreak) || previousStreak < 0) return null;

  const distanceFactor = distanceMeters <= DISTANCE_FULL_PRECISION_METERS
    ? 1
    : Math.max(0, (DISTANCE_ZERO_POINTS_METERS - distanceMeters)
      / (DISTANCE_ZERO_POINTS_METERS - DISTANCE_FULL_PRECISION_METERS));
  const timeFactor = Math.max(0, 1 - elapsedSeconds / TIME_ZERO_POINTS_SECONDS);
  const accuracyOutcome = classifyDistance(distanceMeters);
  const outsideAccuracyLimit = accuracyOutcome === 'incorrect';
  const precisionPoints = outsideAccuracyLimit ? 0 : Math.round(weights.precision * distanceFactor);
  const timePoints = outsideAccuracyLimit ? 0 : Math.round(weights.tiempo * timeFactor);
  const streakCount = accuracyOutcome === 'precise' ? previousStreak + 1 : 0;
  const streakPoints = streakCount >= 2 ? weights.racha : 0;
  const availableMax = weights.precision + weights.tiempo + streakPoints;

  return {
    precisionPoints,
    timePoints,
    hintsUsed: Math.min(hintsUsed, MAX_HINTS_PER_QUESTION),
    hintPenaltyPoints,
    streakCount,
    streakPoints,
    points: Math.max(0, precisionPoints + timePoints - hintPenaltyPoints + streakPoints),
    availableMax,
    accuracyOutcome,
    isCorrect: accuracyOutcome === 'precise'
  };
}
