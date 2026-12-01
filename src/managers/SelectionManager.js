import BaseManager from './BaseManager';
import { DEFAULT_LEVEL, getLayerConfig } from '../config/GeographicLevels';

class SelectionManager extends BaseManager {
  constructor() {
    super();
    this.level = DEFAULT_LEVEL;
    this.layerId = null;
    this.selectedFeature = null;
    this.hoveredFeature = null;
    this.handleClick = this.handleClick.bind(this);
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handleMouseLeave = this.handleMouseLeave.bind(this);
  }

  initialize(map, level = this.level) {
    if (!map) return;
    if (this.map) this.unregisterLayerEvents();
    super.initialize(map);
    this.changeLevel(level);
  }

  changeLevel(level) {
    if (!this.map) return;
    this.unregisterLayerEvents();
    this.level = level || DEFAULT_LEVEL;
    this.layerId = getLayerConfig(this.level).fill;

    if (!this.map.getLayer(this.layerId)) return;

    this.map.on('click', this.layerId, this.handleClick);
    this.map.on('mousemove', this.layerId, this.handleMouseMove);
    this.map.on('mouseleave', this.layerId, this.handleMouseLeave);
  }

  unregisterLayerEvents() {
    if (!this.map || !this.layerId) return;
    this.map.off('click', this.layerId, this.handleClick);
    this.map.off('mousemove', this.layerId, this.handleMouseMove);
    this.map.off('mouseleave', this.layerId, this.handleMouseLeave);
  }

  handleClick(event) {
    const feature = event.features?.[0];
    if (!feature) return;

    this.selectedFeature = feature;
    this.executeCallback('select', feature, event.lngLat, event);
  }

  handleMouseMove(event) {
    const feature = event.features?.[0] || null;
    this.hoveredFeature = feature;
    if (this.map) this.map.getCanvas().style.cursor = feature ? 'pointer' : '';
    this.executeCallback('hover', feature, event.lngLat, event);
  }

  handleMouseLeave() {
    this.hoveredFeature = null;
    if (this.map) this.map.getCanvas().style.cursor = '';
    this.executeCallback('hover', null);
  }

  setSelectionCallback(callback) {
    this.setCallback('select', callback);
  }

  setHoverCallback(callback) {
    this.setCallback('hover', callback);
  }

  setHoverInfoCallback(callback) {
    this.setHoverCallback(callback);
  }

  getSelectedFeature() {
    return this.selectedFeature;
  }

  getHoveredFeature() {
    return this.hoveredFeature;
  }

  clearSelection() {
    this.selectedFeature = null;
    this.executeCallback('select', null);
  }

  clearHover() {
    this.handleMouseLeave();
  }

  destroy() {
    this.unregisterLayerEvents();
    this.selectedFeature = null;
    this.hoveredFeature = null;
    super.destroy();
    this.layerId = null;
  }
}

const selectionManager = new SelectionManager();

export function initializeSelectionManager(map, level) {
  selectionManager.initialize(map, level);
}

export function setSelectionCallback(callback) {
  selectionManager.setSelectionCallback(callback);
}

export function setHoverCallback(callback) {
  selectionManager.setHoverCallback(callback);
}

export function clearSelection() {
  selectionManager.clearSelection();
}

export function destroySelectionManager() {
  selectionManager.destroy();
}

export default selectionManager;
