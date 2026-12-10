import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadRecentGames, saveRecentGame, suggestPlayerName } from './gameHistory.js';

function createStorage(initialValue = null) {
  let value = initialValue;
  return {
    getItem() {
      return value;
    },
    setItem(key, nextValue) {
      value = nextValue;
    },
    read() {
      return value;
    }
  };
}

test('keeps the latest ten games independently for each mode', () => {
  const history = {
    lastPlayerName: '',
    viajero: Array.from({ length: 10 }, (_, index) => ({ id: `old-${index}` })),
    explorador: [{ id: 'explorer-game' }],
    experto: []
  };
  const storage = createStorage(JSON.stringify(history));

  const updatedHistory = saveRecentGame({ id: 'newest', mode: 'viajero' }, storage);

  assert.equal(updatedHistory.viajero.length, 10);
  assert.equal(updatedHistory.viajero[0].id, 'newest');
  assert.equal(updatedHistory.viajero.at(-1).id, 'old-8');
  assert.deepEqual(updatedHistory.explorador, history.explorador);
  assert.deepEqual(loadRecentGames(storage), updatedHistory);
});

test('does not duplicate a game in its mode table when saved again', () => {
  const storage = createStorage();
  const game = {
    id: 'game-1',
    mode: 'experto',
    playerName: 'Ana',
    totalPoints: 150,
    results: [{ municipality: 'Salento', accuracyOutcome: 'precise' }]
  };

  saveRecentGame(game, storage);
  const history = saveRecentGame(game, storage);

  assert.equal(history.experto.length, 1);
  assert.equal(history.experto[0].totalPoints, 150);
  assert.equal(history.achievementsByPlayer.ana.experto.precisionBadges, 1);
});

test('stores identical game ids separately across mode tables', () => {
  const storage = createStorage();

  saveRecentGame({ id: 'shared-id', mode: 'viajero' }, storage);
  const history = saveRecentGame({ id: 'shared-id', mode: 'explorador' }, storage);

  assert.equal(history.viajero.length, 1);
  assert.equal(history.explorador.length, 1);
  assert.equal(history.viajero[0].id, history.explorador[0].id);
});

test('suggests the last saved player name or a mode-specific default', () => {
  const history = {
    lastPlayerName: '',
    viajero: [{}],
    explorador: [{}],
    experto: []
  };
  assert.equal(suggestPlayerName('viajero', history), 'Viajero 2');
  assert.equal(suggestPlayerName('explorador', history), 'Explorador 2');
  assert.equal(suggestPlayerName('experto', history), 'Experto 1');
  assert.equal(
    suggestPlayerName('experto', { ...history, lastPlayerName: '  Ana  ' }),
    'Ana'
  );
});

test('migrates the previous flat history into per-mode lists', () => {
  const storage = createStorage(JSON.stringify([
    { id: 'expert-game', mode: 'experto', playerName: 'Ana' },
    { id: 'traveler-game', mode: 'viajero', playerName: 'Luis' }
  ]));

  const history = loadRecentGames(storage);

  assert.equal(history.lastPlayerName, 'Ana');
  assert.equal(history.experto[0].id, 'expert-game');
  assert.equal(history.viajero[0].id, 'traveler-game');
  assert.deepEqual(history.explorador, []);
});

test('stores municipality and precision achievements per player and mode', () => {
  const storage = createStorage();
  const firstGame = {
    id: 'first-game',
    mode: 'viajero',
    playerName: 'Ána',
    bestStreak: 2,
    results: [
      { municipality: 'Salento', accuracyOutcome: 'precise' },
      { municipality: 'Salento', accuracyOutcome: 'close' },
      { municipality: 'Armenia', accuracyOutcome: 'precise' }
    ]
  };
  const firstHistory = saveRecentGame(firstGame, storage);
  const firstProfile = firstHistory.achievementsByPlayer.ana.viajero;

  assert.deepEqual(firstProfile.municipalities, ['Salento', 'Armenia']);
  assert.equal(firstProfile.precisionBadges, 2);
  assert.equal(firstProfile.bestStreak, 2);
  assert.deepEqual(firstHistory.viajero[0].achievementsEarned, {
    municipalities: ['Salento', 'Armenia'],
    precisionBadges: 2,
    bestStreak: 2
  });

  const nextHistory = saveRecentGame({
    id: 'next-game',
    mode: 'viajero',
    playerName: 'Ana',
    bestStreak: 1,
    results: [
      { municipality: 'SALENTO', accuracyOutcome: 'precise' },
      { municipality: 'Pijao', accuracyOutcome: 'close' }
    ]
  }, storage);

  assert.deepEqual(nextHistory.achievementsByPlayer.ana.viajero.municipalities, [
    'Salento',
    'Armenia',
    'Pijao'
  ]);
  assert.equal(nextHistory.achievementsByPlayer.ana.viajero.precisionBadges, 3);
  assert.equal(nextHistory.achievementsByPlayer.ana.viajero.bestStreak, 2);
  assert.deepEqual(nextHistory.viajero[0].achievementsEarned.municipalities, ['Pijao']);

  const otherModeHistory = saveRecentGame({
    id: 'explorer-game',
    mode: 'explorador',
    playerName: 'Ana',
    results: [{ municipality: 'Pijao', accuracyOutcome: 'precise' }]
  }, storage);
  assert.deepEqual(otherModeHistory.achievementsByPlayer.ana.explorador.municipalities, ['Pijao']);
  assert.deepEqual(otherModeHistory.achievementsByPlayer.ana.viajero.municipalities, [
    'Salento',
    'Armenia',
    'Pijao'
  ]);

  const otherPlayerHistory = saveRecentGame({
    id: 'other-player-game',
    mode: 'viajero',
    playerName: 'Carlos',
    results: [{ municipality: 'Salento', accuracyOutcome: 'precise' }]
  }, storage);
  assert.deepEqual(otherPlayerHistory.achievementsByPlayer.carlos.viajero.municipalities, ['Salento']);
  assert.deepEqual(loadRecentGames(storage).achievementsByPlayer, otherPlayerHistory.achievementsByPlayer);
});
