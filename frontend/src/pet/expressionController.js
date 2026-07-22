/**
 * 表情控制器 — Live2D 参数操纵 + Canvas 级动画
 *
 * 动画层:
 *   1. 自然眨眼 + 呼吸（Live2D 参数 ParamBreath）
 *   2. 头部追踪鼠标（Live2D 参数 ParamAngleX/Y/Z）
 *   3. 呼吸式微动（canvas 父元素 translate，不与表情 transform 冲突）
 *   4. 鼠标靠近反应（canvas 父元素 translate + 表情切换）
 *   5. 预设表情（Live2D 参数 + canvas CSS transform/filter）
 */
import { getParam, setParam, setPartOpacity, getModel } from './l2dManager.js';
import eventBus from './eventBus.js';

// ─── State ──────────────────────────────────────────────────
let _animId = null;
let _destroyed = false;
let _canvas = null;
let _parent = null;  // canvas 的父容器，用于呼吸微动

// Blink
let _blinkPhase = 0;
let _blinkElapsed = 0;
let _nextBlinkTime = 2.0;
const BLINK_DURATION = 0.15;

let _breathTime = 0;

// Mouse tracking interpolation
let _mouseX = 0;
let _mouseY = 0;
let _trackX = 0;
let _trackY = 0;

// Mouse proximity
let _proximityDist = 9999;
let _proximityDx = 0;
let _proximityDy = 0;
let _isNear = false;
let _isVeryNear = false;

// Parent-level offsets (breath + proximity)
let _parentX = 0;
let _parentY = 0;
let _targetX = 0;
let _targetY = 0;

// Expression interpolation
let _targetParams = {};
let _targetParts = {};

let _lastTime = 0;
const LERP_SPEED_DEFAULT = 6.0;

let _cssEffectTimer = null;

// ─── CSS 辅助效果（canvas 元素自身）────────────────────────

const CSS_EFFECTS = {
  happy:     { transform: 'scale(1.05)', filter: 'brightness(1.1)', transition: '0.3s ease' },
  angry:     { transform: 'rotate(-2deg)', filter: 'brightness(0.95)', transition: '0.3s ease' },
  surprised: { transform: 'scale(1.1)', filter: 'brightness(1.15)', transition: '0.25s ease' },
  sleepy:    { transform: 'translateY(5px)', filter: 'brightness(0.85)', transition: '0.5s ease' },
  shy:       { transform: 'scale(0.95)', filter: 'brightness(1.05) sepia(0.2) hue-rotate(-20deg)', transition: '0.3s ease' },
  neutral:   { transform: '', filter: '', transition: '0.4s ease' },
  sad:       { transform: 'translateY(3px) scale(0.97)', filter: 'brightness(0.9)', transition: '0.4s ease' },
  speechless:{ transform: 'scale(0.98)', filter: 'brightness(0.95)', transition: '0.3s ease' },
};

let _overlayEl = null;

function getOverlay() {
  if (_overlayEl) return _overlayEl;
  if (!_canvas || !_parent) return null;
  _overlayEl = document.createElement('div');
  _overlayEl.id = 'l2d-expression-overlay';
  _overlayEl.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;border-radius:12px;opacity:0;transition:opacity 0.3s ease;z-index:1;';
  _parent.appendChild(_overlayEl);
  return _overlayEl;
}

function applyCssEffect(name) {
  if (!_canvas) return;
  const effect = CSS_EFFECTS[name] || CSS_EFFECTS.neutral;
  if (effect.transform !== undefined) _canvas.style.transform = effect.transform;
  if (effect.filter !== undefined) _canvas.style.filter = effect.filter;
  if (effect.transition) _canvas.style.transition = effect.transition;

  const overlay = getOverlay();
  if (overlay) {
    if (name === 'shy') {
      overlay.style.background = 'radial-gradient(ellipse at center, rgba(255,150,150,0.35) 0%, transparent 70%)';
      overlay.style.opacity = '1';
    } else {
      overlay.style.opacity = '0';
    }
  }
}

function clearCssEffect() {
  applyCssEffect('neutral');
  if (_cssEffectTimer) { clearTimeout(_cssEffectTimer); _cssEffectTimer = null; }
}

// ─── Preset expressions ─────────────────────────────────────

