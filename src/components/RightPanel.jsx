import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  FaChevronRight,
  FaChevronLeft,
  FaTimes,
  FaMapMarkerAlt,
  FaExternalLinkAlt,
  FaLightbulb,
  FaStar,
  FaHome,
  FaSearchPlus,
  FaSearchMinus
} from 'react-icons/fa';

import './RightPanel.css';
import { calculateDistanceMeters, formatDistance, formatElapsedTime } from '../utils/geography';
import { QUESTIONS_PER_ROUND, SCORING_WEIGHTS } from '../config/scoring';

function getSafeHttpsUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function RightPanel({

  mobilePanelOpen = false,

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
  gameQuestionCount = 1,
  gameStatus = 'idle',
  challengeQuestion = null,
  questionNumber = 1,
  roundNumber = 1,
  roundQuestionNumber = 1,
  questionElapsedSeconds = 0,
  gameResults = [],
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
  const [photoViewerSize, setPhotoViewerSize] = useState(null);
  const photoViewerStageRef = useRef(null);
  const photoPanStartRef = useRef(null);
  const demoPhoto = challengeQuestion?.properties;
  const travelerMode = gameMode === 'viajero';
  const isExpertCollection = gameMode === 'experto' && expertVariant === 'coleccion';
  const expertVariantLabel = { nivel1: 'Nivel 1 - nombre y foto', nivel2: 'Nivel 2 - solo foto', coleccion: 'Nivel 3 - colección' }[expertVariant] || expertVariant;
  const scoringWeights = SCORING_WEIGHTS[gameMode] || SCORING_WEIGHTS.explorador;
  const photo = selectedPhoto?.properties;
  const photoCoordinates = selectedPhoto?.coordinates;
  const imageUrl = getSafeHttpsUrl(photo?.url_imagen);
  const challengeImageUrl = getSafeHttpsUrl(demoPhoto?.url_imagen);
  const correctCoordinates = challengeQuestion?.correctCoordinates || null;
  const hasValidDemoTarget = correctCoordinates?.every(Number.isFinite) ?? false;
  const answerDistance = gameSelection && hasValidDemoTarget
    ? calculateDistanceMeters(gameSelection, correctCoordinates)
    : null;
  const currentAnswer = gameResults.find(result => result.questionNumber === questionNumber);
  const totalElapsedSeconds = gameResults.reduce((total, result) => total + (result.elapsedSeconds || 0), 0);
  const totalPoints = gameResults.reduce((total, result) => total + (result.points || 0), 0);
  const correctAnswers = gameResults.filter(result => result.isCorrect).length;
  const scoredMaxPerQuestion = scoringWeights.precision + scoringWeights.tiempo;
  const sourceUrl = getSafeHttpsUrl(photo?.url_fuente);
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
  const getPhotoWindowBounds = () => {
    const mapRect = document.querySelector('.geoportal-map')?.getBoundingClientRect();
    const area = mapRect || { width: window.innerWidth, height: window.innerHeight, left: 0, top: 0 };
    const width = Math.max(1, Math.min(880, Math.floor(area.width * 0.86)));
    const height = Math.max(1, Math.min(680, Math.floor(area.height * 0.84)));
    return {
      width,
      height,
      left: window.screenX + area.left + Math.floor((area.width - width) / 2),
      top: window.screenY + area.top + Math.floor((area.height - height) / 2)
    };
  };
  const showPhotoViewer = data => {
    setPhotoZoom(1);
    setPhotoViewerData(data);
    setPhotoViewerSize(getPhotoWindowBounds());
    setPhotoViewerOpen(true);
  };
  const openStreetView = coordinates => {
    if (!Array.isArray(coordinates) || !coordinates.every(Number.isFinite)) return;
    const [longitude, latitude] = coordinates;
    const params = new URLSearchParams({
      api: '1',
      map_action: 'pano',
      viewpoint: `${latitude},${longitude}`
    });
    const streetViewUrl = `https://www.google.com/maps/@?${params.toString()}`;
    const bounds = getPhotoWindowBounds();
    const popup = window.open(streetViewUrl, 'GeoTurismoStreetView', `popup=yes,width=${bounds.width},height=${bounds.height},left=${bounds.left},top=${bounds.top},resizable=yes,scrollbars=yes`);
    popup?.focus();
  };
  const closePhotoViewer = () => {
    setPhotoViewerOpen(false);
    onCloseExpertPhotoPreview?.();
  };

  useEffect(() => {
    const properties = expertPhotoPreview?.properties;
    const previewUrl = getSafeHttpsUrl(properties?.url_imagen);
    if (!properties || !previewUrl) return;
    showPhotoViewer({
      url: previewUrl,
      name: properties.nombre_lugar,
      municipality: properties.municipio,
      department: properties.departamento,
      description: properties.descripcion_visual
    });
  }, [expertPhotoPreview]);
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
      className={`geoportal-right-panel${mobilePanelOpen ? ' mobile-open' : ''}`}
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
            {photo ? 'Fotografía seleccionada' : gameMode === 'viajero' ? 'Reto Viajero' : gameMode === 'experto' ? 'Reto Experto' : gameMode ? 'Reto Explorador' : 'Pistas y resultados'}
          </div>

        )

        }

        {rightPanelOpen && (
          <button type="button" className="right-panel-home-button" onClick={onGoHome} title="Volver a elegir modalidad" aria-label="Inicio: elegir modalidad de juego">
            <FaHome aria-hidden="true" /><span>Inicio</span>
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
          className={`right-panel-content${gameMode ? ' explorer-game-mode' : ''}${gameMode && photo ? ' has-selected-photo' : ''}`}
          style={{
            flex: 1,
            overflowY: 'auto'
          }}
        >

          {gameMode && (
            gameStatus === 'playing' ? (
              <section id="expert-game-panel" role={gameMode === 'experto' ? 'tabpanel' : undefined} className={`explorer-game${travelerMode ? ' traveler-game' : ''}`} aria-label={gameMode === 'experto' ? 'Reto Experto' : travelerMode ? 'Reto Viajero' : 'Reto Explorador'}>
                {expertVariantTabs}
                <div className="explorer-question-progress"><span>{isExpertCollection ? `Colección · ${gameQuestionCount} destinos` : `Ronda ${roundNumber} · pregunta ${roundQuestionNumber} de ${QUESTIONS_PER_ROUND}`}</span><span>Tiempo <strong>{formatElapsedTime(questionElapsedSeconds)}</strong></span></div>
                <button type="button" className="explorer-restart-button" onClick={onRestartGame}>Reiniciar partida</button>
                <h2>{isExpertCollection ? 'Colección de destinos' : gameMode === 'experto' && expertVariant === 'nivel1' ? (demoPhoto?.nombre_lugar || 'Ubica el destino') : gameMode === 'experto' && expertVariant === 'nivel2' ? '¿Puedes ubicarlo?' : gameAnswerConfirmed ? 'Respuesta revisada' : '¿Dónde está este lugar?'}</h2>
                {!gameAnswerConfirmed && <p className="explorer-game-instruction">{isExpertCollection ? 'Arrastra cada fotografía numerada hasta su ubicación y completa la colección.' : gameMode === 'experto' ? 'Arrastra la fotografía sobre el mapa y confirma su ubicación.' : 'Observa la foto y marca el lugar en el mapa.'}</p>}
                {!isExpertCollection && <div className="explorer-clue-card">
                  {challengeImageUrl ? <img src={challengeImageUrl} alt="Paisaje para identificar" /> : <div className="explorer-clue-placeholder">Fotografia no disponible</div>}
                  {challengeImageUrl && <div className="explorer-clue-actions">
                    <button type="button" onClick={() => showPhotoViewer({ url: challengeImageUrl, name: gameMode === 'experto' && expertVariant === 'nivel2' ? 'Fotografia del reto' : demoPhoto?.nombre_lugar, municipality: gameMode === 'experto' && expertVariant === 'nivel2' ? '' : demoPhoto?.municipio, department: gameMode === 'experto' && expertVariant === 'nivel2' ? '' : demoPhoto?.departamento, description: gameMode === 'experto' && expertVariant === 'nivel2' ? 'Fotografia para reconocer y ubicar.' : demoPhoto?.descripcion_visual })}><FaSearchPlus aria-hidden="true" /> Ampliar</button>
                    {(gameMode !== 'experto' || gameAnswerConfirmed) && <button type="button" onClick={() => openStreetView(correctCoordinates)} disabled={!hasValidDemoTarget}><FaMapMarkerAlt aria-hidden="true" /> Explorar</button>}
                  </div>}
                  {gameAnswerConfirmed && <span className={`explorer-clue-outcome is-${currentAnswer?.accuracyOutcome || 'incorrect'}`}>{currentAnswer?.accuracyOutcome === 'precise' ? 'Acierto' : currentAnswer?.accuracyOutcome === 'close' ? 'Cerca' : 'Fuera del umbral'}</span>}
                  <span className="explorer-clue-label" aria-hidden="true">Imagen del reto</span>
                </div>}
                {isExpertCollection && <div className="expert-collection-list" aria-label="Destinos de la colección">
                  {expertCollectionQuestions.map((question, index) => {
                    const result = gameResults.find(item => item.questionId === question.id);
                    const placed = Boolean(expertCollectionPlacements[question.id]);
                    return <article className={`expert-collection-item${placed ? ' is-placed' : ''}${result ? ` is-${result.accuracyOutcome}` : ''}`} key={question.id}>
                      <span className="expert-collection-number">{index + 1}</span>
                      {getSafeHttpsUrl(question.properties.url_imagen) && <button type="button" className="expert-collection-thumb" aria-label={`Ampliar fotografía de ${question.properties.nombre_lugar || `destino ${index + 1}`}`} onClick={() => showPhotoViewer({ url: getSafeHttpsUrl(question.properties.url_imagen), name: question.properties.nombre_lugar, municipality: question.properties.municipio, department: question.properties.departamento, description: question.properties.descripcion_visual })}><img src={getSafeHttpsUrl(question.properties.url_imagen)} alt="" loading="lazy" /></button>}
                      <div><strong>{question.properties.nombre_lugar || `Destino ${index + 1}`}</strong><small>{question.properties.municipio || 'Quindío'} · {result ? formatDistance(result.distanceMeters) : placed ? 'Ubicado' : 'Por ubicar'}</small></div>
                      {result && <b>{result.points.toLocaleString('es-CO')} pts</b>}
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
                    <div className="game-encouragement"><FaStar aria-hidden="true" /><span>¡Colección completada!</span></div>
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
                    <div className="game-encouragement"><FaStar aria-hidden="true" /><span>{currentAnswer?.accuracyOutcome === 'precise' ? '¡Excelente ubicación!' : currentAnswer?.accuracyOutcome === 'close' ? '¡Vas por buen camino!' : '¡Sigue explorando!'}</span></div>
                    {answerDistance !== null && <p className="explorer-distance-value">{formatDistance(answerDistance)}</p>}
                    <p className="explorer-result-place"><strong>{demoPhoto?.nombre_lugar || 'Lugar de prueba'}</strong>{demoPhoto?.municipio ? ` - ${demoPhoto.municipio}` : ''}</p>
                    <details className="explorer-location-details"><summary>Ver ubicaciones</summary>
                      <p>Destino correcto: lat {correctCoordinates[1].toFixed(6)} | lon {correctCoordinates[0].toFixed(6)}</p>
                      <p>Tu punto: lat {Number(gameSelection[1]).toFixed(6)} | lon {Number(gameSelection[0]).toFixed(6)}</p>
                    </details>
                    <div className="explorer-map-semaphore"><span><i className="semaphore-green" /> &lt;300 m</span><span><i className="semaphore-orange" /> 300-1.000 m</span><span><i className="semaphore-red" /> &gt;1.000 m = 0 puntos</span></div>
                    <div className="explorer-question-score">
                      <strong>{(currentAnswer?.points || 0).toLocaleString('es-CO')} / {currentAnswer?.availableMax ?? scoredMaxPerQuestion} puntos</strong>
                      <small>Precision {currentAnswer?.precisionPoints || 0} / Tiempo {currentAnswer?.timePoints || 0} puntos</small>
                    </div>
                    <button type="button" className="explorer-confirm-button" onClick={onContinueQuestion}>{roundQuestionNumber === QUESTIONS_PER_ROUND ? 'Seguir con otra ronda' : 'Siguiente pregunta'}</button>
                    <button type="button" className="explorer-reset-button" onClick={onFinishGame}>Terminar y ver puntaje</button>
                  </div>
                )}
              </section>
            ) : (
              <section id="expert-game-panel" role={gameMode === 'experto' ? 'tabpanel' : undefined} className="explorer-game explorer-game-summary" aria-live="polite">
                {expertVariantTabs}
                <div className="explorer-game-topline"><span>{gameStatus === 'finished' ? 'PARTIDA COMPLETADA' : gameStatus === 'cancelled' ? 'PARTIDA CANCELADA' : 'RETO NO DISPONIBLE'}</span></div>
                <h2>{gameStatus === 'finished' ? 'Resultados de la partida' : gameStatus === 'cancelled' ? 'Resumen de la partida' : 'No se pudieron preparar los retos'}</h2>
                <div className="explorer-total-score"><span>Puntaje acumulado</span><strong>{totalPoints.toLocaleString('es-CO')} puntos</strong><small>{gameResults.length} {expertVariant === 'coleccion' ? 'destinos' : 'preguntas'} | {correctAnswers} aciertos | {formatElapsedTime(totalElapsedSeconds)}</small><small>{gameMode === 'experto' ? `Variante registrada: ${expertVariantLabel}` : 'Pistas y racha no incluidas en este cálculo.'}</small></div>
                {gameResults.length > 0 && (
                <details className="explorer-results-details"><summary>Ver respuestas de la partida</summary>
                  <ol className="explorer-results-list">
                    {gameResults.map((result, index) => (
                      <li key={`${result.questionNumber}-${result.questionId}`}>
                        {getSafeHttpsUrl(result.photoUrl) && <img className="explorer-result-thumb" src={getSafeHttpsUrl(result.photoUrl)} alt="" loading="lazy" />}
                        <div className="explorer-result-description">
                          <span className={`explorer-result-outcome is-${result.accuracyOutcome}`}>{result.accuracyOutcome === 'precise' ? 'Acierto' : result.accuracyOutcome === 'close' ? 'Cerca' : 'Fuera de 1.000 m'}</span>
                          <span>Pregunta {index + 1}: {result.questionName || 'Lugar de prueba'}{result.municipality ? ` ? ${result.municipality}` : ''}</span>
                          <small>Destino: lat {result.correctCoordinates[1].toFixed(5)} | lon {result.correctCoordinates[0].toFixed(5)}</small>
                          <small>Tu punto: lat {result.selectedCoordinates[1].toFixed(5)} | lon {result.selectedCoordinates[0].toFixed(5)}</small>
                        </div>
                        <strong>{(result.points || 0).toLocaleString('es-CO')} pts | {formatDistance(result.distanceMeters)} | {formatElapsedTime(result.elapsedSeconds)}</strong>
                      </li>
                    ))}
                  </ol>
                </details>
                )}
                <p className="explorer-new-game-prompt">¿Quieres jugar una nueva partida?</p>
                <button type="button" className="explorer-confirm-button" onClick={onRestartGame}>Sí, jugar otra</button>
                <button type="button" className="explorer-reset-button" onClick={onExitGame}>No, volver al mapa</button>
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

          {photo && (
            <section className="selected-photo-card" aria-label="Detalle de la fotografía seleccionada">
              <div className="selected-photo-image-wrap">
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt={photo.descripcion_visual || photo.nombre_lugar || 'Fotografía del Quindío'}
                    onError={event => { event.currentTarget.style.display = 'none'; }}
                  />
                ) : (
                  <div className="selected-photo-image-fallback">Imagen no disponible</div>
                )}
                <span className="selected-photo-badge">
                  {photo.municipio || 'Quindío'} · {photo.id_fotografia || 'Fotografía'}
                </span>
                {imageUrl && (
                  <div className="selected-photo-actions">
                    <button type="button" className="selected-photo-expand" onClick={() => showPhotoViewer({ url: imageUrl, name: photo?.nombre_lugar, municipality: photo?.municipio, department: photo?.departamento, description: photo?.descripcion_visual })}>
                      <FaSearchPlus aria-hidden="true" /> <span>Ampliar</span>
                    </button>
                    <button type="button" className="selected-photo-explore" onClick={() => openStreetView(photoCoordinates)} disabled={!Array.isArray(photoCoordinates)}>
                      <FaMapMarkerAlt aria-hidden="true" /> <span>Explorar</span>
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  className="selected-photo-close"
                  onClick={onClearSelectedPhoto}
                  aria-label="Cerrar detalle de fotografía"
                  title="Cerrar detalle"
                >
                  <FaTimes aria-hidden="true" />
                </button>
              </div>

              <div className="selected-photo-body">
                <div className="selected-photo-kicker">Descubre el Quindío</div>
                <h2>{photo.nombre_lugar || 'Lugar sin nombre'}</h2>
                <p className="selected-photo-description">{photo.descripcion_visual || 'Sin descripción disponible.'}</p>

                <div className="selected-photo-location">
                  <FaMapMarkerAlt aria-hidden="true" />
                  <span>{photo.municipio || 'Municipio no disponible'}, {photo.departamento || 'Quindío'}</span>
                </div>

              </div>
            </section>
          )}

          {photo && (
            <section className="selected-photo-more-section" aria-label="Información adicional de la fotografía">
              <div className="selected-photo-more-heading">Explora los detalles</div>
              <details className="selected-photo-details">
                <summary>Ficha de la fotografía</summary>
                <div className="selected-photo-attributes">
                  <div><span>Autor</span><strong>{photo.autor || 'No disponible'}</strong></div>
                  <div><span>Copyright / licencia</span><strong>{photo.copyright || photo.derechos_autor || photo.licencia || 'No especificado'}</strong></div>
                  {Array.isArray(photoCoordinates) && (
                    <div><span>Coordenadas (lon, lat)</span><strong>{Number(photoCoordinates[0]).toFixed(6)}, {Number(photoCoordinates[1]).toFixed(6)}</strong></div>
                  )}
                  <div><span>Fecha de captura</span><strong>{photo.fecha_captura || 'No disponible'}</strong></div>
                  <div><span>Georreferenciación</span><strong>{photo.metodo_georreferenciacion || 'No disponible'}</strong></div>
                  <div><span>Sistema de referencia</span><strong>{photo.sistema_referencia || photo.crs || 'No disponible'}</strong></div>
                  <div><span>Características</span><strong>{photo.caracteristicas_adicionales || photo.descripcion_visual || 'Sin información adicional'}</strong></div>
                  <div><span>Fuente</span><strong>{photo.fuente || 'No disponible'}</strong></div>
                </div>
                {sourceUrl && (
                  <a className="selected-photo-source" href={sourceUrl} target="_blank" rel="noopener noreferrer">
                    Ver fuente original <FaExternalLinkAlt aria-hidden="true" />
                  </a>
                )}
              </details>
            </section>
          )}

          {photoViewerOpen && photoViewerData?.url && createPortal(
            <div className="photo-viewer-backdrop" role="dialog" aria-modal="true" aria-label={`Fotografía ampliada: ${photoViewerData.name || 'Lugar'}`} onMouseDown={event => { if (event.target === event.currentTarget) closePhotoViewer(); }} onKeyDown={event => { if (event.key === 'Escape') closePhotoViewer(); }}>
              <div className="photo-viewer" style={photoViewerSize ? { width: photoViewerSize.width, height: photoViewerSize.height } : undefined}>
                <header className="photo-viewer-header">
                  <div><strong>{photoViewerData.name || 'Fotografía'}</strong><span>{photoViewerData.municipality || 'Quindío'}, {photoViewerData.department || 'Colombia'}</span></div>
                  <button type="button" className="photo-viewer-close" onClick={closePhotoViewer} aria-label="Cerrar fotografía ampliada"><FaTimes /></button>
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
                  <img src={photoViewerData.url} alt={photoViewerData.description || photoViewerData.name || 'Fotografía ampliada'} style={{ width: `${photoZoom * 100}%` }} />
                </div>
                <footer className="photo-viewer-controls">
                  <button type="button" onClick={() => setPhotoZoom(zoom => Math.max(1, +(zoom - 0.25).toFixed(2)))} disabled={photoZoom <= 1} aria-label="Reducir zoom"><FaSearchMinus /></button>
                  <span>{Math.round(photoZoom * 100)}%</span>
                  <button type="button" onClick={() => setPhotoZoom(zoom => Math.min(4, +(zoom + 0.25).toFixed(2)))} disabled={photoZoom >= 4} aria-label="Aumentar zoom"><FaSearchPlus /></button>
                  <button type="button" className="photo-viewer-reset" onClick={() => setPhotoZoom(1)}>Restablecer</button>
                  <small>Usa los controles para examinar los detalles</small>
                </footer>
              </div>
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

            <div
              className="right-panel-card right-panel-visual"
              style={{
                margin: "6px 8px",
                padding: "8px 10px",
                background: "var(--geo-leaf-soft)",
                border: "1px solid var(--geo-border)",
                borderRadius: "8px"
              }}
            >

              <div
                style={{
                  fontWeight: "bold",
                  color: "var(--geo-deep-teal)",
                  marginBottom: "6px",
                  fontSize: "14px"
                }}
              >

                Visualización

              </div>

              <label
                  style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      marginTop: "6px",
                      cursor: "pointer",
                      fontSize: "13px"
                  }}
              >

                  <input

                      type="checkbox"

                      checked={showBuildings}

                      onChange={(e) =>
                          setShowBuildings(
                              e.target.checked
                          )
                      }

                  />

                  Edificios 3D

              </label>

            </div>






        </div>

      )

      }

    </div>

  );

}

export default RightPanel;
