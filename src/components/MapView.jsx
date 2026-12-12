import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import photoLocationsUrl from '../../fotos/fotografias_quindio_geoturismo.geojson?url';
import 'maplibre-gl/dist/maplibre-gl.css';

maplibregl.setWorkerUrl(maplibreWorkerUrl);

import { changeBasemap } from '../managers/BasemapManager';

import {

    initializeLayers,

    toggleBuildingsLayer

} from "../managers/LayerManager";


import {
    zoomToMunicipio
} from "../managers/NavigationManager";




import {
    activate3D,
    deactivate3D,
    addBuildings
} from "../managers/Urban3DManager";

import layerManager from "../managers/LayerManager";
import * as navigationManager from "../managers/NavigationManager";
import selectionManager from "../managers/SelectionManager";
import popupManager from "../managers/PopupManager";
import { getLayerConfig } from "../config/GeographicLevels";
import { getOptimizedPhotoUrl } from "../utils/photoUrls";
import { createAnswerArcCoordinates } from "../utils/answerArc";
import { isSuitableGameQuestion } from "../utils/gameQuestions";


// Keep diagnostic arguments out of the browser console. Logging complete
// centroid collections there makes DevTools retain a second copy of them.
const debugLog = () => {};

function createPhotoMarker(properties, onActivate) {
  const marker = document.createElement('button');
  marker.type = 'button';
  marker.className = 'photo-map-marker';
  marker.setAttribute('aria-label', `Ver fotografía: ${properties.nombre_lugar || 'lugar turístico'}`);
  marker.title = properties.nombre_lugar || 'Fotografía georreferenciada';

  const imageUrl = getOptimizedPhotoUrl(properties.url_imagen, 128);
  if (imageUrl) {
    const image = document.createElement('img');
    image.src = imageUrl;
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    image.referrerPolicy = 'no-referrer';
    image.onerror = () => {
      image.remove();
      marker.classList.add('photo-map-marker-unavailable');
      marker.textContent = '▧';
    };
    marker.appendChild(image);
  } else {
    marker.classList.add('photo-map-marker-unavailable');
    marker.textContent = '▧';
  }

  marker.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    onActivate();
  });
  return marker;
}

