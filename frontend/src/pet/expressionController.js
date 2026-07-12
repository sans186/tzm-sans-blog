/**
 * 桌宠表情控制器 — Part 切换 + 参数插值 + 眨眼/呼吸/鼠标追踪
 * Track A — Phase 5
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

// ─── Preset expressions ─────────────────────────────────────
export const EXPRESSIONS = {
  smile: {
    params: {
      ParamEyeLSmile: 0.8,
      ParamEyeRSmile: 0.8,
      ParamMouthForm: 0.7,
    },
    parts: {},
  },
  happy: {
    params: {
      ParamEyeLSmile: 1.0,
      ParamEyeRSmile: 1.0,
      ParamMouthForm: 1.0,
      ParamMouthOpen: 0.5,
      ParamBrowLY: 0.3,
      ParamBrowRY: 0.3,
    },
    parts: { Part6: 1.0 },  // 星星眼
  },
  angry: {
    params: {
      ParamEyeLSmile: 0,
      ParamEyeRSmile: 0,
      ParamMouthForm: -0.6,
      ParamExpressionX1: 0.8,
      ParamExpressionX2: 0.6,
      ParamBrowLForm: 0.6,
      ParamBrowRForm: 0.6,
      ParamBrowLY: -0.4,
      ParamBrowRY: -0.4,
    },
    parts: { Part4: 1.0 },
  },
  sad: {
    params: {
      ParamMouthForm: -0.5,
      ParamBrowLY: -0.6,
      ParamBrowRY: -0.6,
      ParamEyeLSmile: 0,
      ParamEyeRSmile: 0,
      ParamBrowLForm: 0.3,
      ParamBrowRForm: 0.3,
    },
    parts: {},
  },
  surprised: {
    params: {
      ParamMouthOpen: 1.0,
      ParamEyeLOpen: 1.2,
      ParamEyeROpen: 1.2,
      ParamBrowLY: 0.5,
      ParamBrowRY: 0.5,
      ParamMouthForm: 0.2,
    },
    parts: {},
  },
  speechless: {
    params: {
      ParamMouthForm: 0,
      ParamBrowLY: 0.2,
      ParamBrowRY: 0.2,
      ParamEyeLSmile: 0,
      ParamEyeRSmile: 0,
    },
    parts: { Part5: 1.0 },
  },
  shy: {
    params: {
      ParamMouthForm: 0.3,
      ParamEyeLSmile: 0.4,
      ParamEyeRSmile: 0.4,
      ParamBrowLY: -0.2,
      ParamBrowRY: -0.2,
    },
    parts: { Part8: 1.0 },
  },
  neutral: {
    params: {
      ParamEyeLSmile: 0,
      ParamEyeRSmile: 0,
      ParamMouthForm: 0,
      ParamMouthOpen: 0,
      ParamBrowLY: 0,
      ParamBrowRY: 0,
      ParamBrowLForm: 0,
      ParamBrowRForm: 0,
      ParamExpressionX1: 0,
      ParamExpressionX2: 0,
    },
    parts: { Part4: 0, Part5: 0, Part6: 0, Part7: 0, Part8: 0, Part9: 0 },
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

  return true;
}

export function destroy() {
  _destroyed = true;
  if (_animId) { cancelAnimationFrame(_animId); _animId = null; }
  window.removeEventListener('mousemove', _onMouseMove);
  eventBus.off('pet:expression', setExpression);
}

function _onMouseMove(e) {
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  _mouseX = ((e.clientX - cx) / cx);       // -1..1
  _mouseY = ((e.clientY - cy) / cy) * 0.5; // -0.5..0.5
}

/** 设置预设表情（平滑过渡）*/
export function setExpression(name) {
  const expr = EXPRESSIONS[name];
  if (!expr) return;

  for (const [id, value] of Object.entries(expr.params)) {
    _targetParams[id] = { value, speed: LERP_SPEED_DEFAULT };
  }
  for (const [id, opacity] of Object.entries(expr.parts)) {
    _targetParts[id] = { opacity, speed: 4.0 };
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
