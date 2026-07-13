/**
 * 表情控制器 — 基于 Live2D 参数操纵（cat 模型不支持标准 Expression）
 *
 * cat.model3.json 的 Groups 中:
 *   - EyeBlink: ParamEyeLOpen, ParamEyeROpen (支持眨眼)
 *   - LipSync: 空 (不支持嘴型同步)
 *   - 无 Expressions 字段
 *
 * 通过操纵以下参数实现情绪表达:
 *   开心: 快速眨眼 + canvas scale(1.05)
 *   生气: 眼睛微闭 + canvas rotate(-2deg)
 *   惊讶: 眼睛张大 + canvas scale(1.1)
 *   困倦: 半闭眼 + canvas translateY(5px)
 *   害羞: 快速眨眼 + 红色 overlay
 */
import { getParam, setParam, setPartOpacity } from './l2dManager.js';
import eventBus from './eventBus.js';

// ─── State ──────────────────────────────────────────────────
let _animId = null;
let _destroyed = false;

// Blink
let _blinkTimer = 0;
let _blinkInterval = 4.0;       // seconds between blinks
let _blinkDuration = 0.15;      // seconds per blink (close+open)
let _blinkPhase = 0;            // 0=idle, 1=closing, 2=opening
let _blinkElapsed = 0;
let _nextBlinkTime = 2.0;

// Breath
let _breathTime = 0;

// Mouse tracking interpolation
let _mouseX = 0;   // -1..1
let _mouseY = 0;   // -1..1
let _trackX = 0;   // current interpolated
let _trackY = 0;

// Expression interpolation targets
let _targetParams = {};   // { ParamName: { value, speed } }
let _targetParts = {};    // { PartId: { opacity, speed } }

// dt (seconds per frame)
let _lastTime = 0;
const LERP_SPEED_DEFAULT = 6.0;  // default lerp speed

// CSS expression effects
let _cssEffectTimer = null;
let _currentCssEffect = null;

// ─── CSS 辅助效果 ──────────────────────────────────────────

const CSS_EFFECTS = {
  happy:    { transform: 'scale(1.05)', filter: 'brightness(1.1)', transition: '0.3s ease' },
  angry:    { transform: 'rotate(-2deg)', filter: 'brightness(0.95)', transition: '0.3s ease' },
  surprised:{ transform: 'scale(1.1)', filter: 'brightness(1.15)', transition: '0.25s ease' },
  sleepy:   { transform: 'translateY(5px)', filter: 'brightness(0.85)', transition: '0.5s ease' },
  shy:      { transform: 'scale(0.95)', filter: 'brightness(1.05) sepia(0.2) hue-rotate(-20deg)', transition: '0.3s ease' },
  neutral:  { transform: '', filter: '', transition: '0.4s ease' },
  sad:      { transform: 'translateY(3px) scale(0.97)', filter: 'brightness(0.9)', transition: '0.4s ease' },
  speechless:{ transform: 'scale(0.98)', filter: 'brightness(0.95)', transition: '0.3s ease' },
};

// Overlay div for blush effect
let _overlayEl = null;

function getOverlay() {
  if (_overlayEl) return _overlayEl;
  const canvas = document.getElementById('l2d-canvas');
  if (!canvas || !canvas.parentElement) return null;
  _overlayEl = document.createElement('div');
  _overlayEl.id = 'l2d-expression-overlay';
  _overlayEl.style.cssText = 'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;border-radius:12px;opacity:0;transition:opacity 0.3s ease;z-index:1;';
  canvas.parentElement.style.position = canvas.parentElement.style.position || 'relative';
  canvas.parentElement.appendChild(_overlayEl);
  return _overlayEl;
}

function applyCssEffect(name) {
  const canvas = document.getElementById('l2d-canvas');
  if (!canvas) return;

  const effect = CSS_EFFECTS[name] || CSS_EFFECTS.neutral;
  _currentCssEffect = name;

  // Apply transform/filter to canvas via style
  if (effect.transform !== undefined) canvas.style.transform = effect.transform;
  if (effect.filter !== undefined) canvas.style.filter = effect.filter;
  if (effect.transition) canvas.style.transition = effect.transition;

  // Blush overlay for shy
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
  _currentCssEffect = null;
}