function MapView({
  departamento,
  municipio,
  claseCensal,
  centroPoblado,

  nivelGeografico,

  basemap,
  showBuildings,
  showPhotoHints,
  activeThemeId = 'all',
  gameSelectionEnabled = false,
  gameSelection = null,
  correctGameCoordinates = null,
  gameAnswerOutcome = null,
  expertDragEnabled = false,
  expertChallenge = null,
  expertCollectionPhotos = [],
  expertCollectionResults = [],
  onGamePointSelect,
  onExpertCollectionPointSelect,
  onExpertPhotoPreview,
  onPhotoSelect,
  photoLocationTarget = null,

}) {
    debugLog(
        "MAPVIEW - DEPARTAMENTO:",
        departamento
    );
    debugLog(
        "MAPVIEW - MUNICIPIO:",
        municipio
    );
    debugLog(
        "MAPVIEW - NIVEL:",
        nivelGeografico
    );


  debugLog(
        "MapView - Nivel geográfico:",
        nivelGeografico
  );

  const mapContainer = useRef(null);
  const mapRef = useRef(null);
  const onPhotoSelectRef = useRef(onPhotoSelect);
  onPhotoSelectRef.current = onPhotoSelect;
  const onGamePointSelectRef = useRef(onGamePointSelect);
  onGamePointSelectRef.current = onGamePointSelect;
  const onExpertCollectionPointSelectRef = useRef(onExpertCollectionPointSelect);
  onExpertCollectionPointSelectRef.current = onExpertCollectionPointSelect;
  const onExpertPhotoPreviewRef = useRef(onExpertPhotoPreview);
  onExpertPhotoPreviewRef.current = onExpertPhotoPreview;

  const centroidesDeptoRef = useRef([]);
  const centroidesMpioRef = useRef([]);

  const firstManzanaZoomRef =
    useRef(false);

  const [mapReady, setMapReady] = useState(false);

  /*
  ============================================
  MAPA BASE (SOLO UNA VEZ)
  ============================================
  */
  useEffect(() => {

    const map = new maplibregl.Map({
    container: mapContainer.current,
    style: {
        version: 8,
        
        
        sources: {

            callejero: {
                type: 'raster',
                tiles: [
                    'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
                ],
                tileSize: 256,
                attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
            },

            estadistico: {
                type: 'raster',
                tiles: [
                    'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}'
                ],
                tileSize: 256,
                attribution: 'Tiles &copy; Esri'
            },

            urbano3d: {
                type: 'raster',
                tiles: [
                    'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
                ],
                tileSize: 256,
                attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
            },

            satelital: {
                type: 'raster',
                tiles: [
                    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
                ],
                tileSize: 256,
                attribution: 'Sources: Esri, DigitalGlobe, GeoEye, i-cubed, USDA FSA, USGS, AEX, Getmapping, Aerogrid, IGN, IGP, swisstopo, and the GIS User Community'
            },

            noche: {
                type: 'raster',
                tiles: [
                    'https://tiles.stadiamaps.com/tiles/alidade_smooth_dark/{z}/{x}/{y}.png'
                ],
                tileSize: 256,
                attribution: '&copy; <a href="https://stadiamaps.com/attribution/">Stadia Maps</a> &copy; Stamen Design &copy; OpenMapTiles &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            }

        },


        layers: [

        {
            id: 'estadistico-layer',
            type: 'raster',
            source: 'estadistico',
            layout: {
                visibility: 'none'
            }
        },

        {
            id: 'urbano3d-layer',
            type: 'raster',
            source: 'urbano3d',
            layout: {
                visibility: 'none'
            }
        },
        
        {
            id: 'callejero-layer',
            type: 'raster',
            source: 'callejero',
            layout: {
                visibility: 'visible'
            }
        },

        {
            id: 'satelital-layer',
            type: 'raster',
            source: 'satelital',
            layout: {
                visibility: 'none'
            }
        },

        {
            id: 'noche-layer',
            type: 'raster',
            source: 'noche',
            layout: {
                visibility: 'none'
            }
        }

        ]




    },
    center: [-75.6811, 4.5339],
    zoom: 9.5,
    maxTileCacheSize: 64,
    maxTileCacheZoomLevels: 2
    });



    mapRef.current = map;

    map.addControl(
      new maplibregl.NavigationControl(),
      'top-right'
    );

    map.on('load', () => {

      /************************************************
       * Inicialización de capas
       ************************************************/

      initializeLayers(map);

      selectionManager.initialize(map, nivelGeografico);
      popupManager.initialize(map, getLayerConfig(nivelGeografico).fill);

      

      setMapReady(true);
    });




    return () => {
      selectionManager.destroy();
      popupManager.destroy();
      map.remove();
    };

  }, []);






  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !showPhotoHints) return undefined;

    const controller = new AbortController();
    const photoMarkers = [];

    fetch(photoLocationsUrl, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then(data => {
        if (controller.signal.aborted || mapRef.current !== map) return;

        (data.features || []).forEach(feature => {
          const properties = feature.properties || {};
          if (activeThemeId !== 'all' && properties.tema_turistico_id !== activeThemeId) return;
          const coordinates = feature.geometry?.coordinates;
          if (feature.geometry?.type !== 'Point' || !Array.isArray(coordinates)) return;
          const targetCoordinates = [
            Number(properties.longitud_objetivo ?? coordinates[0]),
            Number(properties.latitud_objetivo ?? coordinates[1])
          ];
          const gameQuestion = {
            id: properties.id_fotografia,
            properties,
            correctCoordinates: targetCoordinates
          };
          if (!isSuitableGameQuestion(gameQuestion)) return;

          const markerElement = createPhotoMarker(properties, () => {
            const selectedPhoto = { properties, coordinates: targetCoordinates };
            onPhotoSelectRef.current?.(selectedPhoto);
          });
          const photoMarker = new maplibregl.Marker({ element: markerElement, anchor: 'bottom' })
            .setLngLat(targetCoordinates)
            .addTo(map);
          photoMarkers.push(photoMarker);
        });
      })
      .catch(error => {
        if (error.name !== 'AbortError') {
          console.error('No se pudo cargar el GeoJSON de fotografías:', error);
        }
      });

    return () => {
      controller.abort();
      photoMarkers.forEach(marker => marker.remove());
      popupManager.hide();
      onPhotoSelectRef.current?.(null);
    };
  }, [activeThemeId, mapReady, showPhotoHints]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !gameSelectionEnabled || expertDragEnabled || expertCollectionPhotos.length) return undefined;

    const handleMapClick = event => {
      onGamePointSelectRef.current?.([event.lngLat.lng, event.lngLat.lat]);
    };
    map.getCanvas().style.cursor = 'crosshair';
    map.on('click', handleMapClick);

    return () => {
      map.off('click', handleMapClick);
      map.getCanvas().style.cursor = '';
    };
  }, [expertCollectionPhotos.length, expertDragEnabled, gameSelectionEnabled, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    const properties = expertChallenge?.properties;
    if (!map || !mapReady || !expertDragEnabled || !properties) return undefined;

    const markerElement = document.createElement('div');
    markerElement.className = 'expert-drag-photo-marker';
    markerElement.setAttribute('role', 'img');
    markerElement.setAttribute('aria-label', 'Arrastra esta fotografía al destino en el mapa');
    const imageUrl = getOptimizedPhotoUrl(properties.url_imagen, 160);
    if (imageUrl) {
      const image = document.createElement('img');
      image.src = imageUrl;
      image.alt = '';
      image.loading = 'lazy';
      image.decoding = 'async';
      image.draggable = false;
      image.referrerPolicy = 'no-referrer';
      markerElement.appendChild(image);
    }
    const marker = new maplibregl.Marker({ element: markerElement, anchor: 'center', draggable: true })
      .setLngLat(map.getCenter())
      .addTo(map);
    marker.on('dragend', () => {
      const { lng, lat } = marker.getLngLat();
      onGamePointSelectRef.current?.([lng, lat]);
    });

    return () => marker.remove();
  }, [expertChallenge?.id, expertDragEnabled, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !expertCollectionPhotos.length) return undefined;
    const center = map.project(map.getCenter());
    const markers = expertCollectionPhotos.map((question, index) => {
      const properties = question.properties || {};
      const markerElement = document.createElement('div');
      markerElement.className = 'expert-drag-photo-marker is-collection';
      markerElement.setAttribute('role', 'img');
      markerElement.setAttribute('aria-label', `Arrastra la fotografía ${index + 1} al destino en el mapa`);
      const imageUrl = getOptimizedPhotoUrl(properties.url_imagen, 128);
      if (imageUrl) {
        const image = document.createElement('img');
        image.src = imageUrl;
        image.alt = '';
        image.loading = 'lazy';
        image.decoding = 'async';
        image.draggable = false;
        image.referrerPolicy = 'no-referrer';
        markerElement.appendChild(image);
      }
      markerElement.dataset.collectionIndex = String(index + 1);
      let lastDragEndAt = 0;
      markerElement.addEventListener('click', event => {
        event.stopPropagation();
        if (Date.now() - lastDragEndAt < 350) return;
        onExpertPhotoPreviewRef.current?.(question);
      });
      const offsetX = (index - (expertCollectionPhotos.length - 1) / 2) * 62;
      const startLocation = map.unproject([center.x + offsetX, center.y]);
      const marker = new maplibregl.Marker({ element: markerElement, anchor: 'center', draggable: true })
        .setLngLat(startLocation)
        .addTo(map);
      marker.on('dragend', () => {
        lastDragEndAt = Date.now();
        const { lng, lat } = marker.getLngLat();
        onExpertCollectionPointSelectRef.current?.(question.id, [lng, lat]);
        markerElement.classList.add('is-placed');
      });
      return marker;
    });
    return () => markers.forEach(marker => marker.remove());
  }, [expertCollectionPhotos, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return undefined;
    if (!gameSelection) return undefined;

    const markerElement = document.createElement('div');
    markerElement.className = 'explorer-answer-marker';
    markerElement.setAttribute('aria-label', 'Ubicación elegida');
    const marker = new maplibregl.Marker({ element: markerElement, anchor: 'bottom' })
      .setLngLat(gameSelection)
      .addTo(map);

    return () => marker.remove();
  }, [gameSelection, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !gameSelection || !correctGameCoordinates) return undefined;
    if (
      gameSelection[0] === correctGameCoordinates[0]
      && gameSelection[1] === correctGameCoordinates[1]
    ) {
      return undefined;
    }

    const sourceId = 'explorer-answer-arc-source';
    const glowLayerId = 'explorer-answer-arc-glow';
    const outlineLayerId = 'explorer-answer-arc-outline';
    const lineLayerId = 'explorer-answer-arc';
    const highlightLayerId = 'explorer-answer-arc-highlight';
    const isMobileViewport = window.matchMedia('(max-width: 900px)').matches;
    const padding = isMobileViewport
      ? { top: 200, right: 32, bottom: 116, left: 32 }
      : { top: 200, right: 64, bottom: 56, left: 64 };
    const minLongitude = Math.min(gameSelection[0], correctGameCoordinates[0]);
    const minLatitude = Math.min(gameSelection[1], correctGameCoordinates[1]);
    const maxLongitude = Math.max(gameSelection[0], correctGameCoordinates[0]);
    const maxLatitude = Math.max(gameSelection[1], correctGameCoordinates[1]);
    const routeColor = '#00e5ff';
    let disposed = false;
    let arcRendered = false;
    let animationFrame = null;
    let flowMarker = null;

    const renderArc = () => {
      if (disposed || arcRendered || map.isMoving() || !map.isStyleLoaded()) return;

      const arcCoordinates = createAnswerArcCoordinates(map, gameSelection, correctGameCoordinates);
      if (arcCoordinates.length < 2) return;
      arcRendered = true;
      map.off('moveend', renderArc);
      map.off('idle', renderArc);
      map.off('styledata', renderArc);

      const arcFeature = {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'LineString',
          coordinates: arcCoordinates
        }
      };
      map.addSource(sourceId, { type: 'geojson', data: arcFeature });
      map.addLayer({
        id: glowLayerId,
        type: 'line',
        source: sourceId,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#00dfff', 'line-width': 14, 'line-opacity': 0.3 }
      });
      map.addLayer({
        id: outlineLayerId,
        type: 'line',
        source: sourceId,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#073344', 'line-width': 9, 'line-opacity': 0.92 }
      });
      map.addLayer({
        id: lineLayerId,
        type: 'line',
        source: sourceId,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': routeColor, 'line-width': 5, 'line-opacity': 1 }
      });
      map.addLayer({
        id: highlightLayerId,
        type: 'line',
        source: sourceId,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#d8fcff', 'line-width': 1.5, 'line-opacity': 0.95 }
      });

      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      const flowElement = document.createElement('div');
      flowElement.className = 'explorer-answer-flow';
      flowElement.setAttribute('aria-hidden', 'true');
      flowElement.style.setProperty('--answer-flow-color', routeColor);
      flowMarker = new maplibregl.Marker({ element: flowElement, anchor: 'center' })
        .setLngLat(arcCoordinates[0])
        .addTo(map);

      const cycleDuration = 1800;
      const cycleCount = 3;
      let animationStartedAt = null;
      const animateFlow = timestamp => {
        if (disposed || !flowMarker) return;
        if (animationStartedAt === null) animationStartedAt = timestamp;
        const elapsed = timestamp - animationStartedAt;
        if (elapsed >= cycleDuration * cycleCount) {
          flowMarker.remove();
          flowMarker = null;
          return;
        }

        const progress = (elapsed % cycleDuration) / cycleDuration;
        const pathPosition = progress * (arcCoordinates.length - 1);
        const startIndex = Math.floor(pathPosition);
        const segmentProgress = pathPosition - startIndex;
        const start = arcCoordinates[startIndex];
        const end = arcCoordinates[Math.min(startIndex + 1, arcCoordinates.length - 1)];
        flowMarker.setLngLat([
          start[0] + (end[0] - start[0]) * segmentProgress,
          start[1] + (end[1] - start[1]) * segmentProgress
        ]);
        animationFrame = window.requestAnimationFrame(animateFlow);
      };
      animationFrame = window.requestAnimationFrame(animateFlow);
    };

    map.on('moveend', renderArc);
    map.on('idle', renderArc);
    map.on('styledata', renderArc);
    map.fitBounds(
      [[minLongitude, minLatitude], [maxLongitude, maxLatitude]],
      { padding, maxZoom: 14, duration: 900 }
    );
    renderArc();

    return () => {
      disposed = true;
      map.off('moveend', renderArc);
      map.off('idle', renderArc);
      map.off('styledata', renderArc);
      if (animationFrame !== null) window.cancelAnimationFrame(animationFrame);
      flowMarker?.remove();
      if (map.isStyleLoaded()) {
        if (map.getLayer(lineLayerId)) map.removeLayer(lineLayerId);
        if (map.getLayer(highlightLayerId)) map.removeLayer(highlightLayerId);
        if (map.getLayer(outlineLayerId)) map.removeLayer(outlineLayerId);
        if (map.getLayer(glowLayerId)) map.removeLayer(glowLayerId);
        if (map.getSource(sourceId)) map.removeSource(sourceId);
      }
    };
  }, [correctGameCoordinates, gameSelection, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !correctGameCoordinates) return undefined;

    const markerElement = document.createElement('div');
    markerElement.className = `explorer-correct-marker${gameAnswerOutcome ? ` is-${gameAnswerOutcome}` : ''}`;
    markerElement.setAttribute('aria-label', gameAnswerOutcome === 'precise'
      ? 'Destino de prueba: acierto, menos de 300 metros'
      : gameAnswerOutcome === 'close'
        ? 'Destino de prueba: cerca, entre 300 y 1000 metros'
        : gameAnswerOutcome === 'incorrect'
          ? 'Destino de prueba: respuesta a más de 1000 metros'
          : 'Ubicación correcta del destino de prueba');
    const marker = new maplibregl.Marker({ element: markerElement, anchor: 'bottom' })
      .setLngLat(correctGameCoordinates)
      .addTo(map);

    return () => marker.remove();
  }, [correctGameCoordinates, gameAnswerOutcome, mapReady]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !expertCollectionResults.length) return undefined;
    const markers = [];
    expertCollectionResults.forEach(result => {
      const answerElement = document.createElement('div');
      answerElement.className = 'explorer-answer-marker';
      answerElement.setAttribute('aria-label', `Tu ubicación para ${result.questionName || 'el destino'}`);
      markers.push(new maplibregl.Marker({ element: answerElement, anchor: 'bottom' }).setLngLat(result.selectedCoordinates).addTo(map));

      const correctElement = document.createElement('div');
      correctElement.className = `explorer-correct-marker is-${result.accuracyOutcome}`;
      correctElement.setAttribute('aria-label', `Ubicación correcta de ${result.questionName || 'el destino'}`);
      markers.push(new maplibregl.Marker({ element: correctElement, anchor: 'bottom' }).setLngLat(result.correctCoordinates).addTo(map));
    });
    return () => markers.forEach(marker => marker.remove());
  }, [expertCollectionResults, mapReady]);

