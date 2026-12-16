import { useEffect, useRef, useState } from 'react';
import { FaBuilding, FaCube, FaGlobeAmericas, FaLightbulb, FaMap, FaQuestionCircle, FaMapMarkerAlt, FaLayerGroup, FaTools, FaTrophy } from 'react-icons/fa';
import photoLocationsUrl from '../fotos/fotografias_quindio_geoturismo.geojson?url';
import Sidebar from './components/Sidebar';
import MapView from './components/MapView';
import HelpModal from './components/HelpModal';
import ConfirmationModal from './components/ConfirmationModal';
import RightPanel from './components/RightPanel';
import ModeSelection from './components/ModeSelection';
import { GEOGRAPHIC_LEVELS } from './config/GeographicLevels';
import { BASEMAPS } from './config/basemaps';
import {
  calculateQuestionScore,
  MAX_HINTS_PER_QUESTION,
  QUESTIONS_PER_GAME
} from './config/scoring';
import { calculateDistanceMeters } from './utils/geography';
import { loadRecentGames, saveRecentGame, suggestPlayerName } from './utils/gameHistory';
import { getOptimizedPhotoUrl } from './utils/photoUrls';
import { isSuitableGameQuestion, selectQuestions } from './utils/gameQuestions';
import { getInitialLanguage, saveLanguage, SUPPORTED_LANGUAGES, translate } from './i18n';
import tourismThemeCatalog from '../json/temas_turisticos.json';

const TOURISM_THEMES = tourismThemeCatalog.themes
  .filter(theme => theme.active)
  .sort((first, second) => first.order - second.order);
const DEFAULT_THEME_ID = TOURISM_THEMES[0]?.id || 'all';

