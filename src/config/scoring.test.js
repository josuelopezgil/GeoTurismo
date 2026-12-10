import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateQuestionScore, getHintPenaltyPoints } from './scoring.js';

test('deducts the configured clue penalty as hints are revealed', () => {
  const firstHint = calculateQuestionScore('viajero', 0, 0, 1);
  const secondHint = calculateQuestionScore('viajero', 0, 0, 2);

  assert.equal(firstHint.hintPenaltyPoints, 150);
  assert.equal(firstHint.points, 450);
  assert.equal(secondHint.hintPenaltyPoints, 300);
  assert.equal(secondHint.points, 300);
  assert.equal(getHintPenaltyPoints('explorador', 1), 75);
  assert.equal(getHintPenaltyPoints('experto', 1), 50);
});

test('rejects invalid hint counts and caps the score penalty at two hints', () => {
  assert.equal(calculateQuestionScore('viajero', 0, 0, -1), null);
  assert.equal(calculateQuestionScore('viajero', 0, 0, 1.5), null);
  assert.equal(getHintPenaltyPoints('viajero', 3), 300);
  assert.equal(calculateQuestionScore('experto', 1500, 0, 2).points, 0);
});

test('awards a mode-specific bonus for each precise answer after the first in a streak', () => {
  const firstAnswer = calculateQuestionScore('viajero', 0, 0);
  const secondAnswer = calculateQuestionScore('viajero', 0, 0, 0, firstAnswer.streakCount);
  const brokenStreak = calculateQuestionScore('viajero', 300, 0, 0, secondAnswer.streakCount);

  assert.equal(firstAnswer.streakCount, 1);
  assert.equal(firstAnswer.streakPoints, 0);
  assert.equal(secondAnswer.streakCount, 2);
  assert.equal(secondAnswer.streakPoints, 100);
  assert.equal(secondAnswer.points, 700);
  assert.equal(brokenStreak.streakCount, 0);
  assert.equal(brokenStreak.streakPoints, 0);
});
