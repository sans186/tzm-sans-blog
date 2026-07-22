/**
 * 桌宠交互 — 点击/双击/长按/滚轮/右键/鼠标靠近/悬浮检测
 *
 * 已移除拖拽移动功能。
 * 新增鼠标靠近反应和悬浮检测。
 */
import { setScale, getScale } from './l2dManager.js';
import { setExpression, triggerBlink } from './expressionController.js';
import eventBus from './eventBus.js';

// ─── State ──────────────────────────────────────────────────
let _canvas = null;
let _destroyed = false;

// Click chain
let _clickCount = 0;
let _clickTimer = null;
const CLICK_TIMEOUT = 500;
const DBL_CLICK_TIME = 300;

// Long press
let _pressTimer = null;
let _longPressTriggered = false;
const LONG_PRESS_TIME = 1000;

// Last click for dblclick
let _lastClickTime = 0;
let _lastClickX = 0;
let _lastClickY = 0;

// Mouse proximity
let _mouseX = 0;
let _mouseY = 0;
let _mouseNear = false;
let _mouseVeryNear = false;
let _hoverTimer = null;
let _hoverTriggered = false;
const NEAR_DIST = 200;
const VERY_NEAR_DIST = 80;
const HOVER_TIME = 800;

// ─── Helpers ────────────────────────────────────────────────

function getCanvasCenter() {
  const rect = _canvas.getBoundingClientRect();
  return {
    cx: rect.left + rect.width / 2,
    cy: rect.top + rect.height / 2,
  };
}

function distToCanvas(mx, my) {
  const { cx, cy } = getCanvasCenter();
  return Math.sqrt((mx - cx) ** 2 + (my - cy) ** 2);
}

function dirFromCanvas(mx, my) {
  const { cx, cy } = getCanvasCenter();
  const dx = mx - cx;
  const dy = my - cy;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 1) return { dx: 0, dy: -1 };
  return { dx: -dx / d, dy: -dy / d };
}

// ─── Expressions ────────────────────────────────────────────
const CLICK_EXPRESSIONS = ['smile', 'happy', 'surprised'];
function randomExpression() {
  return CLICK_EXPRESSIONS[Math.floor(Math.random() * CLICK_EXPRESSIONS.length)];
}

let _expressionTimer = null;
function showTemporaryExpression(name, durationMs = 2000) {
  setExpression(name);
  if (_expressionTimer) clearTimeout(_expressionTimer);
  _expressionTimer = setTimeout(() => setExpression('neutral'), durationMs);
}

// ─── Handlers ───────────────────────────────────────────────

function onPointerDown(e) {
  if (_destroyed) return;

  _longPressTriggered = false;

  _pressTimer = setTimeout(() => {
    _longPressTriggered = true;
    setExpression('shy');
    eventBus.emit('pet:interaction', { type: 'longpress' });
    eventBus.emit('pet:longpress', {});
  }, LONG_PRESS_TIME);
}

function onPointerMove(e) {
  // No drag — mouse tracking is handled globally
}

function onPointerUp(e) {
  if (_destroyed) return;

  if (e.button !== 0) {
    if (_pressTimer) { clearTimeout(_pressTimer); _pressTimer = null; }
    return;
  }

  if (_pressTimer) { clearTimeout(_pressTimer); _pressTimer = null; }

  if (_longPressTriggered) return;

  // Click detection
  const now = Date.now();
  const timeSinceLastClick = now - _lastClickTime;
  const closeToLast = Math.abs(e.clientX - _lastClickX) < 10 &&
                      Math.abs(e.clientY - _lastClickY) < 10;

  _lastClickX = e.clientX;
  _lastClickY = e.clientY;

  // Double-click
  if (timeSinceLastClick < DBL_CLICK_TIME && closeToLast) {
    _lastClickTime = 0;
    if (_clickTimer) { clearTimeout(_clickTimer); _clickTimer = null; }
    _clickCount = 0;
    eventBus.emit('pet:interaction', { type: 'dblclick' });
    return;
  }

  _lastClickTime = now;
  _clickCount++;
  triggerBlink();

  if (_clickTimer) clearTimeout(_clickTimer);

  _clickTimer = setTimeout(() => {
    let eventType;
    if (_clickCount >= 5) eventType = 'click_5plus';
    else if (_clickCount === 4) eventType = 'click_4';
    else if (_clickCount === 3) eventType = 'click_3';
    else if (_clickCount === 2) eventType = 'click_2';
    else eventType = 'click_1';

    eventBus.emit('pet:interaction', { type: eventType, count: _clickCount });
    eventBus.emit('pet:click', { count: _clickCount });

    if (_clickCount === 1) {
      showTemporaryExpression(randomExpression());
    } else if (_clickCount >= 3 && _clickCount < 5) {
      setExpression('surprised');
    } else if (_clickCount >= 5) {
      setExpression('speechless');
    }

    _clickCount = 0;
    _clickTimer = null;
  }, CLICK_TIMEOUT);
}