/*
============================================
CAMBIO MAPA BASE
============================================
*/

useEffect(() => {

    const map = mapRef.current;
    if (!map || !mapReady) return;

    changeBasemap(
        map,
        basemap
    );

    if (basemap === "urbano3d") {

        activate3D(map);

    } else {

        deactivate3D(map);

    }

/*     updateCamera(
        mapRef.current,
        basemap
    ); */

}, [basemap, mapReady]);

/*
============================================
VISIBILIDAD EDIFICIOS 3D
============================================
*/

useEffect(() => {

    const map = mapRef.current;
    if (!map || !mapReady) return;

    if (showBuildings) addBuildings(map);
    toggleBuildingsLayer(map, showBuildings);

}, [showBuildings, mapReady, nivelGeografico]);

/*
============================================
CENTROIDES
============================================
*/
useEffect(() => {

  async function cargarCentroides() {

    try {

      const respDepto =
        await fetch(
          'https://geoportal.dane.gov.co/laboratorio/serviciosjson/licencias-construccion/centroides.php?capa=mgn2021_dpto&id=dpto_ccdgo'
        );

      const respMpio =
        await fetch(
          'https://geoportal.dane.gov.co/laboratorio/serviciosjson/licencias-construccion/centroides.php?capa=mgn2021_mpio&id=mpio_cdpmp'
        );

      const dataDepto =
        await respDepto.json();

      const dataMpio =
        await respMpio.json();

      debugLog(
        'CENTROIDES DEPTO:',
        dataDepto
      );

      debugLog(
        'PRIMER DEPTO:',
        dataDepto[0]
      );

      debugLog(
        'CAMPOS DEPTO:',
        Object.keys(dataDepto[0])
      );

/*       debugLog(
        JSON.stringify(
          dataDepto[0],
          null,
          2
        )
      ); */

      debugLog(
        'CENTROIDES MPIO:',
        dataMpio
      );

      debugLog(
        'PRIMER MPIO:',
        dataMpio[0]
      );

      debugLog(
        'CAMPOS MPIO:',
        Object.keys(dataMpio[0])
      );

/*       debugLog(
        JSON.stringify(
          dataMpio[0],
          null,
          2
        )
      ); */


      const geojsonDepto =
        JSON.parse(
          dataDepto[0].geojson
        );

      const geojsonMpio =
        JSON.parse(
          dataMpio[0].geojson
        );

      centroidesDeptoRef.current =
        geojsonDepto.features;

      centroidesMpioRef.current =
        geojsonMpio.features;

      debugLog(
        'PRIMER FEATURE DEPTO:',
        geojsonDepto.features[0]
      );

      debugLog(
        'PRIMER FEATURE MPIO:',
        geojsonMpio.features[0]
      );

    } catch(error) {

      console.error(
        'Error cargando centroides:',
        error
      );

    }

  }

  cargarCentroides();

}, []);

