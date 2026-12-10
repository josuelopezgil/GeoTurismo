const GAME_HISTORY_KEY = 'geoturismo.recentGames';
const MAX_RECENT_GAMES = 10;
const GAME_MODES = ['viajero', 'explorador', 'experto'];

function createEmptyGameHistory(lastPlayerName = '') {
  return {
    lastPlayerName,
    achievementsByPlayer: {},
    viajero: [],
    explorador: [],
    experto: []
  };
}

function createEmptyAchievementProgress() {
  return {
    municipalities: [],
    precisionBadges: 0,
    bestStreak: 0
  };
}

function normalizeProgressKey(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLocaleLowerCase();
}

function normalizeAchievementProfiles(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};

  return Object.fromEntries(Object.entries(value).map(([playerKey, profile]) => {
    const normalizedProfile = {};
    GAME_MODES.forEach(mode => {
      const progress = profile?.[mode];
      normalizedProfile[mode] = {
        municipalities: Array.isArray(progress?.municipalities)
          ? progress.municipalities.filter(municipality => typeof municipality === 'string' && municipality.trim())
          : [],
        precisionBadges: Number.isInteger(progress?.precisionBadges)
          ? Math.max(0, progress.precisionBadges)
          : 0,
        bestStreak: Number.isInteger(progress?.bestStreak)
          ? Math.max(0, progress.bestStreak)
          : 0
      };
    });
    return [playerKey, normalizedProfile];
  }));
}

function normalizeGameHistory(value) {
  if (Array.isArray(value)) {
    const history = createEmptyGameHistory(value[0]?.playerName?.trim() || '');
    value.forEach(game => {
      if (GAME_MODES.includes(game?.mode)) {
        history[game.mode].push(game);
      }
    });
    GAME_MODES.forEach(mode => {
      history[mode] = history[mode].slice(0, MAX_RECENT_GAMES);
    });
    return history;
  }

  if (!value || typeof value !== 'object') {
    throw new TypeError('El historial guardado no tiene un formato válido.');
  }

  const history = createEmptyGameHistory(
    typeof value.lastPlayerName === 'string' ? value.lastPlayerName : ''
  );
  GAME_MODES.forEach(mode => {
    history[mode] = Array.isArray(value[mode])
      ? value[mode].slice(0, MAX_RECENT_GAMES)
      : [];
  });
  history.achievementsByPlayer = normalizeAchievementProfiles(value.achievementsByPlayer);
  return history;
}

export function suggestPlayerName(mode, gameHistory) {
  const lastSavedName = gameHistory.lastPlayerName?.trim();
  if (lastSavedName) return lastSavedName;

  const modeName = {
    viajero: 'Viajero',
    explorador: 'Explorador',
    experto: 'Experto'
  }[mode] || 'Jugador';
  return `${modeName} ${(gameHistory[mode]?.length || 0) + 1}`;
}

export function loadRecentGames(storage) {
  try {
    const targetStorage = storage ?? window.localStorage;
    const serializedHistory = targetStorage.getItem(GAME_HISTORY_KEY);
    if (!serializedHistory) return createEmptyGameHistory();
    return normalizeGameHistory(JSON.parse(serializedHistory));
  } catch (error) {
    console.error('No se pudo leer el historial de partidas:', error);
    return createEmptyGameHistory();
  }
}

export function saveRecentGame(game, storage) {
  try {
    if (!GAME_MODES.includes(game.mode)) {
      throw new TypeError('La modalidad de la partida no es válida.');
    }

    const targetStorage = storage ?? window.localStorage;
    const gameHistory = loadRecentGames(targetStorage);
    const existingGame = gameHistory[game.mode].find(previousGame => previousGame.id === game.id);
    if (existingGame) return gameHistory;

    const playerName = game.playerName?.trim() || 'Jugador';
    const playerKey = normalizeProgressKey(playerName);
    const playerProfile = gameHistory.achievementsByPlayer[playerKey]
      || Object.fromEntries(GAME_MODES.map(mode => [mode, createEmptyAchievementProgress()]));
    const currentProgress = playerProfile[game.mode] || createEmptyAchievementProgress();
    const municipalitiesByKey = new Map();
    (game.results || []).forEach(result => {
      const municipality = result?.municipality?.trim();
      const key = municipality ? normalizeProgressKey(municipality) : '';
      if (key && !municipalitiesByKey.has(key)) municipalitiesByKey.set(key, municipality);
    });
    const municipalities = [...municipalitiesByKey.values()];
    const visitedMunicipalityKeys = new Set(
      currentProgress.municipalities.map(normalizeProgressKey)
    );
    const newlyVisitedMunicipalities = municipalities.filter(
      municipality => !visitedMunicipalityKeys.has(normalizeProgressKey(municipality))
    );
    const precisionBadgesEarned = (game.results || []).filter(
      result => result?.accuracyOutcome === 'precise'
    ).length;
    const bestStreak = Math.max(currentProgress.bestStreak, game.bestStreak || 0);
    const updatedProgress = {
      municipalities: [...currentProgress.municipalities, ...newlyVisitedMunicipalities],
      precisionBadges: currentProgress.precisionBadges + precisionBadgesEarned,
      bestStreak
    };
    const gameWithAchievements = {
      ...game,
      achievementsEarned: {
        municipalities: newlyVisitedMunicipalities,
        precisionBadges: precisionBadgesEarned,
        bestStreak: bestStreak > currentProgress.bestStreak ? bestStreak : 0
      },
      achievementsProgress: {
        municipalities: updatedProgress.municipalities.length,
        precisionBadges: updatedProgress.precisionBadges,
        bestStreak: updatedProgress.bestStreak
      }
    };
    const updatedModeGames = [
      gameWithAchievements,
      ...gameHistory[game.mode]
    ].slice(0, MAX_RECENT_GAMES);
    const updatedHistory = {
      ...gameHistory,
      lastPlayerName: game.playerName?.trim() || gameHistory.lastPlayerName,
      achievementsByPlayer: {
        ...gameHistory.achievementsByPlayer,
        [playerKey]: {
          ...playerProfile,
          [game.mode]: updatedProgress
        }
      },
      [game.mode]: updatedModeGames
    };

    targetStorage.setItem(GAME_HISTORY_KEY, JSON.stringify(updatedHistory));
    return updatedHistory;
  } catch (error) {
    console.error('No se pudo guardar el resultado de la partida:', error);
    return null;
  }
}
