const COMMON_SCORING_WEIGHTS = Object.freeze({
  precision: 800,
  tiempo: 200,
  pistas: 200,
  racha: 100
});

export const SCORING_WEIGHTS = Object.freeze({
  viajero: COMMON_SCORING_WEIGHTS,
  explorador: COMMON_SCORING_WEIGHTS,
  experto: COMMON_SCORING_WEIGHTS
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
  const configuredHintPenalty = getHintPenaltyPoints(mode, hintsUsed);
  if (!weights || !Number.isFinite(distanceMeters) || !Number.isFinite(elapsedSeconds)
    || configuredHintPenalty === null || !Number.isInteger(previousStreak) || previousStreak < 0) return null;

  const accuracyOutcome = classifyDistance(distanceMeters);
  const perfectLocation = distanceMeters <= DISTANCE_FULL_PRECISION_METERS;
  if (perfectLocation) {
    return {
      precisionPoints: MAX_POINTS_PER_QUESTION,
      timePoints: 0,
      hintsUsed: Math.min(hintsUsed, MAX_HINTS_PER_QUESTION),
      hintPenaltyPoints: 0,
      streakCount: accuracyOutcome === 'precise' ? previousStreak + 1 : 0,
      streakPoints: 0,
      points: MAX_POINTS_PER_QUESTION,
      availableMax: MAX_POINTS_PER_QUESTION,
      accuracyOutcome,
      isCorrect: accuracyOutcome === 'precise'
    };
  }

  const distanceFactor = Math.max(0, (DISTANCE_ZERO_POINTS_METERS - distanceMeters)
    / (DISTANCE_ZERO_POINTS_METERS - DISTANCE_FULL_PRECISION_METERS));
  const timeFactor = Math.max(0, 1 - elapsedSeconds / TIME_ZERO_POINTS_SECONDS);
  const outsideAccuracyLimit = accuracyOutcome === 'incorrect';
  const precisionPoints = outsideAccuracyLimit ? 0 : Math.round(weights.precision * distanceFactor);
  let timePoints = outsideAccuracyLimit ? 0 : Math.round(weights.tiempo * timeFactor);
  const hintPenaltyPoints = configuredHintPenalty;
  const streakCount = accuracyOutcome === 'precise' ? previousStreak + 1 : 0;
  const requestedStreakPoints = streakCount >= 2 ? weights.racha : 0;
  const maximumOutsidePerfectRange = MAX_POINTS_PER_QUESTION - 1;
  const pointsBeforeStreak = Math.max(0, precisionPoints + timePoints - hintPenaltyPoints);
  if (pointsBeforeStreak > maximumOutsidePerfectRange) {
    timePoints = Math.max(0, timePoints - (pointsBeforeStreak - maximumOutsidePerfectRange));
  }
  const cappedPointsBeforeStreak = Math.max(0, precisionPoints + timePoints - hintPenaltyPoints);
  const streakPoints = Math.min(
    requestedStreakPoints,
    Math.max(0, maximumOutsidePerfectRange - cappedPointsBeforeStreak)
  );

  return {
    precisionPoints,
    timePoints,
    hintsUsed: Math.min(hintsUsed, MAX_HINTS_PER_QUESTION),
    hintPenaltyPoints,
    streakCount,
    streakPoints,
    points: cappedPointsBeforeStreak + streakPoints,
    availableMax: MAX_POINTS_PER_QUESTION,
    accuracyOutcome,
    isCorrect: accuracyOutcome === 'precise'
  };
}
