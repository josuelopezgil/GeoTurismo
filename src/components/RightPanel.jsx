import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  FaChevronRight,
  FaChevronLeft,
  FaTimes,
  FaMapMarkerAlt,
  FaExternalLinkAlt,
  FaLightbulb,
  FaBuilding,
  FaHome,
  FaSearchPlus,
  FaSearchMinus
} from 'react-icons/fa';

import './RightPanel.css';
import { calculateDistanceMeters, formatDistance, formatElapsedTime } from '../utils/geography';
import { getOptimizedPhotoUrl } from '../utils/photoUrls';
import { getHintPenaltyPoints, SCORING_WEIGHTS } from '../config/scoring';
import { getProgressiveHints } from '../utils/gameHints';

const RECENT_GAME_MODES = [
  { mode: 'viajero', label: 'Turista' },
  { mode: 'explorador', label: 'Explorador' },
  { mode: 'experto', label: 'Experto' }
];

const LOCATION_OUTCOME_FEEDBACK = {
  precise: { emoji: '🎉', label: '¡Éxito! Ubicación precisa, menos de 300 m.' },
  close: { emoji: '🙂', label: '¡Cerca! Estuviste a menos de 1.000 m.' },
  incorrect: { emoji: '❌', label: 'Más de 1.000 m. ¡Sigue explorando!' }
};

function getSafeHttpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function ProgressiveHintControl({
  question,
  hintCount = 0,
  gameMode,
  onReveal,
  compact = false
}) {
  const hints = getProgressiveHints(question);
  const revealedCount = Math.min(hintCount, hints.length);
  const currentPenalty = getHintPenaltyPoints(gameMode, revealedCount) || 0;
  const nextPenalty = revealedCount < hints.length
    ? getHintPenaltyPoints(gameMode, revealedCount + 1) - currentPenalty
    : 0;

  return (
    <section className={`game-progressive-hints${compact ? ' is-compact' : ''}`} aria-label="Pistas progresivas">
      {revealedCount > 0 && (
        <ol aria-live="polite">
          {hints.slice(0, revealedCount).map(hint => (
            <li key={hint.label}><strong>{hint.label}:</strong> {hint.text}</li>
          ))}
        </ol>
      )}
      {revealedCount === 0 && <small>Las pistas son opcionales y reducen el puntaje de este reto.</small>}
      {revealedCount < hints.length ? (
        <button type="button" onClick={onReveal}>
          Ver pista: {hints[revealedCount].label} (−{nextPenalty} pts)
        </button>
      ) : (
        <small>Usaste {revealedCount} pistas · descuento: −{currentPenalty} pts</small>
      )}
    </section>
  );
}