export const EXPRESSIONS = {
  smile: {
    params: { ParamEyeLOpen: 0.9, ParamEyeROpen: 0.9 },
    parts: {},
    css: 'neutral',
  },
  happy: {
    params: { ParamEyeLOpen: 1.0, ParamEyeROpen: 1.0 },
    parts: { Part6: 1.0 },
    css: 'happy',
    triggerBlink: true,
  },
  angry: {
    params: { ParamEyeLOpen: 0.5, ParamEyeROpen: 0.5 },
    parts: { Part4: 1.0 },
    css: 'angry',
  },
  sad: {
    params: { ParamEyeLOpen: 0.6, ParamEyeROpen: 0.6 },
    parts: {},
    css: 'sad',
  },
  surprised: {
    params: { ParamEyeLOpen: 1.2, ParamEyeROpen: 1.2 },
    parts: {},
    css: 'surprised',
  },
  speechless: {
    params: { ParamEyeLOpen: 0.85, ParamEyeROpen: 0.85 },
    parts: { Part5: 1.0 },
    css: 'speechless',
  },
  shy: {
    params: { ParamEyeLOpen: 0.75, ParamEyeROpen: 0.75 },
    parts: { Part8: 1.0 },
    css: 'shy',
    triggerBlink: true,
  },
  sleepy: {
    params: { ParamEyeLOpen: 0.5, ParamEyeROpen: 0.5 },
    parts: {},
    css: 'sleepy',
  },
  neutral: {
    params: { ParamEyeLOpen: 1.0, ParamEyeROpen: 1.0 },
    parts: { Part4: 0, Part5: 0, Part6: 0, Part7: 0, Part8: 0, Part9: 0 },
    css: 'neutral',
  },
};

// ─── Loop ───────────────────────────────────────────────────

function loop(now) {
  if (_destroyed) return;
  const t = now * 0.001;
  const dt = _lastTime ? Math.min(t - _lastTime, 0.1) : 0.016;
  _lastTime = t;

  // ── Blink ──────────────────────────────────────────────
  _breathTime += dt;
  _blinkElapsed += dt;

  if (_blinkPhase === 0) {
    if (_blinkElapsed >= _nextBlinkTime) {
      _blinkPhase = 1; _blinkElapsed = 0;
    }
  } else if (_blinkPhase === 1) {
    const p = Math.min(1, _blinkElapsed / (BLINK_DURATION * 0.4));
    setParam('ParamEyeLOpen', 1 - p);
    setParam('ParamEyeROpen', 1 - p);
    if (p >= 1) { _blinkPhase = 2; _blinkElapsed = 0; }
  } else if (_blinkPhase === 2) {
    const p = Math.min(1, _blinkElapsed / (BLINK_DURATION * 0.6));
    setParam('ParamEyeLOpen', p);
    setParam('ParamEyeROpen', p);
    if (p >= 1) {
      _blinkPhase = 0; _blinkElapsed = 0;
      _nextBlinkTime = 2.0 + Math.random() * 5.0;
    }
  }

  // ── Breath (Live2D param) ──────────────────────────────
  const breath = Math.sin(_breathTime * 1.2) * 0.5 + 0.5;
  setParam('ParamBreath', breath);

  // ── Head tracking ──────────────────────────────────────
  _trackX += (_mouseX - _trackX) * Math.min(dt * 4, 1);
  _trackY += (_mouseY - _trackY) * Math.min(dt * 4, 1);
  setParam('ParamAngleX', _trackX * 15);
  setParam('ParamAngleY', _trackY * 10);
  setParam('ParamAngleZ', _trackX * 3);

  // ── Breath micro-movement (parent element) ─────────────
  const breathX = Math.sin(_breathTime * 1.57) * 3;
  const breathY = Math.cos(_breathTime * 1.83) * 2;

  // ── Mouse proximity ────────────────────────────────────
  let proxX = 0, proxY = 0;
  if (_isNear) {
    const strength = Math.max(0, 1 - _proximityDist / 200);
    proxX = _proximityDx * strength * 8;
    proxY = _proximityDy * strength * 8;
  }

  // ── Combine + lerp ─────────────────────────────────────
  _targetX = breathX + proxX;
  _targetY = breathY + proxY;

  const lerpSpeed = _isNear ? 6.0 : 3.0;
  _parentX += (_targetX - _parentX) * Math.min(dt * lerpSpeed, 1);
  _parentY += (_targetY - _parentY) * Math.min(dt * lerpSpeed, 1);

  // Apply to PARENT element (doesn't conflict with canvas CSS effects)
  if (_parent) {
    _parent.style.transform = `translate(${_parentX.toFixed(2)}px, ${_parentY.toFixed(2)}px)`;
  }

  // ── Expression param interpolation ─────────────────────
  for (const [id, tgt] of Object.entries(_targetParams)) {
    const current = getParam(id);
    const speed = tgt.speed || LERP_SPEED_DEFAULT;
    const newVal = current + (tgt.value - current) * Math.min(dt * speed, 1);
    if (Math.abs(newVal - tgt.value) < 0.001) {
      setParam(id, tgt.value);
      delete _targetParams[id];
    } else {
      setParam(id, newVal);
    }
  }

  for (const [id, tgt] of Object.entries(_targetParts)) {
    setPartOpacity(id, tgt.opacity);
    delete _targetParts[id];
  }

  _animId = requestAnimationFrame(loop);
}

