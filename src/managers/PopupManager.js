import * as maplibregl from 'maplibre-gl';
import BaseManager from './BaseManager';

/** Manages an optional MapLibre popup for a geographic feature layer. */
class PopupManager extends BaseManager {
  constructor() {
    super();
    this.layerId = null;
    this.popup = null;
    this.handleClick = this.handleClick.bind(this);
  }

  initialize(map, layerId = null) {
    if (!map) return;
    this.unregisterClick();
    super.initialize(map);
    this.setLayer(layerId);
  }

  setLayer(layerId) {
    this.unregisterClick();
    this.layerId = layerId || null;
    if (this.map && this.layerId && this.map.getLayer(this.layerId)) {
      this.map.on('click', this.layerId, this.handleClick);
    }
  }

  changeLayer(layerId) {
    this.setLayer(layerId);
  }

  unregisterClick() {
    if (this.map && this.layerId) {
      this.map.off('click', this.layerId, this.handleClick);
    }
  }

  handleClick(event) {
    const feature = event.features?.[0];
    const callback = this.getCallback('feature');
    // No callback means popups remain disabled until the app configures content.
    if (feature && typeof callback === 'function') {
      callback(feature, event.lngLat, event);
    }
  }

  setFeatureCallback(callback) {
    this.setCallback('feature', callback);
  }

  show(lngLat, content, options = {}) {
    if (!this.map || content == null) return null;
    this.hide();
    this.popup = new maplibregl.Popup(options)
      .setLngLat(lngLat)
      .setDOMContent(content instanceof HTMLElement
        ? content
        : Object.assign(document.createElement('div'), { textContent: String(content) }))
      .addTo(this.map);
    return this.popup;
  }

  hide() {
    this.popup?.remove();
    this.popup = null;
  }

  destroy() {
    this.unregisterClick();
    this.hide();
    this.layerId = null;
    super.destroy();
  }
}

const popupManager = new PopupManager();

export function initializePopupManager(map, layerId) {
  popupManager.initialize(map, layerId);
}

export function setPopupFeatureCallback(callback) {
  popupManager.setFeatureCallback(callback);
}

export function destroyPopupManager() {
  popupManager.destroy();
}

export default popupManager;