// ─── Preset expressions ─────────────────────────────────────
// 该 cat 模型不包含 Expression 参数，采用 ParamEyeLOpen/ParamEyeROpen 参数操纵实现简易表情
export const EXPRESSIONS = {
  smile: {
    params: {
      ParamEyeLOpen: 0.9,
      ParamEyeROpen: 0.9,
    },
    parts: {},
    css: 'neutral',
  },
  happy: {
    params: {
      ParamEyeLOpen: 1.0,
      ParamEyeROpen: 1.0,
    },
    parts: { Part6: 1.0 },  // 星星眼
    css: 'happy',
    // 开心: 触发快速眨眼
    triggerBlink: true,
  },
  angry: {
    params: {
      ParamEyeLOpen: 0.5,
      ParamEyeROpen: 0.5,
    },
    parts: { Part4: 1.0 },
    css: 'angry',
  },
  sad: {
    params: {
      ParamEyeLOpen: 0.6,
      ParamEyeROpen: 0.6,
    },
    parts: {},
    css: 'sad',
  },
  surprised: {
    params: {
      ParamEyeLOpen: 1.2,
      ParamEyeROpen: 1.2,
    },
    parts: {},
    css: 'surprised',
  },
  speechless: {
    params: {
      ParamEyeLOpen: 0.85,
      ParamEyeROpen: 0.85,
    },
    parts: { Part5: 1.0 },
    css: 'speechless',
  },
  shy: {
    params: {
      ParamEyeLOpen: 0.75,
      ParamEyeROpen: 0.75,
    },
    parts: { Part8: 1.0 },
    css: 'shy',
    triggerBlink: true,
  },
  sleepy: {
    params: {
      ParamEyeLOpen: 0.5,
      ParamEyeROpen: 0.5,
    },
    parts: {},
    css: 'sleepy',
  },
  neutral: {
    params: {
      ParamEyeLOpen: 1.0,
      ParamEyeROpen: 1.0,
    },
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

  // Blink
  _breathTime += dt;
  _blinkElapsed += dt;

  if (_blinkPhase === 0) {
    // Idle — wait for next blink
    if (_blinkElapsed >= _nextBlinkTime) {
      _blinkPhase = 1;
      _blinkElapsed = 0;
    }
  } else if (_blinkPhase === 1) {
    // Closing
    const p = Math.min(1, _blinkElapsed / (_blinkDuration * 0.4));
    const v = 1 - p;
    setParam('ParamEyeLOpen', v);
    setParam('ParamEyeROpen', v);
    if (p >= 1) { _blinkPhase = 2; _blinkElapsed = 0; }
  } else if (_blinkPhase === 2) {
    // Opening
    const p = Math.min(1, _blinkElapsed / (_blinkDuration * 0.6));
    setParam('ParamEyeLOpen', p);
    setParam('ParamEyeROpen', p);
    if (p >= 1) {
      _blinkPhase = 0;
      _blinkElapsed = 0;
      _nextBlinkTime = 2.0 + Math.random() * 5.0;  // 2-7 seconds
    }
  }

  // Breath
  const breath = Math.sin(_breathTime * 1.2) * 0.5 + 0.5;
  setParam('ParamBreath', breath);

  // Mouse tracking — smooth lerp
  _trackX += (_mouseX - _trackX) * Math.min(dt * 4, 1);
  _trackY += (_mouseY - _trackY) * Math.min(dt * 4, 1);
  setParam('ParamAngleX', _trackX * 15);
  setParam('ParamAngleY', _trackY * 10);
  setParam('ParamAngleZ', _trackX * 3);

  // Expression param interpolation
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

  // Expression part — direct apply (parts snap for quick visual feedback)
  for (const [id, tgt] of Object.entries(_targetParts)) {
    setPartOpacity(id, tgt.opacity);
    delete _targetParts[id];
  }

  _animId = requestAnimationFrame(loop);
}

// ─── Public API ─────────────────────────────────────────────

export function init() {
  _destroyed = false;
  _lastTime = 0;
  _blinkTimer = 0;
  _blinkElapsed = 0;
  _blinkPhase = 0;
  _nextBlinkTime = 1.5 + Math.random() * 3;
  _breathTime = Math.random() * 10;
  _targetParams = {};
  _targetParts = {};
  _animId = requestAnimationFrame(loop);

  // Listen for mouse move for head tracking
  window.addEventListener('mousemove', _onMouseMove);
  eventBus.on('pet:expression', setExpression);

  // Init CSS effects neutral
  later(() => applyCssEffect('neutral'), 500);

  return true;
}

export function destroy() {
  _destroyed = true;
  if (_animId) { cancelAnimationFrame(_animId); _animId = null; }
  window.removeEventListener('mousemove', _onMouseMove);
  eventBus.off('pet:expression', setExpression);
  clearCssEffect();
  if (_overlayEl && _overlayEl.parentElement) {
    _overlayEl.parentElement.removeChild(_overlayEl);
    _overlayEl = null;
  }
}

function _onMouseMove(e) {
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  _mouseX = ((e.clientX - cx) / cx);       // -1..1
  _mouseY = ((e.clientY - cy) / cy) * 0.5; // -0.5..0.5
}

/** 设置预设表情（平滑过渡 + CSS 辅助效果）
 *  该 cat 模型不包含 Expression 参数，采用 ParamEyeLOpen/ParamEyeROpen 参数操纵实现简易表情 */
export function setExpression(name) {
  const expr = EXPRESSIONS[name];
  if (!expr) return;

  // Reset to neutral param targets first
  for (const [id, value] of Object.entries(EXPRESSIONS.neutral.params)) {
    _targetParams[id] = { value, speed: LERP_SPEED_DEFAULT };
  }

  // Override with expression params
  for (const [id, value] of Object.entries(expr.params)) {
    _targetParams[id] = { value, speed: LERP_SPEED_DEFAULT };
  }
  for (const [id, opacity] of Object.entries(expr.parts)) {
    _targetParts[id] = { opacity, speed: 4.0 };
  }

  // CSS auxiliary effect
  if (expr.css) {
    applyCssEffect(expr.css);
  }

  // Quick blink for happy/shy
  if (expr.triggerBlink) {
    triggerBlink();
  }

  // Auto-clear CSS effect after duration (default 3s)
  if (_cssEffectTimer) clearTimeout(_cssEffectTimer);
  if (name !== 'neutral') {
    _cssEffectTimer = setTimeout(() => {
      applyCssEffect('neutral');
      _cssEffectTimer = null;
    }, 3000);
  }
}

/** 设置单个参数（平滑过渡）*/
export function setParamSmooth(id, value, speed = LERP_SPEED_DEFAULT) {
  _targetParams[id] = { value, speed };
}

/** 设置单个 Part */
export function setPart(id, show) {
  setPartOpacity(id, show ? 1 : 0);
}

/** 触发眨眼（手动）*/
export function triggerBlink() {
  _blinkPhase = 1;
  _blinkElapsed = 0;
}

function later(fn, ms) {
  return setTimeout(fn, ms);
}
