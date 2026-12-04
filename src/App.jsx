import { useEffect, useRef, useState } from 'react';
import { FaBuilding, FaCube, FaLightbulb, FaMap, FaQuestionCircle, FaMapMarkerAlt, FaLayerGroup, FaTools } from 'react-icons/fa';
import photoLocationsUrl from '../fotos/fotografias_quindio_geoturismo.geojson?url';
import Sidebar from './components/Sidebar';
import MapView from './components/MapView';
import HelpModal from './components/HelpModal';
import RightPanel from './components/RightPanel';
import ModeSelection from './components/ModeSelection';
import { GEOGRAPHIC_LEVELS } from './config/GeographicLevels';
import { BASEMAPS } from './config/basemaps';
import { calculateQuestionScore, QUESTIONS_PER_ROUND } from './config/scoring';
import { calculateDistanceMeters } from './utils/geography';
import { getInitialLanguage, saveLanguage, translate } from './i18n';
import tourismThemeCatalog from '../json/temas_turisticos.json';

const EXPERT_COLLECTION_SIZE = 3;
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
  const [sidebarPanel, setSidebarPanel] = useState('ubicacion');
  const [showHelp, setShowHelp] = useState(false);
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
  const [gameStatus, setGameStatus] = useState('idle');
  const [questionElapsedSeconds, setQuestionElapsedSeconds] = useState(0);
  const questionStartedAtRef = useRef(null);
  const [showPhotoHints, setShowPhotoHints] = useState(false);
  const [selectedThemeId, setSelectedThemeId] = useState(DEFAULT_THEME_ID);
  const [basemap, setBasemap] = useState('callejero');
  const [basemapBeforeMobile3D, setBasemapBeforeMobile3D] = useState(null);
  const [showBuildings, setShowBuildings] = useState(true);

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
          .filter(Boolean);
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
      previews[themeId] = photo.properties.url_imagen;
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

  const createQuestionSet = (previousQuestions, count = 1) => {
    if (!photoCatalog.length) return [];
    const previousIds = new Set(previousQuestions.map(question => question.id));
    let source = photoCatalog.filter(question => !previousIds.has(question.id));
    if (!source.length) {
      const previousId = previousQuestions.at(-1)?.id;
      source = photoCatalog.filter(question => question.id !== previousId);
    }
    if (!source.length) source = photoCatalog;
    const shuffled = [...source];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
    }
    return shuffled.slice(0, count);
  };

  const startNewGame = (previousQuestions, mode = selectedMode, variant = expertVariant) => {
    const collectionMode = mode === 'experto' && variant === 'coleccion';
    const questions = createQuestionSet(previousQuestions, collectionMode ? EXPERT_COLLECTION_SIZE : 1);
    questionStartedAtRef.current = Date.now();
    setGameQuestions(questions);
    setCurrentQuestionIndex(0);
    setGameResults([]);
    setGameSelection(null);
    setExpertCollectionPlacements({});
    setExpertCollectionPlacementTimes({});
    setExpertCollectionResults([]);
    setCorrectGameCoordinates(null);
    setGameAnswerConfirmed(false);
    setQuestionElapsedSeconds(0);
    setGameStatus(questions.length > 0 ? 'playing' : 'unavailable');
  };

  const handleExpertVariantChange = variant => {
    if (variant === expertVariant) return;
    if ((gameResults.length || Object.keys(expertCollectionPlacements).length)
      && !window.confirm('Cambiar de variante iniciara un reto nuevo y descartara el avance actual. ¿Continuar?')) return;
    setExpertVariant(variant);
    startNewGame(gameQuestions, 'experto', variant);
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
  };

  const handleConfirmGameAnswer = coordinates => {
    const currentQuestion = gameQuestions[currentQuestionIndex];
    if (!currentQuestion || !gameSelection || !coordinates) return;
    const distanceMeters = calculateDistanceMeters(gameSelection, coordinates);
    const elapsedSeconds = questionStartedAtRef.current
      ? (Date.now() - questionStartedAtRef.current) / 1000
      : questionElapsedSeconds;
    const score = calculateQuestionScore(selectedMode, distanceMeters, elapsedSeconds);
    setCorrectGameCoordinates(coordinates);
    setGameResults(results => [
      ...results.filter(result => result.questionNumber !== currentQuestionIndex + 1),
      {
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
        ...score
      }
    ]);
    setGameAnswerConfirmed(true);
  };

  const handleContinueQuestion = () => {
    if (selectedMode === 'experto' && expertVariant === 'coleccion') return;
    const nextQuestion = createQuestionSet(gameQuestions)[0];
    if (!nextQuestion) return;
    setGameQuestions(questions => [...questions, nextQuestion]);
    setCurrentQuestionIndex(index => index + 1);
    setGameSelection(null);
    setCorrectGameCoordinates(null);
    setGameAnswerConfirmed(false);
    setQuestionElapsedSeconds(0);
  };

  const handleConfirmExpertCollection = () => {
    if (expertCollectionResults.length > 0 || !gameQuestions.length) return;
    const results = gameQuestions.map((question, index) => {
      const selectedCoordinates = expertCollectionPlacements[question.id];
      if (!selectedCoordinates) return null;
      const distanceMeters = calculateDistanceMeters(selectedCoordinates, question.correctCoordinates);
      const elapsedSeconds = expertCollectionPlacementTimes[question.id] ?? questionElapsedSeconds;
      const score = calculateQuestionScore('experto', distanceMeters, elapsedSeconds);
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
        variant: 'coleccion',
        ...score
      };
    }).filter(Boolean);
    if (results.length !== gameQuestions.length) return;
    setExpertCollectionResults(results);
    setGameResults(results);
    setGameAnswerConfirmed(true);
  };

  const handleFinishGame = () => setGameStatus('finished');

  const handleExitGame = () => {
    setSelectedMode(null);
    setGameQuestions([]);
    setGameResults([]);
    setCurrentQuestionIndex(0);
    setGameSelection(null);
    setExpertCollectionPlacements({});
    setExpertCollectionPlacementTimes({});
    setExpertCollectionResults([]);
    setCorrectGameCoordinates(null);
    setGameAnswerConfirmed(false);
    setGameStatus('idle');
    setMobilePanel(null);
  };

  const handleGoHome = () => {
    const hasProgress = gameResults.length > 0
      || gameSelection
      || Object.keys(expertCollectionPlacements).length > 0;
    if (gameStatus === 'playing' && hasProgress
      && !window.confirm('Si vuelves al Inicio, perderas el progreso y los cambios guardados de la partida actual. ¿Deseas continuar?')) return;
    setSelectedPhoto(null);
    setExpertPhotoPreview(null);
    setShowModeSelection(true);
    setMobilePanel(null);
  };

  const handleEnterSelectedMode = () => {
    if (['viajero', 'explorador', 'experto'].includes(selectedMode)) startNewGame(gameQuestions, selectedMode, expertVariant);
    setSelectedPhoto(null);
    setShowModeSelection(false);
    if (selectedMode !== 'viajero') setShowPhotoHints(false);
    if (['viajero', 'explorador', 'experto'].includes(selectedMode) && window.matchMedia('(max-width: 900px)').matches) {
      setRightPanelOpen(true);
      setMobilePanel('results');
    }
  };

  return (
    <div
      className="geoportal-layout"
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
        <h1>GeoTurismo</h1>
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

      {mobilePanel && (
        <button
          className="mobile-panel-backdrop"
          type="button"
          aria-label="Cerrar panel y volver al mapa"
          onClick={() => setMobilePanel(null)}
        />
      )}

      <RightPanel
        mobilePanelOpen={mobilePanel === 'results'}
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
        roundNumber={Math.floor(currentQuestionIndex / QUESTIONS_PER_ROUND) + 1}
        roundQuestionNumber={(currentQuestionIndex % QUESTIONS_PER_ROUND) + 1}
        gameResults={gameResults}
        questionElapsedSeconds={questionElapsedSeconds}
        gameSelection={gameSelection}
        gameAnswerConfirmed={gameAnswerConfirmed}
        onConfirmGameAnswer={handleConfirmGameAnswer}
        onContinueQuestion={handleContinueQuestion}
        onFinishGame={handleFinishGame}
        onExitGame={handleExitGame}
        onGoHome={handleGoHome}
        onRestartGame={() => startNewGame(gameQuestions)}
        onClearGameSelection={() => {
          setGameSelection(null);
          setGameAnswerConfirmed(false);
          setCorrectGameCoordinates(null);
        }}
        onCloseGamePanel={() => setMobilePanel(null)}
      />

      <nav className="mobile-map-nav" aria-label={translate(language, 'mobileNav.ariaLabel')}>
        <button
          type="button"
          aria-pressed={showHelp}
          aria-label={translate(language, 'mobileNav.help')}
          onClick={() => { setMobilePanel(null); setShowHelp(true); }}
        >
          <FaQuestionCircle aria-hidden="true" />
          <span>{translate(language, 'mobileNav.help')}</span>
        </button>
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
          aria-pressed={mobilePanel === 'results'}
          aria-label={translate(language, 'mobileNav.clues')}
          onClick={() => {
            setRightPanelOpen(true);
            setMobilePanel(current => current === 'results' ? null : 'results');
          }}
        >
          <FaLightbulb aria-hidden="true" />
          <span>{translate(language, 'mobileNav.clues')}</span>
        </button>
      </nav>

      <HelpModal show={showHelp} onClose={() => setShowHelp(false)} language={language} />

      {showModeSelection && (
        <ModeSelection
          language={language}
          onLanguageChange={setLanguage}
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