/*
============================================
ZOOM DEPARTAMENTO
============================================
*/


useEffect(() => {

    navigationManager.zoomToDepartamento(

        mapRef.current,

        departamento,

        centroidesDeptoRef.current

    );

}, [departamento]);


/*
============================================
ZOOM MUNICIPIO
============================================
*/

useEffect(() => {

    navigationManager.zoomToMunicipio(

        mapRef.current,

        municipio,

        centroidesMpioRef.current

    );

}, [municipio]);

useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || nivelGeografico !== 'manzana' || !municipio || !claseCensal) return undefined;

    const controller = new AbortController();
    const where = [
        `COD_MPIO='${String(municipio).padStart(5, '0')}'`,
        `COD_CLAS='${claseCensal}'`,
        centroPoblado ? `COD_CPOB='${String(centroPoblado).replace(/'/g, "''")}'` : null
    ].filter(Boolean).join(' AND ');
    const params = new URLSearchParams({
        where,
        returnGeometry: 'true',
        outFields: 'COD_CPOB,NOM_CPOB',
        outSR: '4326',
        f: 'geojson'
    });

    fetch(`https://geoportal.dane.gov.co/mparcgis/rest/services/MGN2018/Serv_CapasMGN_2018/FeatureServer/305/query?${params}`, { signal: controller.signal })
        .then(response => {
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return response.json();
        })
        .then(data => {
            if (controller.signal.aborted) return;
            const features = data.features || [];
            if (!features.length) return;

            const bounds = new maplibregl.LngLatBounds();
            const addCoordinates = coordinates => {
                if (!Array.isArray(coordinates)) return;
                if (coordinates.length >= 2 && coordinates.every(Number.isFinite)) {
                    bounds.extend(coordinates);
                    return;
                }
                coordinates.forEach(addCoordinates);
            };
            features.forEach(feature => addCoordinates(feature.geometry?.coordinates));
            if (!bounds.isEmpty()) {
                map.fitBounds(bounds, {
                    padding: 48,
                    maxZoom: centroPoblado ? 13 : 11,
                    duration: 1100
                });
            }
        })
        .catch(error => {
            if (error.name !== 'AbortError') {
                console.error('No se pudo acercar a la clase censal:', error);
            }
        });

    return () => controller.abort();
}, [centroPoblado, claseCensal, mapReady, municipio, nivelGeografico]);