function App() {
  const [language, setLanguage] = useState(getInitialLanguage);
  const [selectedMode, setSelectedMode] = useState(null);
  const [expertVariant, setExpertVariant] = useState('nivel1');
  const [showModeSelection, setShowModeSelection] = useState(true);
  const [departamento, setDepartamento] = useState('63');
  const [municipio, setMunicipio] = useState('63001');
  const [claseCensal, setClaseCensal] = useState('');
  const [centroPoblado, setCentroPoblado] = useState('');
  const [nombreDepartamento, setNombreDepartamento] = useState('Quindío');
  const [nombreMunicipio, setNombreMunicipio] = useState('Armenia');
  const [nivelGeografico] = useState(GEOGRAPHIC_LEVELS.MUNICIPIO);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [mobilePanel, setMobilePanel] = useState(null);
  const [mobileGameDialogOpen, setMobileGameDialogOpen] = useState(false);
  const [sidebarPanel, setSidebarPanel] = useState('ubicacion');
  const [showHelp, setShowHelp] = useState(false);
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [expertPhotoPreview, setExpertPhotoPreview] = useState(null);
  const [photoLocationTarget, setPhotoLocationTarget] = useState(null);
  const [gameSelection, setGameSelection] = useState(null);
  const [expertCollectionPlacements, setExpertCollectionPlacements] = useState({});
  const [expertCollectionPlacementTimes, setExpertCollectionPlacementTimes] = useState({});
  const [expertCollectionResults, setExpertCollectionResults] = useState([]);
  const [gameAnswerConfirmed, setGameAnswerConfirmed] = useState(false);
  const [correctGameCoordinates, setCorrectGameCoordinates] = useState(null);
  const [photoCatalog, setPhotoCatalog] = useState([]);
  const [gameQuestions, setGameQuestions] = useState([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [gameResults, setGameResults] = useState([]);
  const [hintsByQuestion, setHintsByQuestion] = useState({});
  const [recentGamesByMode, setRecentGamesByMode] = useState(() => loadRecentGames());
  const [pendingGameRecord, setPendingGameRecord] = useState(null);
  const [savedGameRecord, setSavedGameRecord] = useState(null);
  const [playerNameInput, setPlayerNameInput] = useState('');
  const [gameHistorySaveFailed, setGameHistorySaveFailed] = useState(false);
  const [gameStatus, setGameStatus] = useState('idle');
  const [questionElapsedSeconds, setQuestionElapsedSeconds] = useState(0);
  const questionStartedAtRef = useRef(null);
  const previousGameQuestionsRef = useRef([]);
  const gameSessionIdRef = useRef(0);
  const finishedGameSessionIdRef = useRef(null);
  const [showPhotoHints, setShowPhotoHints] = useState(false);
  const [selectedThemeId, setSelectedThemeId] = useState(DEFAULT_THEME_ID);
  const [basemap, setBasemap] = useState('callejero');
  const [basemapBeforeMobile3D, setBasemapBeforeMobile3D] = useState(null);
  const [showBuildings, setShowBuildings] = useState(false);

  useEffect(() => {
    document.documentElement.lang = language;
    saveLanguage(language);
  }, [language]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(photoLocationsUrl, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then(data => {
        const questions = (data.features || [])
          .filter(feature => feature.geometry?.type === 'Point')
          .map(feature => {
            const properties = feature.properties || {};
            const longitude = Number(properties.longitud_objetivo ?? feature.geometry.coordinates?.[0]);
            const latitude = Number(properties.latitud_objetivo ?? feature.geometry.coordinates?.[1]);
            if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return null;
            return {
              id: properties.id_fotografia,
              properties,
              correctCoordinates: [longitude, latitude]
            };
          })
          .filter(Boolean)
          .filter(isSuitableGameQuestion);
        if (!controller.signal.aborted) setPhotoCatalog(questions);
      })
      .catch(error => {
        if (error.name !== 'AbortError') console.error('No se pudieron cargar las fotos de prueba:', error);
      });
    return () => controller.abort();
  }, []);

  const availableMobileBasemaps = BASEMAPS.filter(item => item.id !== 'urbano3d');
  const photoCountsByTheme = photoCatalog.reduce((counts, photo) => {
    const themeId = photo.properties.tema_turistico_id;
    if (themeId) counts[themeId] = (counts[themeId] || 0) + 1;
    return counts;
  }, {});
  const themePreviewUrls = photoCatalog.reduce((previews, photo) => {
    const themeId = photo.properties.tema_turistico_id;
    if (themeId && !previews[themeId] && photo.properties.url_imagen?.startsWith('https://')) {
      previews[themeId] = getOptimizedPhotoUrl(photo.properties.url_imagen, 240);
    }
    return previews;
  }, {});

  const handleThemeChange = themeId => {
    setSelectedThemeId(themeId);
    setShowPhotoHints(true);
  };
  const currentMobileBasemap = basemap === 'urbano3d'
    ? basemapBeforeMobile3D || 'callejero'
    : basemap;
  const currentMobileBasemapIndex = availableMobileBasemaps.findIndex(
    item => item.id === currentMobileBasemap
  );
  const nextMobileBasemap = availableMobileBasemaps[
    (currentMobileBasemapIndex + 1 + availableMobileBasemaps.length) % availableMobileBasemaps.length
  ];

  const handlePhotoSelect = photo => {
    setSelectedPhoto(photo);
    if (!photo) return;
    setRightPanelOpen(true);
    if (window.matchMedia('(max-width: 900px)').matches) {
      setMobilePanel('results');
    }
  };

  const handleRevealNextHint = questionId => {
    if (!questionId) return;
    setHintsByQuestion(currentHints => ({
      ...currentHints,
      [questionId]: Math.min(
        MAX_HINTS_PER_QUESTION,
        (currentHints[questionId] || 0) + 1
      )
    }));
  };

  const handleLocatePhoto = coordinates => {
    if (!Array.isArray(coordinates) || !coordinates.every(Number.isFinite)) return;
    setPhotoLocationTarget({ coordinates, requestId: Date.now() });
    setMobilePanel(null);
  };

  const handleExpertPhotoPreview = question => {
    if (!question?.properties) return;
    setExpertPhotoPreview(question);
    setRightPanelOpen(true);
    if (window.matchMedia('(max-width: 900px)').matches) setMobilePanel('results');
  };

  const handleTogglePhotoHints = () => {
    setShowPhotoHints(value => !value);
    if (window.matchMedia('(max-width: 900px)').matches) {
      setMobilePanel(null);
    }
  };

  const activeGameMode = !showModeSelection && ['viajero', 'explorador', 'experto'].includes(selectedMode)
    ? selectedMode
    : null;
  const currentGameResult = gameResults.find(result => result.questionNumber === currentQuestionIndex + 1);

  useEffect(() => {
    if (gameStatus !== 'playing' || gameAnswerConfirmed || !activeGameMode) return undefined;
    questionStartedAtRef.current = Date.now();
    setQuestionElapsedSeconds(0);
    const timerId = window.setInterval(() => {
      setQuestionElapsedSeconds((Date.now() - questionStartedAtRef.current) / 1000);
    }, 1000);
    return () => window.clearInterval(timerId);
  }, [activeGameMode, currentQuestionIndex, gameAnswerConfirmed, gameStatus]);

  const startNewGame = (previousQuestions, mode = selectedMode, variant = expertVariant) => {
    gameSessionIdRef.current += 1;
    finishedGameSessionIdRef.current = null;
    setPendingGameRecord(null);
    setSavedGameRecord(null);
    setGameHistorySaveFailed(false);
    const collectionMode = mode === 'experto' && variant === 'coleccion';
    const previousGameQuestions = previousQuestions.length
      ? previousQuestions
      : previousGameQuestionsRef.current;
    const questionCount = collectionMode ? QUESTIONS_PER_GAME.experto : 1;
    let questions = selectQuestions(photoCatalog, previousGameQuestions, questionCount);
    if (!questions.length) {
      previousGameQuestionsRef.current = [];
      questions = selectQuestions(photoCatalog, [], questionCount);
    } else {
      previousGameQuestionsRef.current = previousGameQuestions;
    }
    questionStartedAtRef.current = Date.now();
    setGameQuestions(questions);
    setCurrentQuestionIndex(0);
    setGameResults([]);
    setHintsByQuestion({});
    setGameSelection(null);
    setExpertCollectionPlacements({});
    setExpertCollectionPlacementTimes({});
    setExpertCollectionResults([]);
    setCorrectGameCoordinates(null);
    setGameAnswerConfirmed(false);
    setQuestionElapsedSeconds(0);
    setGameStatus(questions.length > 0 ? 'playing' : 'unavailable');
  };

  const hasCurrentGameProgress = () => (
    gameResults.length > 0
    || Boolean(gameSelection)
    || Object.keys(expertCollectionPlacements).length > 0
    || Object.values(hintsByQuestion).some(hintsUsed => hintsUsed > 0)
  );

  const applyExpertVariantChange = variant => {
    setExpertVariant(variant);
    startNewGame(gameQuestions, 'experto', variant);
  };

  const handleExpertVariantChange = variant => {
    if (variant === expertVariant) return;
    if (hasCurrentGameProgress()) {
      setPendingConfirmation({ kind: 'changeVariant', action: 'changeVariant', variant });
      return;
    }
    applyExpertVariantChange(variant);
  };

  const handleExpertCollectionPointSelect = (questionId, coordinates) => {
    setExpertCollectionPlacements(placements => ({ ...placements, [questionId]: coordinates }));
    const elapsed = questionStartedAtRef.current
      ? (Date.now() - questionStartedAtRef.current) / 1000
      : questionElapsedSeconds;
    setExpertCollectionPlacementTimes(times => ({ ...times, [questionId]: elapsed }));
  };

  const handleGamePointSelect = coordinates => {
    setGameSelection(coordinates);
    setGameAnswerConfirmed(false);
    setCorrectGameCoordinates(null);
    if (window.matchMedia('(max-width: 900px)').matches) {
      setRightPanelOpen(true);
      setMobilePanel('results');
      setMobileGameDialogOpen(true);
    }
  };

  const handleFinishGame = (resultsToSave = gameResults) => {
    if (gameStatus === 'finished') return;
    previousGameQuestionsRef.current = gameQuestions;
    if (resultsToSave.length > 0 && finishedGameSessionIdRef.current !== gameSessionIdRef.current) {
      finishedGameSessionIdRef.current = gameSessionIdRef.current;
      const completedAt = new Date().toISOString();
      const defaultPlayerName = suggestPlayerName(selectedMode, recentGamesByMode);
      const game = {
        id: `${completedAt}-${gameSessionIdRef.current}`,
        completedAt,
        mode: selectedMode,
        variant: selectedMode === 'experto' ? expertVariant : null,
        defaultPlayerName,
        totalPoints: resultsToSave.reduce((total, result) => total + (result.points || 0), 0),
        totalHintsUsed: resultsToSave.reduce((total, result) => total + (result.hintsUsed || 0), 0),
        totalHintPenaltyPoints: resultsToSave.reduce((total, result) => total + (result.hintPenaltyPoints || 0), 0),
        totalStreakPoints: resultsToSave.reduce((total, result) => total + (result.streakPoints || 0), 0),
        bestStreak: resultsToSave.reduce((best, result) => Math.max(best, result.streakCount || 0), 0),
        totalQuestions: resultsToSave.length,
        correctAnswers: resultsToSave.filter(result => result.isCorrect).length,
        totalElapsedSeconds: resultsToSave.reduce((total, result) => total + (result.elapsedSeconds || 0), 0),
        results: resultsToSave
      };
      setPendingGameRecord(game);
      setPlayerNameInput(defaultPlayerName);
      setGameHistorySaveFailed(false);
    }
    setGameStatus('finished');
    if (window.matchMedia('(max-width: 900px)').matches) {
      setRightPanelOpen(true);
      setMobilePanel('results');
      setMobileGameDialogOpen(true);
    }
  };

  const handleConfirmGameAnswer = coordinates => {
    const currentQuestion = gameQuestions[currentQuestionIndex];
    if (!currentQuestion || !gameSelection || !coordinates) return;
    const distanceMeters = calculateDistanceMeters(gameSelection, coordinates);
    const elapsedSeconds = questionStartedAtRef.current
      ? (Date.now() - questionStartedAtRef.current) / 1000
      : questionElapsedSeconds;
    const hintsUsed = hintsByQuestion[currentQuestion.id] || 0;
    const previousStreak = gameResults
      .filter(result => result.questionNumber < currentQuestionIndex + 1)
      .sort((first, second) => first.questionNumber - second.questionNumber)
      .at(-1)?.streakCount || 0;
    const score = calculateQuestionScore(
      selectedMode,
      distanceMeters,
      elapsedSeconds,
      hintsUsed,
      previousStreak
    );
    const result = {
      questionId: currentQuestion.id,
      variant: selectedMode === 'experto' ? expertVariant : null,
      questionNumber: currentQuestionIndex + 1,
      questionName: currentQuestion.properties.nombre_lugar,
      photoUrl: currentQuestion.properties.url_imagen,
      municipality: currentQuestion.properties.municipio,
      selectedCoordinates: gameSelection,
      correctCoordinates: coordinates,
      distanceMeters,
      elapsedSeconds,
      hintsUsed,
      ...score
    };
    const updatedResults = [
      ...gameResults.filter(previousResult => previousResult.questionNumber !== currentQuestionIndex + 1),
      result
    ];
    setCorrectGameCoordinates(coordinates);
    setGameResults(updatedResults);
    setGameAnswerConfirmed(true);
    if (window.matchMedia('(max-width: 900px)').matches) {
      setRightPanelOpen(true);
      setMobilePanel('results');
      setMobileGameDialogOpen(true);
    }
    if (currentQuestionIndex + 1 >= QUESTIONS_PER_GAME[selectedMode]) handleFinishGame(updatedResults);
  };

  const handleContinueQuestion = () => {
    if (selectedMode === 'experto' && expertVariant === 'coleccion') return;
    const nextQuestion = selectQuestions(photoCatalog, [
      ...previousGameQuestionsRef.current,
      ...gameQuestions
    ])[0];
    if (!nextQuestion) {
      handleFinishGame();
      return;
    }
    setGameQuestions(questions => [...questions, nextQuestion]);
    setCurrentQuestionIndex(index => index + 1);
    setGameSelection(null);
    setCorrectGameCoordinates(null);
    setGameAnswerConfirmed(false);
    setQuestionElapsedSeconds(0);
    if (window.matchMedia('(max-width: 900px)').matches) {
      setMobileGameDialogOpen(false);
      setMobilePanel(null);
    }
  };

  const handleConfirmExpertCollection = () => {
    if (expertCollectionResults.length > 0 || !gameQuestions.length) return;
    let previousStreak = 0;
    const results = gameQuestions.map((question, index) => {
      const selectedCoordinates = expertCollectionPlacements[question.id];
      if (!selectedCoordinates) return null;
      const distanceMeters = calculateDistanceMeters(selectedCoordinates, question.correctCoordinates);
      const elapsedSeconds = expertCollectionPlacementTimes[question.id] ?? questionElapsedSeconds;
      const hintsUsed = hintsByQuestion[question.id] || 0;
      const score = calculateQuestionScore(
        'experto',
        distanceMeters,
        elapsedSeconds,
        hintsUsed,
        previousStreak
      );
      previousStreak = score.streakCount;
      return {
        questionId: question.id,
        questionNumber: index + 1,
        questionName: question.properties.nombre_lugar,
        photoUrl: question.properties.url_imagen,
        municipality: question.properties.municipio,
        selectedCoordinates,
        correctCoordinates: question.correctCoordinates,
        distanceMeters,
        elapsedSeconds,
        hintsUsed,
        variant: 'coleccion',
        ...score
      };
    }).filter(Boolean);
    if (results.length !== gameQuestions.length) return;
    setExpertCollectionResults(results);
    setGameResults(results);
    setGameAnswerConfirmed(true);
    handleFinishGame(results);
  };

  const handleSaveGameResult = () => {
    if (!pendingGameRecord) return;
    const { defaultPlayerName, ...gameRecord } = pendingGameRecord;
    const game = {
      ...gameRecord,
      playerName: playerNameInput.trim() || defaultPlayerName
    };
    const updatedGameHistory = saveRecentGame(game);
    if (!updatedGameHistory) {
      setGameHistorySaveFailed(true);
      return;
    }
    setRecentGamesByMode(updatedGameHistory);
    setSavedGameRecord(updatedGameHistory[game.mode].find(savedGame => savedGame.id === game.id));
    setPendingGameRecord(null);
    setGameHistorySaveFailed(false);
  };

  const handleRestartGame = () => {
    if (pendingGameRecord) {
      setPendingConfirmation({ kind: 'discardResult', action: 'restartGame' });
      return;
    }
    if (hasCurrentGameProgress()) {
      setPendingConfirmation({ kind: 'restartGame', action: 'restartGame' });
      return;
    }
    startNewGame(gameQuestions);
  };

  const exitGame = () => {
    previousGameQuestionsRef.current = gameQuestions;
    setSelectedMode(null);
    setGameQuestions([]);
    setGameResults([]);
    setHintsByQuestion({});
    setSavedGameRecord(null);
    setPendingGameRecord(null);
    setGameHistorySaveFailed(false);
    setCurrentQuestionIndex(0);
    setGameSelection(null);
    setExpertCollectionPlacements({});
    setExpertCollectionPlacementTimes({});
    setExpertCollectionResults([]);
    setCorrectGameCoordinates(null);
    setGameAnswerConfirmed(false);
    setGameStatus('idle');
    setMobilePanel(null);
    setMobileGameDialogOpen(false);
  };

  const handleExitGame = () => {
    if (pendingGameRecord) {
      setPendingConfirmation({ kind: 'discardResult', action: 'exitGame' });
      return;
    }
    exitGame();
  };

  const goHome = () => {
    setSelectedPhoto(null);
    setExpertPhotoPreview(null);
    setShowModeSelection(true);
    setMobilePanel(null);
    setMobileGameDialogOpen(false);
  };

  const handleGoHome = () => {
    if (pendingGameRecord) {
      setPendingConfirmation({ kind: 'discardResult', action: 'goHome' });
      return;
    }
    if (gameStatus === 'playing' && hasCurrentGameProgress()) {
      setPendingConfirmation({ kind: 'returnHome', action: 'goHome' });
      return;
    }
    goHome();
  };

  const handleConfirmPendingAction = () => {
    if (!pendingConfirmation) return;
    const { action, variant } = pendingConfirmation;
    setPendingConfirmation(null);
    if (action === 'changeVariant') applyExpertVariantChange(variant);
    else if (action === 'restartGame') startNewGame(gameQuestions);
    else if (action === 'exitGame') exitGame();
    else if (action === 'goHome') {
      if (pendingConfirmation.kind === 'discardResult') {
        setPendingGameRecord(null);
        setGameHistorySaveFailed(false);
      }
      goHome();
    }
  };

  const handleEnterSelectedMode = () => {
    if (['viajero', 'explorador', 'experto'].includes(selectedMode)) startNewGame(gameQuestions, selectedMode, expertVariant);
    setSelectedPhoto(null);
    setShowModeSelection(false);
    setMobileGameDialogOpen(false);
    if (selectedMode !== 'viajero') setShowPhotoHints(false);
    if (['viajero', 'explorador', 'experto'].includes(selectedMode) && window.matchMedia('(max-width: 900px)').matches) {
      setRightPanelOpen(true);
      setMobilePanel('results');
    }
  };

  const confirmationDetails = pendingConfirmation ? (() => {
    const results = pendingGameRecord?.results || gameResults;
    const details = [];
    const quantityLabel = (key, count) => (
      translate(language, `confirmation.details.${key}.${count === 1 ? 'one' : 'other'}`)
    );
    if (results.length > 0) {
      details.push(`${results.length.toLocaleString(language)} ${quantityLabel('answers', results.length)}`);
      const points = results.reduce((total, result) => total + (result.points || 0), 0);
      details.push(`${points.toLocaleString(language)} ${quantityLabel('points', points)}`);
      const recordedQuestionIds = new Set(results.map(result => String(result.questionId)));
      const hints = Object.entries(hintsByQuestion).reduce((total, [questionId, used]) => (
        total + (recordedQuestionIds.has(String(questionId)) ? 0 : used)
      ), results.reduce((total, result) => total + (result.hintsUsed || 0), 0));
      if (hints > 0) details.push(`${hints.toLocaleString(language)} ${quantityLabel('hints', hints)}`);
    } else {
      const hints = Object.values(hintsByQuestion).reduce((total, used) => total + used, 0);
      if (hints > 0) details.push(`${hints.toLocaleString(language)} ${quantityLabel('hints', hints)}`);
    }
    const collectionPlacements = Object.keys(expertCollectionPlacements).length;
    if (collectionPlacements > 0 && !gameAnswerConfirmed) {
      details.push(`${collectionPlacements.toLocaleString(language)} ${quantityLabel('collectionPlacements', collectionPlacements)}`);
    }
    if (gameSelection && !gameAnswerConfirmed) {
      details.push(translate(language, 'confirmation.details.unconfirmedLocation'));
    }
    return details;
  })() : [];

  return (
    <div
      className={`geoportal-layout${mobileGameDialogOpen ? ' mobile-game-dialog-active' : ''}`}
      style={{
        display: 'flex',
        width: '100%',
        height: '100%',
        minWidth: 0,
        minHeight: 0,
        boxSizing: 'border-box',
        overflow: 'hidden'
      }}
    >
      <Sidebar
        mobilePanelOpen={mobilePanel === 'sidebar'}
        departamento={departamento}
        setDepartamento={setDepartamento}
        setNombreDepartamento={setNombreDepartamento}
        municipio={municipio}
        setMunicipio={setMunicipio}
        setNombreMunicipio={setNombreMunicipio}
        claseCensal={claseCensal}
        setClaseCensal={setClaseCensal}
        centroPoblado={centroPoblado}
        setCentroPoblado={setCentroPoblado}
        basemap={basemap}
        setBasemap={setBasemap}
        setShowHelp={setShowHelp}
        tourismThemes={TOURISM_THEMES}
        language={language}
        selectedThemeId={selectedThemeId}
        photoCountsByTheme={photoCountsByTheme}
        themePreviewUrls={themePreviewUrls}
        onThemeChange={handleThemeChange}
        activePanel={sidebarPanel}
        setActivePanel={setSidebarPanel}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
      />

      <div
        className="geoportal-map"
        style={{ flex: 1, position: 'relative', minWidth: 0, minHeight: 0 }}
      >
        <MapView
          departamento={departamento}
          municipio={municipio}
          claseCensal={claseCensal}
          centroPoblado={centroPoblado}
          nivelGeografico={nivelGeografico}
          basemap={basemap}
          showBuildings={showBuildings}
          showPhotoHints={showPhotoHints}
          activeThemeId={selectedThemeId}
          gameSelectionEnabled={Boolean(activeGameMode) && activeGameMode !== 'experto' && gameStatus === 'playing' && !gameAnswerConfirmed}
          gameSelection={gameSelection}
          expertDragEnabled={activeGameMode === 'experto' && gameStatus === 'playing' && !gameAnswerConfirmed && expertVariant !== 'coleccion'}
          expertChallenge={activeGameMode === 'experto' && expertVariant !== 'coleccion' ? gameQuestions[currentQuestionIndex] || null : null}
          expertCollectionPhotos={activeGameMode === 'experto' && expertVariant === 'coleccion' && !gameAnswerConfirmed ? gameQuestions : []}
          expertCollectionResults={activeGameMode === 'experto' && expertVariant === 'coleccion' && gameAnswerConfirmed ? expertCollectionResults : []}
          onExpertPhotoPreview={handleExpertPhotoPreview}
          correctGameCoordinates={gameAnswerConfirmed ? correctGameCoordinates : null}
          gameAnswerOutcome={gameAnswerConfirmed ? currentGameResult?.accuracyOutcome : null}
          onExpertCollectionPointSelect={handleExpertCollectionPointSelect}
          onGamePointSelect={handleGamePointSelect}
          onPhotoSelect={handlePhotoSelect}
          photoLocationTarget={photoLocationTarget}
        />
      </div>

      <header className="mobile-map-header">
        <div className="mobile-map-topbar">
          <div className="mobile-map-brand">
            <span className="mobile-map-brand-mark" aria-hidden="true">G</span>
            <div className="mobile-map-brand-copy">
              <span>{translate(language, 'home.tagline')}</span>
              <h1>GeoTurismo</h1>
            </div>
          </div>
          <div className="mobile-map-header-actions">
            <button
              type="button"
              className="mobile-map-header-button"
              aria-pressed={showHelp}
              aria-label={translate(language, 'mobileNav.help')}
              onClick={() => { setMobilePanel(null); setShowHelp(true); }}
            >
              <FaQuestionCircle aria-hidden="true" />
              <span>{translate(language, 'mobileNav.help')}</span>
            </button>
            <label className="mobile-map-header-button mobile-language-button">
              <FaGlobeAmericas aria-hidden="true" />
              <span>{translate(language, 'language')}</span>
              <select
                aria-label={translate(language, 'language')}
                value={language}
                onChange={event => setLanguage(event.target.value)}
              >
                {SUPPORTED_LANGUAGES.map(({ code, name }) => (
                  <option key={code} value={code}>{name}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
        <nav className="mobile-map-tools" aria-label="Accesos rápidos del mapa">
          <button
            type="button"
            className="mobile-map-tool"
            aria-label={`Cambiar mapa base. Actual: ${availableMobileBasemaps.find(item => item.id === currentMobileBasemap)?.nombre || currentMobileBasemap}. Siguiente: ${nextMobileBasemap.nombre}`}
            title={`Mapa base: ${nextMobileBasemap.nombre}`}
            onClick={() => {
              setBasemapBeforeMobile3D(null);
              setBasemap(nextMobileBasemap.id);
            }}
          >
            <FaMap aria-hidden="true" />
            <span>Mapa base</span>
          </button>
          <button
            type="button"
            className="mobile-map-tool"
            aria-label={basemap === 'urbano3d' ? 'Desactivar mapa 3D' : 'Activar mapa 3D'}
            aria-pressed={basemap === 'urbano3d'}
            title="Vista 3D"
            onClick={() => {
              if (basemap === 'urbano3d') {
                setBasemap(basemapBeforeMobile3D || 'callejero');
                setBasemapBeforeMobile3D(null);
              } else {
                setBasemapBeforeMobile3D(basemap);
                setBasemap('urbano3d');
              }
            }}
          >
            <FaCube aria-hidden="true" />
            <span>Mapa 3D</span>
          </button>
          <button
            type="button"
            className="mobile-map-tool"
            aria-label={showBuildings ? 'Ocultar edificios 3D' : 'Mostrar edificios 3D'}
            aria-pressed={showBuildings}
            title="Edificios 3D"
            onClick={() => setShowBuildings(value => !value)}
          >
            <FaBuilding aria-hidden="true" />
            <span>Edificios</span>
          </button>
        </nav>
      </header>

      {(mobilePanel || mobileGameDialogOpen) && (
        <button
          className="mobile-panel-backdrop"
          type="button"
          aria-label={mobileGameDialogOpen ? 'Cerrar controles y volver al mapa' : 'Cerrar panel y volver al mapa'}
          onClick={() => {
            setMobileGameDialogOpen(false);
            setMobilePanel(null);
          }}
        />
      )}

      <RightPanel
        mobilePanelOpen={mobilePanel === 'results' || mobileGameDialogOpen}
        mobileGameDialogOpen={mobileGameDialogOpen}
        onCloseMobileGameDialog={() => {
          setMobileGameDialogOpen(false);
          setMobilePanel(null);
        }}
        departamento={departamento}
        municipio={municipio}
        nombreDepartamento={nombreDepartamento}
        nombreMunicipio={nombreMunicipio}
        rightPanelOpen={rightPanelOpen}
        setRightPanelOpen={setRightPanelOpen}
        showBuildings={showBuildings}
        setShowBuildings={setShowBuildings}
        nivelGeografico={nivelGeografico}
        selectedPhoto={selectedPhoto}
        expertPhotoPreview={expertPhotoPreview}
        onCloseExpertPhotoPreview={() => setExpertPhotoPreview(null)}
        onClearSelectedPhoto={() => setSelectedPhoto(null)}
        onLocatePhoto={handleLocatePhoto}
        showPhotoHints={showPhotoHints}
        onTogglePhotoHints={handleTogglePhotoHints}
        gameMode={activeGameMode}
        expertVariant={expertVariant}
        onExpertVariantChange={handleExpertVariantChange}
        expertCollectionQuestions={selectedMode === 'experto' && expertVariant === 'coleccion' ? gameQuestions : []}
        expertCollectionPlacements={expertCollectionPlacements}
        onConfirmExpertCollection={handleConfirmExpertCollection}
        gameQuestionCount={gameQuestions.length}
        gameStatus={gameStatus}
        challengeQuestion={gameQuestions[currentQuestionIndex] || null}
        questionNumber={currentQuestionIndex + 1}
        questionsPerGame={QUESTIONS_PER_GAME[activeGameMode] || 1}
        gameResults={gameResults}
        savedGameRecord={savedGameRecord}
        hintsByQuestion={hintsByQuestion}
        onRevealNextHint={handleRevealNextHint}
        recentGamesByMode={recentGamesByMode}
        pendingGameRecord={pendingGameRecord}
        playerNameInput={playerNameInput}
        onPlayerNameChange={setPlayerNameInput}
        onSaveGameResult={handleSaveGameResult}
        gameHistorySaveFailed={gameHistorySaveFailed}
        questionElapsedSeconds={questionElapsedSeconds}
        gameSelection={gameSelection}
        gameAnswerConfirmed={gameAnswerConfirmed}
        onConfirmGameAnswer={handleConfirmGameAnswer}
        onContinueQuestion={handleContinueQuestion}
        onFinishGame={handleFinishGame}
        onExitGame={handleExitGame}
        onGoHome={handleGoHome}
        onRestartGame={handleRestartGame}
        onClearGameSelection={() => {
          setGameSelection(null);
          setGameAnswerConfirmed(false);
          setCorrectGameCoordinates(null);
          setMobileGameDialogOpen(false);
          setMobilePanel(null);
        }}
        onCloseGamePanel={() => {
          setMobileGameDialogOpen(false);
          setMobilePanel(null);
        }}
      />

      <nav className="mobile-map-nav" aria-label={translate(language, 'mobileNav.ariaLabel')}>
        {[
          ['ubicacion', FaMapMarkerAlt, 'location'],
          ['tema', FaLayerGroup, 'themes'],
          ['herramientas', FaTools, 'tools']
        ].map(([panel, Icon, labelKey]) => (
          <button
            key={panel}
            type="button"
            aria-pressed={mobilePanel === 'sidebar' && sidebarPanel === panel}
            aria-label={translate(language, `mobileNav.${labelKey}`)}
            onClick={() => {
              const isOpen = mobilePanel === 'sidebar' && sidebarPanel === panel;
              setSidebarPanel(panel);
              setSidebarOpen(true);
              setMobilePanel(isOpen ? null : 'sidebar');
            }}
          >
            <Icon aria-hidden="true" />
            <span>{translate(language, `mobileNav.${labelKey}`)}</span>
          </button>
        ))}
        <button
          type="button"
          aria-pressed={activeGameMode ? mobileGameDialogOpen : mobilePanel === 'results'}
          aria-label={activeGameMode ? 'Ver partida y resultados' : translate(language, 'mobileNav.clues')}
          onClick={() => {
            setRightPanelOpen(true);
            if (activeGameMode) {
              setMobilePanel('results');
              setMobileGameDialogOpen(true);
            } else {
              setMobilePanel(current => current === 'results' ? null : 'results');
            }
          }}
        >
          {activeGameMode ? <FaTrophy aria-hidden="true" /> : <FaLightbulb aria-hidden="true" />}
          <span>{activeGameMode ? 'Partida' : translate(language, 'mobileNav.clues')}</span>
        </button>
      </nav>

      <HelpModal show={showHelp} onClose={() => setShowHelp(false)} language={language} />

      {pendingConfirmation && (
        <ConfirmationModal
          title={translate(language, `confirmation.${pendingConfirmation.kind}.title`)}
          message={translate(language, `confirmation.${pendingConfirmation.kind}.message`)}
          details={confirmationDetails}
          cancelLabel={translate(language, 'confirmation.cancel')}
          confirmLabel={translate(language, 'confirmation.continue')}
          onCancel={() => setPendingConfirmation(null)}
          onConfirm={handleConfirmPendingAction}
        />
      )}

      {showModeSelection && (
        <ModeSelection
          language={language}
          onLanguageChange={setLanguage}
          onHelp={() => setShowHelp(true)}
          selectedMode={selectedMode}
          onModeChange={setSelectedMode}
          canContinue={photoCatalog.length > 0}
          onContinue={handleEnterSelectedMode}
        />
      )}
    </div>
  );
}

export default App;