function RightPanel({

  mobilePanelOpen = false,
  mobileGameDialogOpen = false,
  onCloseMobileGameDialog,

  departamento,
  municipio,
  nombreDepartamento,
  nombreMunicipio,

  rightPanelOpen,
  setRightPanelOpen,
  onGoHome,

  showBuildings,
  setShowBuildings,
  nivelGeografico,
  selectedPhoto,
  expertPhotoPreview = null,
  onCloseExpertPhotoPreview,
  onClearSelectedPhoto,
  showPhotoHints = false,
  onTogglePhotoHints,
  gameMode = false,
  expertVariant = 'nivel1',
  onExpertVariantChange,
  expertCollectionQuestions = [],
  expertCollectionPlacements = {},
  onConfirmExpertCollection,
  onLocatePhoto,
  gameQuestionCount = 1,
  gameStatus = 'idle',
  challengeQuestion = null,
  questionNumber = 1,
  questionsPerGame = 3,
  questionElapsedSeconds = 0,
  gameResults = [],
  hintsByQuestion = {},
  onRevealNextHint,
  savedGameRecord = null,
  recentGamesByMode = {},
  pendingGameRecord = null,
  playerNameInput = '',
  onPlayerNameChange,
  onSaveGameResult,
  gameHistorySaveFailed = false,
  gameSelection = null,
  gameAnswerConfirmed = false,
  onConfirmGameAnswer,
  onContinueQuestion,
  onFinishGame,
  onRestartGame,
  onExitGame,
  onClearGameSelection,
  onCloseGamePanel

}) {
  const [photoViewerOpen, setPhotoViewerOpen] = useState(false);
  const [photoZoom, setPhotoZoom] = useState(1);
  const [photoViewerData, setPhotoViewerData] = useState(null);
  const [dismissedSelectedPhoto, setDismissedSelectedPhoto] = useState(null);
  const [dismissedChallengeQuestion, setDismissedChallengeQuestion] = useState(null);
  const photoViewerStageRef = useRef(null);
  const photoPanStartRef = useRef(null);
  const demoPhoto = challengeQuestion?.properties;
  const travelerMode = gameMode === 'viajero';
  const isExpertCollection = gameMode === 'experto' && expertVariant === 'coleccion';
  const expertVariantLabel = { nivel1: 'Nivel 1 - nombre y foto', nivel2: 'Nivel 2 - solo foto', coleccion: 'Nivel 3 - colección' }[expertVariant] || expertVariant;
  const gameModeLabel = { viajero: 'Turista', explorador: 'Explorador', experto: 'Experto' }[gameMode] || 'partida';
  const achievementsEarned = savedGameRecord?.achievementsEarned || {};
  const newMunicipalities = Array.isArray(achievementsEarned.municipalities) ? achievementsEarned.municipalities : [];
  const achievementsProgress = savedGameRecord?.achievementsProgress || {};
  const scoringWeights = SCORING_WEIGHTS[gameMode] || SCORING_WEIGHTS.explorador;
  const challengeImageUrl = getOptimizedPhotoUrl(demoPhoto?.url_imagen, 640);
  const selectedPhotoProperties = selectedPhoto?.properties;
  const selectedPhotoImageUrl = getOptimizedPhotoUrl(selectedPhotoProperties?.url_imagen, 640);
  const correctCoordinates = challengeQuestion?.correctCoordinates || null;
  const hasValidDemoTarget = correctCoordinates?.every(Number.isFinite) ?? false;
  const answerDistance = gameSelection && hasValidDemoTarget
    ? calculateDistanceMeters(gameSelection, correctCoordinates)
    : null;
  const currentAnswer = gameResults.find(result => result.questionNumber === questionNumber);
  const totalElapsedSeconds = gameResults.reduce((total, result) => total + (result.elapsedSeconds || 0), 0);
  const totalPoints = gameResults.reduce((total, result) => total + (result.points || 0), 0);
  const correctAnswers = gameResults.filter(result => result.isCorrect).length;
  const totalHintsUsed = gameResults.reduce((total, result) => total + (result.hintsUsed || 0), 0);
  const totalHintPenaltyPoints = gameResults.reduce((total, result) => total + (result.hintPenaltyPoints || 0), 0);
  const totalStreakPoints = gameResults.reduce((total, result) => total + (result.streakPoints || 0), 0);
  const bestStreak = gameResults.reduce((best, result) => Math.max(best, result.streakCount || 0), 0);
  const scoredMaxPerQuestion = scoringWeights.precision + scoringWeights.tiempo;
  const collectionComplete = expertCollectionQuestions.length > 0
    && expertCollectionQuestions.every(question => expertCollectionPlacements[question.id]);
  const collectionPoints = gameResults.reduce((sum, result) => sum + (result.points || 0), 0);
  const expertVariantTabs = gameMode === 'experto' ? (
    <div className="expert-variant-tabs" role="tablist" aria-label="Variante de juego Experto">
      {[
        ['nivel1', 'Nivel 1', 'Nombre + foto'],
        ['nivel2', 'Nivel 2', 'Solo foto'],
        ['coleccion', 'Nivel 3', 'Colección']
      ].map(([id, title, detail]) => (
        <button key={id} type="button" role="tab" aria-controls="expert-game-panel" aria-selected={expertVariant === id} onClick={() => onExpertVariantChange?.(id)}>
          <strong>{title}</strong><span>{detail}</span>
        </button>
      ))}
    </div>
  ) : null;
  const showPhotoViewer = data => {
    setPhotoZoom(1);
    setPhotoViewerData(data);
    setPhotoViewerOpen(true);
  };
  const createChallengePhotoViewerData = locationAction => ({
    url: challengeImageUrl,
    name: gameMode === 'experto' && expertVariant === 'nivel1'
      ? demoPhoto?.nombre_lugar
      : 'Fotografía del reto',
    municipality: '',
    department: '',
    description: 'Fotografía del reto',
    locationAction
  });
  const challengePhotoViewerData = gameMode
    && gameStatus === 'playing'
    && !gameAnswerConfirmed
    && !isExpertCollection
    && challengeImageUrl
    && challengeQuestion !== dismissedChallengeQuestion
    ? createChallengePhotoViewerData(true)
    : null;
  const expertPreviewProperties = expertPhotoPreview?.properties;
  const expertPreviewUrl = getOptimizedPhotoUrl(expertPreviewProperties?.url_imagen, 640);
  const expertPreviewViewerData = expertPreviewProperties && expertPreviewUrl
    ? {
      url: expertPreviewUrl,
      name: expertPreviewProperties.nombre_lugar,
      municipality: expertPreviewProperties.municipio,
      department: expertPreviewProperties.departamento,
      description: expertPreviewProperties.descripcion_visual
    }
    : null;
  const selectedPhotoViewerData = selectedPhoto && selectedPhoto !== dismissedSelectedPhoto && selectedPhotoImageUrl
    ? {
      url: selectedPhotoImageUrl,
      name: selectedPhotoProperties?.nombre_lugar,
      municipality: selectedPhotoProperties?.municipio,
      department: selectedPhotoProperties?.departamento,
      description: selectedPhotoProperties?.descripcion_visual,
      coordinates: selectedPhoto.coordinates,
      properties: selectedPhotoProperties,
      showDescription: true
    }
    : null;
  const activePhotoViewerData = photoViewerOpen
    ? photoViewerData
    : selectedPhotoViewerData || expertPreviewViewerData || challengePhotoViewerData;
  const closePhotoViewer = () => {
    setPhotoViewerOpen(false);
    setPhotoViewerData(null);
    setPhotoZoom(1);
    if (activePhotoViewerData?.locationAction && challengeQuestion) {
      setDismissedChallengeQuestion(challengeQuestion);
    }
    if (expertPhotoPreview) onCloseExpertPhotoPreview?.();
    if (selectedPhoto) {
      setDismissedSelectedPhoto(selectedPhoto);
      onClearSelectedPhoto?.();
    }
  };
  const useDefaultManzanaLocation =
    nivelGeografico === 'manzana' && !departamento && !municipio;

  const departamentoVisible = useDefaultManzanaLocation
    ? '63 - Quindío'
    : nivelGeografico === 'departamento' && !departamento
      ? 'Todos los departamentos'
    : departamento && nombreDepartamento
      ? `${String(departamento).padStart(2, '0')} - ${nombreDepartamento}`
      : 'Sin seleccionar';

  const municipioVisible = useDefaultManzanaLocation
    ? '63001 - Armenia'
    : municipio && nombreMunicipio
      ? `${String(municipio).padStart(5, '0')} - ${nombreMunicipio}`
      : 'Sin seleccionar';

  return (

    <div
      className={`geoportal-right-panel${mobilePanelOpen ? ' mobile-open' : ''}${mobileGameDialogOpen ? ' mobile-game-dialog-open' : ''}`}
      role={mobileGameDialogOpen ? 'dialog' : undefined}
      aria-modal={mobileGameDialogOpen ? true : undefined}
      aria-label={mobileGameDialogOpen
        ? gameStatus === 'finished'
          ? 'Resultados de la partida'
          : gameAnswerConfirmed
            ? 'Resultado de la respuesta'
            : 'Confirmar ubicación'
        : undefined}
      style={{
        width:
          rightPanelOpen
            ? '340px'
            : '48px',

        minWidth:
          rightPanelOpen
            ? '340px'
            : '48px',

        transition:
          'all 0.3s ease',

        background: 'var(--geo-surface)',

        borderLeft:
          '1px solid #d9d9d9',

        display: 'flex',
        flexDirection: 'column',
        fontSize: '13px',
        lineHeight: 1.4,
        textAlign: 'left',

        overflow: 'hidden',

        boxShadow:
          '-2px 0 6px rgba(0,0,0,0.08)',

        zIndex: 100
      }}
    >

      {/* ========================= */}
      {/* CABECERA */}
      {/* ========================= */}

      <div
        style={{
          height: '52px',

          display: 'flex',
          alignItems: 'center',
          justifyContent:
            rightPanelOpen
              ? 'space-between'
              : 'center',

          padding:
            rightPanelOpen
              ? '0 12px'
              : '0',

          borderBottom:
            '1px solid rgba(255,255,255,0.24)',

          background:
            'var(--geo-gradient)'
        }}
      >

        {

        rightPanelOpen && (

          <div
            className="right-panel-title"
            style={{
              fontWeight: 'bold',
              color: '#ffffff',
              flex: '1 1 auto',
              minWidth: 0,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}
          >
            {selectedPhotoViewerData ? 'Fotografía seleccionada' : gameMode === 'viajero' ? 'Reto Turista' : gameMode === 'experto' ? 'Reto Experto' : gameMode ? 'Reto Explorador' : 'Pistas y resultados'}
          </div>

        )

        }

        {rightPanelOpen && (
          <button type="button" className="right-panel-home-button" onClick={onGoHome} title="Volver a elegir modalidad" aria-label="Inicio: elegir modalidad de juego">
            <FaHome aria-hidden="true" /><span>Inicio</span>
          </button>
        )}

        {rightPanelOpen && (
          <button
            type="button"
            className={`right-panel-buildings-toggle${showBuildings ? ' is-active' : ''}`}
            onClick={() => setShowBuildings(value => !value)}
            aria-label={showBuildings ? 'Desactivar edificios 3D' : 'Activar edificios 3D'}
            aria-pressed={showBuildings}
            title={showBuildings ? 'Desactivar edificios 3D' : 'Activar edificios 3D'}
          >
            <FaBuilding aria-hidden="true" />
            <span>3D</span>
          </button>
        )}

        <button
          className="right-panel-collapse-button"
          onClick={() =>
            setRightPanelOpen(
              !rightPanelOpen
            )
          }
          style={{
            border: 'none',
            background: 'none',
            cursor: 'pointer',
            fontSize: '14px',
            color: '#ffffff'
          }}
        >

          {

          rightPanelOpen
            ? <FaChevronRight />
            : <FaChevronLeft />

          }

        </button>

      </div>

      {/* ========================= */}
      {/* CONTENIDO */}
      {/* ========================= */}

      {

      rightPanelOpen && (

        <div
          className={`right-panel-content${gameMode ? ' explorer-game-mode' : ''}`}
          style={{
            flex: 1,
            overflowY: 'auto'
          }}
        >

          {gameMode && (
            gameStatus === 'playing' ? (
              <section id="expert-game-panel" role={gameMode === 'experto' ? 'tabpanel' : undefined} className={`explorer-game${travelerMode ? ' traveler-game' : ''}`} aria-label={gameMode === 'experto' ? 'Reto Experto' : travelerMode ? 'Reto Turista' : 'Reto Explorador'}>
                {expertVariantTabs}
                <div className="explorer-question-progress">
                  <span>{isExpertCollection ? `Colección · ${gameQuestionCount} destinos` : `Partida · fotografía ${questionNumber} de ${questionsPerGame}`}</span>
                  <span>Tiempo <strong>{formatElapsedTime(questionElapsedSeconds)}</strong></span>
                  {mobileGameDialogOpen && (
                    <button
                      type="button"
                      className="mobile-game-dialog-close"
                      onClick={onCloseMobileGameDialog}
                      aria-label="Cerrar controles y volver al mapa"
                    >
                      <FaTimes aria-hidden="true" />
                    </button>
                  )}
                </div>
                <button type="button" className="explorer-restart-button" onClick={onRestartGame}>Reiniciar partida</button>
                <h2>{isExpertCollection ? 'Colección de destinos' : gameMode === 'experto' && expertVariant === 'nivel1' ? (demoPhoto?.nombre_lugar || 'Ubica el destino') : gameMode === 'experto' && expertVariant === 'nivel2' ? '¿Puedes ubicarlo?' : gameAnswerConfirmed ? 'Respuesta revisada' : '¿Dónde está este lugar?'}</h2>
                {!gameAnswerConfirmed && <p className="explorer-game-instruction">{isExpertCollection ? 'Arrastra cada fotografía numerada hasta su ubicación y completa la colección.' : gameMode === 'experto' ? 'Arrastra la fotografía sobre el mapa y confirma su ubicación.' : 'Observa la foto y marca el lugar en el mapa.'}</p>}
                {!isExpertCollection && <button
                  type="button"
                  className="explorer-photo-modal-button"
                  onClick={() => showPhotoViewer(createChallengePhotoViewerData(!gameAnswerConfirmed))}
                  disabled={!challengeImageUrl}
                >
                  <FaSearchPlus aria-hidden="true" /> Ver fotografía del reto
                </button>}
                {!isExpertCollection && !gameAnswerConfirmed && challengeQuestion && (
                  <ProgressiveHintControl
                    question={challengeQuestion}
                    hintCount={hintsByQuestion[challengeQuestion.id] || 0}
                    gameMode={gameMode}
                    onReveal={() => onRevealNextHint?.(challengeQuestion.id)}
                  />
                )}
                {isExpertCollection && <div className="expert-collection-list" aria-label="Destinos de la colección">
                  {expertCollectionQuestions.map((question, index) => {
                    const result = gameResults.find(item => item.questionId === question.id);
                    const placed = Boolean(expertCollectionPlacements[question.id]);
                    return <article className={`expert-collection-item${placed ? ' is-placed' : ''}${result ? ` is-${result.accuracyOutcome}` : ''}`} key={question.id}>
                      <span className="expert-collection-number">{index + 1}</span>
                      {getOptimizedPhotoUrl(question.properties.url_imagen, 128) && <button type="button" className="expert-collection-thumb" aria-label={`Ampliar fotografía de ${question.properties.nombre_lugar || `destino ${index + 1}`}`} onClick={() => showPhotoViewer({ url: getOptimizedPhotoUrl(question.properties.url_imagen, 640), name: question.properties.nombre_lugar, municipality: question.properties.municipio, department: question.properties.departamento, description: question.properties.descripcion_visual })}><img src={getOptimizedPhotoUrl(question.properties.url_imagen, 128)} alt="" loading="lazy" decoding="async" /></button>}
                      <div>
                        <strong>{question.properties.nombre_lugar || `Destino ${index + 1}`}</strong>
                        <small>{question.properties.municipio || 'Quindío'} · {result ? formatDistance(result.distanceMeters) : placed ? 'Ubicado' : 'Por ubicar'}</small>
                        {!result && (
                          <ProgressiveHintControl
                            question={question}
                            hintCount={hintsByQuestion[question.id] || 0}
                            gameMode={gameMode}
                            onReveal={() => onRevealNextHint?.(question.id)}
                            compact
                          />
                        )}
                        {result?.hintsUsed > 0 && <small>{result.hintsUsed} pistas · −{result.hintPenaltyPoints} pts</small>}
                        {result && <small>Racha de {result.streakCount} · +{result.streakPoints} pts</small>}
                      </div>
                      {result && <b>{result.points.toLocaleString('es-CO')} pts</b>}
                      {result && (
                        <span
                          className={`expert-collection-outcome is-${result.accuracyOutcome}`}
                          role="img"
                          aria-label={LOCATION_OUTCOME_FEEDBACK[result.accuracyOutcome]?.label || 'Ubicación evaluada'}
                        >
                          {LOCATION_OUTCOME_FEEDBACK[result.accuracyOutcome]?.emoji || '🧭'}
                        </span>
                      )}
                    </article>;
                  })}
                </div>}
                {travelerMode && (
                  <div className="traveler-hint-control">
                    <div><strong>Miniaturas</strong></div>
                    <button type="button" className={`traveler-hint-toggle${showPhotoHints ? ' is-active' : ''}`} aria-pressed={showPhotoHints} onClick={onTogglePhotoHints}>
                      {showPhotoHints ? 'Ocultar' : 'Mostrar'} fotos
                    </button>
                  </div>
                )}
                <button type="button" className="explorer-map-button" onClick={onCloseGamePanel}>{isExpertCollection ? 'Volver al mapa para ubicar destinos' : 'Volver al mapa'}</button>
                {!isExpertCollection && <div className="explorer-selection-status" aria-live="polite">
                  <span className={`explorer-status-dot${gameSelection ? ' is-set' : ''}`} />
                  {gameMode === 'experto' ? (gameSelection ? `Foto colocada - lat ${Number(gameSelection[1]).toFixed(5)}, lon ${Number(gameSelection[0]).toFixed(5)}` : 'Arrastra la foto al mapa.') : gameSelection ? `Lat ${Number(gameSelection[1]).toFixed(5)} | Lon ${Number(gameSelection[0]).toFixed(5)}` : 'Marca un punto en el mapa.'}
                </div>}
                {isExpertCollection ? (gameAnswerConfirmed ? (
                  <div className="explorer-demo-result" role="status">
                    <div className="game-encouragement"><span className="game-outcome-emoji" aria-hidden="true">🎉</span><span>¡Colección completada!</span></div>
                    <p className="explorer-distance-value">{collectionPoints.toLocaleString('es-CO')} puntos</p>
                    <p>{gameResults.length} destinos ubicados - {correctAnswers} con menos de 300 m</p>
                    <button type="button" className="explorer-confirm-button" onClick={onFinishGame}>Ver resultado final</button>
                  </div>
                ) : (
                  <div className="explorer-game-actions expert-collection-actions">
                    <span>{Object.keys(expertCollectionPlacements).length} de {expertCollectionQuestions.length} fotografías ubicadas</span>
                    <button type="button" className="explorer-confirm-button" disabled={!collectionComplete} onClick={onConfirmExpertCollection}>Confirmar colección</button>
                  </div>
                )) : !gameAnswerConfirmed ? (
                  <div className="explorer-game-actions">
                    <button type="button" className="explorer-confirm-button" disabled={!gameSelection || !hasValidDemoTarget} onClick={() => onConfirmGameAnswer(correctCoordinates)}>{gameMode === 'experto' ? 'Confirmar ubicación' : 'Confirmar respuesta'}</button>
                    {gameSelection && <button type="button" className="explorer-reset-button" onClick={onClearGameSelection}>Cambiar punto</button>}
                  </div>
                ) : (
                  <div className="explorer-demo-result" role="status">
                    <div className={`game-encouragement is-${currentAnswer?.accuracyOutcome || 'unknown'}`}>
                      <span>{LOCATION_OUTCOME_FEEDBACK[currentAnswer?.accuracyOutcome]?.label || 'Respuesta revisada.'}</span>
                    </div>
                    {answerDistance !== null && <p className="explorer-distance-value">{formatDistance(answerDistance)}</p>}
                    <p className="explorer-result-place"><strong>{demoPhoto?.nombre_lugar || 'Lugar de prueba'}</strong>{demoPhoto?.municipio ? ` - ${demoPhoto.municipio}` : ''}</p>
                    <details className="explorer-location-details"><summary>Ver ubicaciones</summary>
                      <p>Destino correcto: lat {correctCoordinates[1].toFixed(6)} | lon {correctCoordinates[0].toFixed(6)}</p>
                      <p>Tu punto: lat {Number(gameSelection[1]).toFixed(6)} | lon {Number(gameSelection[0]).toFixed(6)}</p>
                    </details>
                    <div className="explorer-map-semaphore"><span><i className="semaphore-green" /> &lt;300 m</span><span><i className="semaphore-orange" /> 300-1.000 m</span><span><i className="semaphore-red" /> &gt;1.000 m = 0 puntos</span></div>
                    <div className="explorer-question-score">
                      <strong>{(currentAnswer?.points || 0).toLocaleString('es-CO')} / {currentAnswer?.availableMax ?? scoredMaxPerQuestion} puntos</strong>
                      <small>Precisión: {currentAnswer?.precisionPoints || 0} · Tiempo: {currentAnswer?.timePoints || 0} pts</small>
                      <small>{currentAnswer?.hintsUsed || 0} pistas usadas · descuento: −{currentAnswer?.hintPenaltyPoints || 0} pts</small>
                      <small>Racha de {currentAnswer?.streakCount || 0} · bonus: +{currentAnswer?.streakPoints || 0} pts</small>
                    </div>
                    <button type="button" className="explorer-confirm-button" onClick={onContinueQuestion}>Siguiente fotografía 📸</button>
                    <button type="button" className="explorer-reset-button" onClick={onFinishGame}>Terminar partida y ver resultados</button>
                  </div>
                )}
              </section>
            ) : (
              <section id="expert-game-panel" role={gameMode === 'experto' ? 'tabpanel' : undefined} className="explorer-game explorer-game-summary" aria-live="polite">
                {expertVariantTabs}
                <div className="explorer-game-topline">
                  <span>{gameStatus === 'finished' ? '🎉 PARTIDA COMPLETADA' : gameStatus === 'cancelled' ? 'PARTIDA CANCELADA' : 'RETO NO DISPONIBLE'}</span>
                  {mobileGameDialogOpen && (
                    <button
                      type="button"
                      className="mobile-game-dialog-close"
                      onClick={onCloseMobileGameDialog}
                      aria-label="Cerrar resultados y volver al mapa"
                    >
                      <FaTimes aria-hidden="true" />
                    </button>
                  )}
                </div>
                <h2>{gameStatus === 'finished' ? '¡Buen trabajo! Resultados de la partida' : gameStatus === 'cancelled' ? 'Resumen de la partida' : 'No se pudieron preparar los retos'}</h2>
                <div className="explorer-total-score"><span>Puntaje acumulado</span><strong>{totalPoints.toLocaleString('es-CO')} puntos</strong><small>{gameResults.length} {expertVariant === 'coleccion' ? 'destinos' : 'preguntas'} | {correctAnswers} aciertos | {formatElapsedTime(totalElapsedSeconds)}</small><small>{totalHintsUsed} pistas usadas · descuento total: −{totalHintPenaltyPoints.toLocaleString('es-CO')} pts</small><small>Mejor racha: {bestStreak} · bonus de racha: +{totalStreakPoints.toLocaleString('es-CO')} pts</small><small>{gameMode === 'experto' ? `Variante registrada: ${expertVariantLabel}` : 'Las pistas reducen los puntos; se indican por reto.'}</small></div>
                {savedGameRecord && (
                  <section className="game-achievements" aria-label="Logros de la partida">
                    <h3>Logros de la partida</h3>
                    <ul>
                      {newMunicipalities.map(municipality => (
                        <li key={municipality}>📍 Nuevo municipio: {municipality}</li>
                      ))}
                      {achievementsEarned.precisionBadges > 0 && (
                        <li>🏅 Insignia de precisión ×{achievementsEarned.precisionBadges} (&lt;300 m)</li>
                      )}
                      {achievementsEarned.bestStreak > 0 && (
                        <li>🔥 Nueva mejor racha: {achievementsEarned.bestStreak}</li>
                      )}
                      {!newMunicipalities.length
                        && !achievementsEarned.precisionBadges
                        && !achievementsEarned.bestStreak
                        && <li>Esta vez no se desbloquearon logros; ¡sigue explorando!</li>}
                    </ul>
                    <small>
                      Progreso de {savedGameRecord.playerName} · {gameModeLabel}: {achievementsProgress.municipalities || 0} municipios
                      {' · '}{achievementsProgress.precisionBadges || 0} insignias de precisión
                      {' · '}{achievementsProgress.bestStreak || 0} mejor racha
                    </small>
                  </section>
                )}
                {pendingGameRecord && (
                  <form
                    className="game-result-save-form"
                    onSubmit={event => {
                      event.preventDefault();
                      const playerNameField = event.currentTarget.elements.namedItem('game-player-name');
                      if (!playerNameInput.trim()) {
                        playerNameField.setCustomValidity('Escribe el nombre del jugador para guardar la partida.');
                        playerNameField.reportValidity();
                        return;
                      }
                      onSaveGameResult?.();
                    }}
                  >
                    <label htmlFor="game-player-name">Nombre del jugador</label>
                    <input
                      id="game-player-name"
                      type="text"
                      maxLength={40}
                      required
                      value={playerNameInput}
                      onChange={event => {
                        event.currentTarget.setCustomValidity('');
                        onPlayerNameChange?.(event.target.value);
                      }}
                      autoComplete="name"
                    />
                    <small>Nombre sugerido: {pendingGameRecord.defaultPlayerName}. Puedes editarlo antes de guardar.</small>
                    {gameHistorySaveFailed && <p className="game-history-save-error" role="alert">No se pudo guardar en este dispositivo. Revisa el almacenamiento disponible e inténtalo de nuevo.</p>}
                    <button type="submit" className="explorer-confirm-button">Guardar resultado</button>
                  </form>
                )}
                {gameResults.length > 0 && (
                <details className="explorer-results-details" open={gameStatus === 'finished'}><summary>Ver respuestas de la partida</summary>
                  <ol className="explorer-results-list">
                    {gameResults.map((result, index) => {
                      const resultThumbnailUrl = getOptimizedPhotoUrl(result.photoUrl, 128);
                      return (
                      <li key={`${result.questionNumber}-${result.questionId}`}>
                        {resultThumbnailUrl && <img className="explorer-result-thumb" src={resultThumbnailUrl} alt="" loading="lazy" decoding="async" />}
                        <div className="explorer-result-description">
                          <span className={`explorer-result-outcome is-${result.accuracyOutcome}`}>{result.accuracyOutcome === 'precise' ? 'Acierto' : result.accuracyOutcome === 'close' ? 'Cerca' : 'Fuera de 1.000 m'}</span>
                          <span>Pregunta {index + 1}: {result.questionName || 'Lugar de prueba'}{result.municipality ? ` ? ${result.municipality}` : ''}</span>
                          <small>Destino: lat {result.correctCoordinates[1].toFixed(5)} | lon {result.correctCoordinates[0].toFixed(5)}</small>
                          <small>Tu punto: lat {result.selectedCoordinates[1].toFixed(5)} | lon {result.selectedCoordinates[0].toFixed(5)}</small>
                        </div>
                        <strong>{(result.points || 0).toLocaleString('es-CO')} pts | {formatDistance(result.distanceMeters)} | {formatElapsedTime(result.elapsedSeconds)}</strong>
                      </li>
                    );})}
                  </ol>
                </details>
                )}
                {RECENT_GAME_MODES.some(({ mode }) => recentGamesByMode[mode]?.length > 0) && (
                  <section className="recent-games" aria-label="Últimas partidas guardadas">
                    <h3>Historial de partidas por modalidad</h3>
                    {RECENT_GAME_MODES.map(({ mode, label }) => {
                      const games = recentGamesByMode[mode] || [];
                      if (games.length === 0) return null;

                      return (
                        <div key={mode} className="recent-games-mode">
                          <h4>{label} · últimas 10</h4>
                          <ol>
                            {games.map(game => (
                              <li key={game.id}>
                                <span>{game.playerName} · {new Date(game.completedAt).toLocaleString('es-CO')}</span>
                                <strong>{(game.totalPoints || 0).toLocaleString('es-CO')} pts</strong>
                                <small>{game.totalQuestions} retos · {game.correctAnswers} aciertos · {formatElapsedTime(game.totalElapsedSeconds)} · {game.totalHintsUsed || 0} pistas (−{game.totalHintPenaltyPoints || 0} pts) · racha máx. {game.bestStreak || 0} (+{game.totalStreakPoints || 0} pts)</small>
                              </li>
                            ))}
                          </ol>
                        </div>
                      );
                    })}
                  </section>
                )}
                <p className="explorer-new-game-prompt">¿Quieres jugar una nueva partida?</p>
                <div className="explorer-game-actions">
                  <button type="button" className="explorer-confirm-button" onClick={onRestartGame}>Reiniciar partida</button>
                  <button type="button" className="explorer-reset-button" onClick={onExitGame}>Volver al mapa</button>
                </div>
              </section>
            )
          )}

          <section className="photo-hint-section" aria-label="Pista fotográfica">
            <div className="photo-hint-copy">
              <span className="photo-hint-icon"><FaLightbulb aria-hidden="true" /></span>
              <div>
                <strong>Pista fotográfica</strong>
                <p>Mostrar fotografías en miniatura sobre el mapa.</p>
              </div>
            </div>
            <button
              type="button"
              className={`photo-hint-action${showPhotoHints ? ' is-active' : ''}`}
              aria-pressed={showPhotoHints}
              onClick={onTogglePhotoHints}
            >
              {showPhotoHints ? 'Ocultar fotos' : 'Ver fotos en el mapa'}
            </button>
          </section>

          {activePhotoViewerData?.url && createPortal(
            <div className="photo-viewer-backdrop" role="dialog" aria-modal="true" aria-label={`Fotografía: ${activePhotoViewerData.name || 'Lugar'}`} onMouseDown={event => { if (event.target === event.currentTarget) closePhotoViewer(); }} onKeyDown={event => { if (event.key === 'Escape') closePhotoViewer(); }}>
              <div className="photo-viewer">
                <header className="photo-viewer-header">
                  <div>
                    <strong>{activePhotoViewerData.name || 'Fotografía'}</strong>
                    {(activePhotoViewerData.municipality || activePhotoViewerData.department) && (
                      <span>{[activePhotoViewerData.municipality, activePhotoViewerData.department].filter(Boolean).join(', ')}</span>
                    )}
                  </div>
                  <button type="button" className="photo-viewer-close" onClick={closePhotoViewer} aria-label="Cerrar fotografía ampliada" autoFocus><FaTimes /></button>
                </header>
                <div
                  className={`photo-viewer-stage${photoZoom > 1 ? ' can-pan' : ''}`}
                  ref={photoViewerStageRef}
                  onPointerDown={event => {
                    if (photoZoom <= 1) return;
                    const stage = photoViewerStageRef.current;
                    photoPanStartRef.current = { x: event.clientX, y: event.clientY, left: stage.scrollLeft, top: stage.scrollTop };
                    stage.setPointerCapture(event.pointerId);
                  }}
                  onPointerMove={event => {
                    const start = photoPanStartRef.current;
                    const stage = photoViewerStageRef.current;
                    if (!start || !stage) return;
                    stage.scrollLeft = start.left - (event.clientX - start.x);
                    stage.scrollTop = start.top - (event.clientY - start.y);
                  }}
                  onPointerUp={() => { photoPanStartRef.current = null; }}
                  onPointerCancel={() => { photoPanStartRef.current = null; }}
                >
                  <img src={activePhotoViewerData.url} alt={activePhotoViewerData.description || activePhotoViewerData.name || 'Fotografía ampliada'} decoding="async" fetchPriority="high" style={{ width: `${photoZoom * 100}%` }} />
                </div>
                {activePhotoViewerData.showDescription && activePhotoViewerData.description && (
                  <p className="photo-viewer-caption">{activePhotoViewerData.description}</p>
                )}
                {activePhotoViewerData.properties && (
                  <details className="photo-viewer-details">
                    <summary>Ficha de la fotografía</summary>
                    <div className="selected-photo-attributes">
                      <div><span>Autor</span><strong>{activePhotoViewerData.properties.autor || 'No disponible'}</strong></div>
                      <div><span>Licencia</span><strong>{activePhotoViewerData.properties.copyright || activePhotoViewerData.properties.derechos_autor || activePhotoViewerData.properties.licencia || 'No especificada'}</strong></div>
                      {Array.isArray(activePhotoViewerData.coordinates) && (
                        <div><span>Coordenadas (lon, lat)</span><strong>{Number(activePhotoViewerData.coordinates[0]).toFixed(6)}, {Number(activePhotoViewerData.coordinates[1]).toFixed(6)}</strong></div>
                      )}
                      <div><span>Fecha de captura</span><strong>{activePhotoViewerData.properties.fecha_captura || 'No disponible'}</strong></div>
                      <div><span>Georreferenciación</span><strong>{activePhotoViewerData.properties.metodo_georreferenciacion || 'No disponible'}</strong></div>
                      <div><span>Sistema de referencia</span><strong>{activePhotoViewerData.properties.sistema_referencia || activePhotoViewerData.properties.crs || 'No disponible'}</strong></div>
                      <div><span>Características</span><strong>{activePhotoViewerData.properties.caracteristicas_adicionales || activePhotoViewerData.properties.descripcion_visual || 'Sin información adicional'}</strong></div>
                    </div>
                    {getSafeHttpsUrl(activePhotoViewerData.properties.url_fuente) && (
                      <a className="selected-photo-source" href={getSafeHttpsUrl(activePhotoViewerData.properties.url_fuente)} target="_blank" rel="noopener noreferrer">
                        Ver fuente original <FaExternalLinkAlt aria-hidden="true" />
                      </a>
                    )}
                  </details>
                )}
                <footer className="photo-viewer-controls">
                  <button type="button" onClick={() => setPhotoZoom(zoom => Math.max(1, +(zoom - 0.25).toFixed(2)))} disabled={photoZoom <= 1} aria-label="Reducir zoom"><FaSearchMinus /></button>
                  <span>{Math.round(photoZoom * 100)}%</span>
                  <button type="button" onClick={() => setPhotoZoom(zoom => Math.min(4, +(zoom + 0.25).toFixed(2)))} disabled={photoZoom >= 4} aria-label="Aumentar zoom"><FaSearchPlus /></button>
                  <button type="button" className="photo-viewer-reset" onClick={() => setPhotoZoom(1)}>Restablecer</button>
                  {Array.isArray(activePhotoViewerData.coordinates) && activePhotoViewerData.coordinates.every(Number.isFinite) && (
                    <button
                      type="button"
                      className="photo-viewer-locate"
                      onClick={() => {
                        onLocatePhoto?.(activePhotoViewerData.coordinates);
                        closePhotoViewer();
                      }}
                    >
                      <FaMapMarkerAlt aria-hidden="true" /> Ubicar en el mapa
                    </button>
                  )}
                  {activePhotoViewerData.locationAction && (
                    <button
                      type="button"
                      className="photo-viewer-locate"
                      onClick={() => {
                        closePhotoViewer();
                        onCloseGamePanel?.();
                      }}
                    >
                      <FaMapMarkerAlt aria-hidden="true" /> Ubicar en el mapa
                    </button>
                  )}
                  <small>Usa los controles para examinar los detalles</small>
                </footer>
              </div>
            </div>,
            document.body
          )}

          {gameAnswerConfirmed && gameStatus !== 'idle' && !isExpertCollection && createPortal(
            <div
              className={`location-feedback-toast is-${currentAnswer?.accuracyOutcome || 'unknown'}`}
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              <span className="location-feedback-toast-emoji" aria-hidden="true">
                {LOCATION_OUTCOME_FEEDBACK[currentAnswer?.accuracyOutcome]?.emoji || '🧭'}
              </span>
              <span>{LOCATION_OUTCOME_FEEDBACK[currentAnswer?.accuracyOutcome]?.label || 'Respuesta revisada.'}</span>
            </div>,
            document.body
          )}

          <div
            className="right-panel-location"
            style={{
              margin: '6px 8px 0',
              padding: '6px 10px',
              background: 'var(--geo-cream)',
              border: '1px solid var(--geo-sand)',
              borderRadius: '8px',
              fontSize: '13px',
              lineHeight: 1.6
            }}
          >
            {useDefaultManzanaLocation && (
              <div
                style={{
                  marginBottom: '2px',
                  fontSize: '10px',
                  fontWeight: 600,
                  color: 'var(--geo-deep-teal)',
                  letterSpacing: '0.3px'
                }}
              >
                Ubicación predeterminada
              </div>
            )}
            <div>
              <strong>Departamento:</strong>{' '}
              {departamentoVisible}
            </div>
            {nivelGeografico !== 'departamento' && (
              <div>
                <strong>Municipio:</strong>{' '}
                {municipioVisible}
              </div>
            )}
          </div>



            
            {/* ========================= */}
            {/* VISUALIZACIÓN */}
            {/* ========================= */}

        </div>

      )

      }

    </div>

  );

}

export default RightPanel;