/*
    ==================================================
    CAMBIO DE NIVEL GEOGRÁFICO
    ==================================================
    */

    useEffect(() => {

        const map = mapRef.current;
        if (!map || !mapReady) return;

        layerManager.changeLevel(
          map,
          nivelGeografico
        );

        selectionManager.changeLevel(nivelGeografico);
        popupManager.changeLayer(getLayerConfig(nivelGeografico).fill);

        navigationManager.setLevel(
            nivelGeografico
        );

    }, [nivelGeografico, mapReady]);


    /*
    ==================================================
    ZOOM AL ENTRAR A MANZANA
    ==================================================
    */

    useEffect(() => {

        debugLog("=== NAVEGACIÓN MANZANA ===");

        debugLog(
            "mapReady:",
            mapReady
        );

        debugLog(
            "nivel:",
            nivelGeografico
        );

        debugLog(
            "departamento:",
            departamento
        );

        debugLog(
            "municipio:",
            municipio
        );

        debugLog(
            "centroides:",
            centroidesMpioRef.current.length
        );

        if (!mapReady)
            return;

        if (!mapRef.current)
            return;

        if (
            nivelGeografico !== "manzana"
        )
            return;

        if (
            firstManzanaZoomRef.current
        )
            return;

        if (
            !centroidesMpioRef.current.length
        )
            return;

        firstManzanaZoomRef.current =
            true;

        /*
        ==========================================
        MUNICIPIO SELECCIONADO
        ==========================================
        */

        if (
            municipio &&
            municipio.trim() !== ""
        ) {

            debugLog(
                "Zoom Manzana al municipio seleccionado:",
                municipio
            );

            zoomToMunicipio(
                mapRef.current,
                municipio,
                centroidesMpioRef.current
            );

            return;

        }

        /*
        ==========================================
        SIN MUNICIPIO
        ==========================================
        */

        debugLog(
            "Sin municipio seleccionado."
        );

        /*
        ==========================================
        VISTA POR DEFECTO
        ==========================================
        */

        debugLog(
            "Zoom Manzana por defecto a Armenia (63001)"
        );

        zoomToMunicipio(
            mapRef.current,
            "63001",
            centroidesMpioRef.current
        );

    }, [
        mapReady,
        nivelGeografico,
        municipio,
        departamento
    ]);