function onPointerLeave(e) {
  if (_pressTimer) { clearTimeout(_pressTimer); _pressTimer = null; }
}

function onContextMenu(e) {
  if (_destroyed) return;
  e.preventDefault();
  eventBus.emit('pet:interaction', { type: 'rightclick' });
}

function onWheel(e) {
  if (_destroyed) return;
  e.preventDefault();

  const current = getScale();
  const delta = e.deltaY > 0 ? -0.05 : 0.05;
  const newScale = current + delta;
  setScale(newScale);
  eventBus.emit('pet:interaction', { type: 'wheel', scale: newScale });
}

// ─── Mouse proximity (global) ───────────────────────────────

function onGlobalMouseMove(e) {
  if (_destroyed || !_canvas) return;
  _mouseX = e.clientX;
  _mouseY = e.clientY;

  const dist = distToCanvas(e.clientX, e.clientY);
  const { dx, dy } = dirFromCanvas(e.clientX, e.clientY);

  const wasNear = _mouseNear;
  const wasVeryNear = _mouseVeryNear;

  _mouseNear = dist < NEAR_DIST;
  _mouseVeryNear = dist < VERY_NEAR_DIST;

  // Emit proximity data for expressionController
  eventBus.emit('pet:mouse-proximity', {
    distance: dist,
    dx,
    dy,
    near: _mouseNear,
    veryNear: _mouseVeryNear,
  });

  // Hover detection
  if (_mouseNear && !wasNear) {
    _hoverTriggered = false;
    if (_hoverTimer) clearTimeout(_hoverTimer);
    _hoverTimer = setTimeout(() => {
      if (_mouseNear && !_hoverTriggered) {
        _hoverTriggered = true;
        eventBus.emit('pet:hover', {});
      }
    }, HOVER_TIME);
  }

  if (!_mouseNear && wasNear) {
    // Mouse left proximity
    if (_hoverTimer) clearTimeout(_hoverTimer);
    _hoverTimer = null;
    eventBus.emit('pet:mouse-leave', {});
  }

  // Hover expression
  if (_mouseVeryNear && !wasVeryNear) {
    eventBus.emit('pet:mouse-enter-near', {});
  }
  if (!_mouseVeryNear && wasVeryNear) {
    eventBus.emit('pet:mouse-leave-near', {});
  }
}

// ─── Public API ─────────────────────────────────────────────

export function init(canvas) {
  _canvas = canvas;
  _destroyed = false;
  _clickCount = 0;
  _mouseNear = false;
  _mouseVeryNear = false;
  _hoverTriggered = false;

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('contextmenu', onContextMenu);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  window.addEventListener('mousemove', onGlobalMouseMove, { passive: true });
}

export function destroy() {
  _destroyed = true;
  if (_canvas) {
    _canvas.removeEventListener('pointerdown', onPointerDown);
    _canvas.removeEventListener('pointermove', onPointerMove);
    _canvas.removeEventListener('pointerup', onPointerUp);
    _canvas.removeEventListener('pointerleave', onPointerLeave);
    _canvas.removeEventListener('contextmenu', onContextMenu);
    _canvas.removeEventListener('wheel', onWheel, { passive: false });
    _canvas = null;
  }
  window.removeEventListener('mousemove', onGlobalMouseMove);
  if (_clickTimer) clearTimeout(_clickTimer);
  if (_pressTimer) clearTimeout(_pressTimer);
  if (_expressionTimer) clearTimeout(_expressionTimer);
  if (_hoverTimer) clearTimeout(_hoverTimer);
}
