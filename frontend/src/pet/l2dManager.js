/**
 * Live2D Cubism 模型管理器 — Vite ESM + pixi-live2d-display 渲染
 * Track A — Phase 5
 *
 * 从 npm 导入 PIXI.js v6 和 pixi-live2d-display v0.4.0，
 * 不再依赖有 bug 的 UMD script 标签。
 */
import * as PIXI from 'pixi.js';
import { Live2DModel, startUpCubism4 } from 'pixi-live2d-display/cubism4';
import eventBus from './eventBus.js';

const MODEL_BASE = '/static/pet/model/';
const MODEL_URL = MODEL_BASE + 'cat.model3.json';

// ─── State ──────────────────────────────────────────────────
let _app = null;           // PIXI.Application
let _model = null;         // Live2DModel (extends PIXI.Container)
let _coreModel = null;     // Live2DCubismCore.Model (internal)
let _canvas = null;
let _destroyed = false;
let _scale = 1.0;

let _paramMap = {};
let _paramValues = null;
let _partMap = {};
let _partOpacities = null;

// ─── Public API ─────────────────────────────────────────────

export async function init(canvas) {
  _canvas = canvas;
  _destroyed = false;

  function showError(msg) {
    console.error('[l2d]', msg);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(255,0,0,0.7)';
      ctx.fillRect(0, 0, canvas.width || 200, canvas.height || 280);
      ctx.fillStyle = '#fff';
      ctx.font = '11px monospace';
      ctx.fillText(msg, 8, 20);
    }
  }

  if (typeof Live2DCubismCore === 'undefined') {
    showError('Live2DCubismCore not loaded');
    return false;
  }
  console.log('[l2d] Live2DCubismCore OK, PIXI v' + PIXI.VERSION);

  try {
    const w = canvas.clientWidth || 200;
    const h = canvas.clientHeight || 280;
    console.log('[l2d] Canvas size:', w, 'x', h);

    if (_app) {
      try { _app.destroy(true, { children: true, texture: true }); } catch (e) { /* ignore */ }
    }

    console.log('[l2d] Creating PIXI.Application...');
    _app = new PIXI.Application({
      view: canvas,
      width: w,
      height: h,
      transparent: true,
      backgroundAlpha: 0,
      antialias: true,
    });
    console.log('[l2d] PIXI.Application created, renderer:', _app.renderer.type === 1 ? 'WebGL' : 'Canvas');

    // Register Cubism 4 runtime + PIXI Ticker (must be called before Live2DModel.from)
    Live2DModel.registerTicker(PIXI.Ticker);
    startUpCubism4();
    console.log('[l2d] Cubism 4 runtime + Ticker registered');

    // Load Live2D model via pixi-live2d-display
    console.log('[l2d] Fetching model from', MODEL_URL);
    _model = await Live2DModel.from(MODEL_URL);
    _model.autoUpdate = true;
    console.log('[l2d] Model loaded, size:', _model.width, 'x', _model.height, 'autoUpdate:', _model.autoUpdate);

    // Scale model to fit canvas
    const modelW = _model.width;
    const modelH = _model.height;
    if (modelW > 0 && modelH > 0) {
      const scaleX = w / modelW;
      const scaleY = h / modelH;
      _scale = Math.min(scaleX, scaleY) * 0.85;
      _model.scale.set(_scale);
      _model.x = (w - modelW * _scale) / 2;
      _model.y = (h - modelH * _scale) / 2;
      console.log('[l2d] Scale:', _scale, 'pos:', _model.x, _model.y);
    }

    _app.stage.addChild(_model);

    // Enable PIXI interaction on the model (for click/drag etc.)
    _model.interactive = true;
    _model.cursor = 'pointer';
    _model.hitArea = new PIXI.Rectangle(0, 0, modelW, modelH);
    console.log('[l2d] Model added to stage, interactive, stage children:', _app.stage.children.length);

    // Access internal core model for param/part manipulation
    // coreModel is a CubismModel wrapper; .getModel() returns the raw Live2DCubismCore.Model
    if (_model.internalModel && _model.internalModel.coreModel && _model.internalModel.coreModel.getModel) {
      _coreModel = _model.internalModel.coreModel.getModel();
    } else {
      console.warn('[l2d] Cannot access internal core model, param/part control disabled');
    }

    // Build param & part maps from core model
    if (_coreModel) {
      _paramMap = {};
      _paramValues = _coreModel.parameters.values;
      const paramIds = _coreModel.parameters.ids;
      for (let i = 0; i < _coreModel.parameters.count; i++) {
        _paramMap[paramIds[i]] = i;
      }

      _partMap = {};
      _partOpacities = _coreModel.parts.opacities;
      const partIds = _coreModel.parts.ids;
      for (let i = 0; i < _coreModel.parts.count; i++) {
        _partMap[partIds[i]] = i;
      }

      console.log(`[l2d] Model params=${_coreModel.parameters.count} parts=${_coreModel.parts.count} drawables=${_coreModel.drawables.count}`);
    }

    // Set default params
    setParam('ParamAngleX', 0);
    setParam('ParamAngleY', 0);
    setParam('ParamAngleZ', 0);
    setParam('ParamEyeLOpen', 1);
    setParam('ParamEyeROpen', 1);

    eventBus.emit('l2d:ready', {});
    console.log('[l2d] SUCCESS - model should be visible now');
    return true;
  } catch (e) {
    console.error('[l2d] init error:', e);
    showError('Init error: ' + (e.message || e));
    return false;
  }
}

export function destroy() {
  _destroyed = true;
  if (_app) {
    try {
      _app.destroy(true, { children: true, texture: true, baseTexture: true });
    } catch (e) { /* ignore */ }
    _app = null;
  }
  _model = null;
  _coreModel = null;
  _canvas = null;
  _paramMap = {};
  _partMap = {};
  _paramValues = null;
  _partOpacities = null;
  eventBus.emit('l2d:destroyed', {});
}

export function getParam(id) {
  const idx = _paramMap[id];
  if (idx === undefined) return 0;
  return _paramValues ? _paramValues[idx] : 0;
}

export function setParam(id, value) {
  const idx = _paramMap[id];
  if (idx !== undefined && _paramValues) {
    _paramValues[idx] = value;
  }
}

export function getPartOpacity(id) {
  const idx = _partMap[id];
  if (idx === undefined) return 0;
  return _partOpacities ? _partOpacities[idx] : 0;
}

export function setPartOpacity(id, opacity) {
  const idx = _partMap[id];
  if (idx !== undefined && _partOpacities) {
    _partOpacities[idx] = Math.max(0, Math.min(1, opacity));
  }
}

let _userScale = 1.0;  // user-adjustable zoom (0.7-1.3)

export function setScale(s) {
  _userScale = Math.max(0.7, Math.min(1.3, s));
  if (_model) {
    _model.scale.set(_scale * _userScale);
  }
}

export function getScale() {
  return _userScale;
}

export function setTranslate(tx, ty) {
  if (_model) {
    const w = _canvas.clientWidth || 200;
    const h = _canvas.clientHeight || 280;
    const modelW = _model.width * _model.scale.x;
    const modelH = _model.height * _model.scale.y;
    _model.x = (w - modelW) / 2 + tx;
    _model.y = (h - modelH) / 2 + ty;
  }
}

export function getParamIds() {
  return Object.keys(_paramMap);
}

export function getPartIds() {
  return Object.keys(_partMap);
}

export function getModel() {
  return _model;
}

export function getStage() {
  return _app ? _app.stage : null;
}