/*
==================================================
ZOOM NACIONAL AL VOLVER A MUNICIPIO
==================================================
*/

useEffect(() => {

    if (!mapReady)
        return;

    if (!mapRef.current)
        return;

    if (
        nivelGeografico !== "municipio" &&
        nivelGeografico !== "departamento"
    )
        return;

    if (nivelGeografico === "municipio" && municipio) {
        firstManzanaZoomRef.current = false;
        zoomToMunicipio(
            mapRef.current,
            municipio,
            centroidesMpioRef.current
        );
        return;
    }

    debugLog(
        "Zoom nacional para el nivel seleccionado"
    );

    const vistaPorDefectoMunicipal =
        nivelGeografico === "municipio" && !municipio && !departamento;

    mapRef.current.flyTo({

        center: vistaPorDefectoMunicipal
            ? [-75.6811, 4.5339]
            : [-74.2973, 4.5709],

        zoom: vistaPorDefectoMunicipal ? 9.5 : 4.8,

        duration: 1500

    });

    firstManzanaZoomRef.current =
        false;

}, [

    mapReady,

    nivelGeografico,
    municipio,
    departamento

]);

  useEffect(() => {
    const map = mapRef.current;
    const coordinates = photoLocationTarget?.coordinates;
    if (!map || !mapReady || !Array.isArray(coordinates) || !coordinates.every(Number.isFinite)) return;

    map.flyTo({
      center: coordinates,
      zoom: Math.max(map.getZoom(), 16),
      duration: 1400,
      essential: true
    });
  }, [mapReady, photoLocationTarget]);

      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            position: 'relative'
          }}
        >

        <div
          ref={mapContainer}
          style={{
            width: '100%',
            height: '100%'
          }}
        />

    </div>
  );

  
}




export default MapView;