// ─── Public API ─────────────────────────────────────────────

export function init() {
  _destroyed = false;
  _canvas = document.getElementById('l2d-canvas');
  _parent = _canvas ? _canvas.parentElement : null;
  if (_parent) {
    _parent.style.position = _parent.style.position || 'relative';
    _parent.style.transition = 'none';
  }
  _lastTime = 0;
  _blinkElapsed = 0;
  _blinkPhase = 0;
  _nextBlinkTime = 1.5 + Math.random() * 3;
  _breathTime = Math.random() * 10;
  _targetParams = {};
  _targetParts = {};
  _parentX = 0;
  _parentY = 0;
  _targetX = 0;
  _targetY = 0;

  _animId = requestAnimationFrame(loop);

  window.addEventListener('mousemove', _onMouseMove);
  eventBus.on('pet:expression', setExpression);
  eventBus.on('pet:mouse-proximity', _onProximity);
  eventBus.on('pet:mouse-leave', _onMouseLeave);
  eventBus.on('pet:mouse-enter-near', _onMouseEnterNear);
  eventBus.on('pet:mouse-leave-near', _onMouseLeaveNear);

  later(() => applyCssEffect('neutral'), 500);

  return true;
}

export function destroy() {
  _destroyed = true;
  if (_animId) { cancelAnimationFrame(_animId); _animId = null; }
  window.removeEventListener('mousemove', _onMouseMove);
  eventBus.off('pet:expression', setExpression);
  eventBus.off('pet:mouse-proximity', _onProximity);
  eventBus.off('pet:mouse-leave', _onMouseLeave);
  eventBus.off('pet:mouse-enter-near', _onMouseEnterNear);
  eventBus.off('pet:mouse-leave-near', _onMouseLeaveNear);
  clearCssEffect();
  if (_parent) {
    _parent.style.transform = '';
  }
  if (_overlayEl && _overlayEl.parentElement) {
    _overlayEl.parentElement.removeChild(_overlayEl);
    _overlayEl = null;
  }
  _canvas = null;
  _parent = null;
}

// ─── Event handlers ─────────────────────────────────────────

function _onMouseMove(e) {
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  _mouseX = (e.clientX - cx) / cx;
  _mouseY = ((e.clientY - cy) / cy) * 0.5;
}

function _onProximity(data) {
  _proximityDist = data.distance;
  _proximityDx = data.dx;
  _proximityDy = data.dy;
  _isNear = data.near;
  _isVeryNear = data.veryNear;
}

function _onMouseLeave() {
  _isNear = false;
  _isVeryNear = false;
  _proximityDist = 9999;
}

function _onMouseEnterNear() {
  setExpression('shy');
}

function _onMouseLeaveNear() {
  setExpression('neutral');
}

// ─── Expression API ─────────────────────────────────────────

export function setExpression(name) {
  const expr = EXPRESSIONS[name];
  if (!expr) return;

  for (const [id, value] of Object.entries(EXPRESSIONS.neutral.params)) {
    _targetParams[id] = { value, speed: LERP_SPEED_DEFAULT };
  }
  for (const [id, value] of Object.entries(expr.params)) {
    _targetParams[id] = { value, speed: LERP_SPEED_DEFAULT };
  }
  for (const [id, opacity] of Object.entries(expr.parts)) {
    _targetParts[id] = { opacity, speed: 4.0 };
  }

  if (expr.css) {
    applyCssEffect(expr.css);
  }
  if (expr.triggerBlink) {
    triggerBlink();
  }

  if (_cssEffectTimer) clearTimeout(_cssEffectTimer);
  if (name !== 'neutral') {
    _cssEffectTimer = setTimeout(() => {
      applyCssEffect('neutral');
      _cssEffectTimer = null;
    }, 3000);
  }
}

export function setParamSmooth(id, value, speed = LERP_SPEED_DEFAULT) {
  _targetParams[id] = { value, speed };
}

export function setPart(id, show) {
  setPartOpacity(id, show ? 1 : 0);
}

export function triggerBlink() {
  _blinkPhase = 1;
  _blinkElapsed = 0;
}

function later(fn, ms) {
  return setTimeout(fn, ms);
}
