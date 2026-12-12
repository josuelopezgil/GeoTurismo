import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateQuestionScore, getHintPenaltyPoints } from './scoring.js';

test('deducts the configured clue penalty as hints are revealed', () => {
  const firstHint = calculateQuestionScore('viajero', 100, 0, 1);
  const secondHint = calculateQuestionScore('viajero', 100, 0, 2);

  assert.equal(firstHint.hintPenaltyPoints, 100);
  assert.equal(firstHint.points, 858);
  assert.equal(secondHint.hintPenaltyPoints, 200);
  assert.equal(secondHint.points, 758);
  assert.equal(getHintPenaltyPoints('explorador', 1), 100);
  assert.equal(getHintPenaltyPoints('experto', 1), 100);
});

test('rejects invalid hint counts and caps the score penalty at two hints', () => {
  assert.equal(calculateQuestionScore('viajero', 0, 0, -1), null);
  assert.equal(calculateQuestionScore('viajero', 0, 0, 1.5), null);
  assert.equal(getHintPenaltyPoints('viajero', 3), 200);
  assert.equal(calculateQuestionScore('experto', 1500, 0, 2).points, 0);
});

test('awards 1,000 points within 50 meters regardless of mode, time, or hints', () => {
  for (const mode of ['viajero', 'explorador', 'experto']) {
    for (const distance of [0, 50]) {
      const score = calculateQuestionScore(mode, distance, 180, 2);
      assert.equal(score.points, 1000);
      assert.equal(score.availableMax, 1000);
      assert.equal(score.hintPenaltyPoints, 0);
      assert.equal(score.precisionPoints, 1000);
    }
  }
});

test('uses the same scoring formula in every mode and caps non-perfect answers below 1,000', () => {
  const scores = ['viajero', 'explorador', 'experto']
    .map(mode => calculateQuestionScore(mode, 50.01, 0, 0));

  assert.deepEqual(scores[0], scores[1]);
  assert.deepEqual(scores[1], scores[2]);
  assert.equal(scores[0].points, 999);
  assert.equal(scores[0].availableMax, 1000);
});

test('awards a common bonus for each precise answer after the first in a streak', () => {
  const firstAnswer = calculateQuestionScore('viajero', 200, 0);
  const secondAnswer = calculateQuestionScore('viajero', 200, 0, 0, firstAnswer.streakCount);
  const brokenStreak = calculateQuestionScore('viajero', 300, 0, 0, secondAnswer.streakCount);

  assert.equal(firstAnswer.streakCount, 1);
  assert.equal(firstAnswer.streakPoints, 0);
  assert.equal(secondAnswer.streakCount, 2);
  assert.equal(secondAnswer.streakPoints, 100);
  assert.equal(secondAnswer.points, 974);
  assert.equal(brokenStreak.streakCount, 0);
  assert.equal(brokenStreak.streakPoints, 0);
});
