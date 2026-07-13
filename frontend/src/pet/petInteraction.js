/**
 * 桌宠交互 — 点击/双击/长按/全屏拖拽/滚轮/右键
 * Track A — Phase 5
 *
 * 拖拽移动整个 Canvas 元素（全屏范围），位置存 localStorage。
 */
import { setTranslate, setScale, getScale } from './l2dManager.js';
import { setExpression, triggerBlink } from './expressionController.js';
import eventBus from './eventBus.js';

// ─── State ──────────────────────────────────────────────────
let _canvas = null;
let _destroyed = false;

// Canvas screen position
let _homeX, _homeY;       // "home" position (bounce-back target)
let _canvasLeft, _canvasTop;

// Click chain
let _clickCount = 0;
let _clickTimer = null;
const CLICK_TIMEOUT = 500;
const DBL_CLICK_TIME = 300;

// Long press
let _pressTimer = null;
let _longPressTriggered = false;
const LONG_PRESS_TIME = 1000;

// Drag
let _dragging = false;
let _dragStartX = 0;
let _dragStartY = 0;
let _dragStartLeft = 0;
let _dragStartTop = 0;
let _dragCount = 0;
let _dragSuccessful = false;

// Last click for dblclick
let _lastClickTime = 0;
let _lastClickX = 0;
let _lastClickY = 0;

// ─── Position helpers ────────────────────────────────────────
const STORAGE_KEY = 'pet-position';

function defaultPosition() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  return { left: w - 216, top: h - 360 };  // 16px from right, 80px from bottom
}

function loadPosition() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved.left === 'number' && typeof saved.top === 'number') {
      // Clamp to screen
      const w = window.innerWidth;
      const h = window.innerHeight;
      return {
        left: Math.max(-100, Math.min(w - 60, saved.left)),
        top: Math.max(-100, Math.min(h - 60, saved.top)),
      };
    }
  } catch (e) { /* ignore */ }
  return defaultPosition();
}

function savePosition(left, top) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ left, top }));
  } catch (e) { /* ignore */ }
}

function applyPosition(left, top, transition) {
  _canvasLeft = left;
  _canvasTop = top;
  if (transition) {
    _canvas.style.transition = 'left 0.4s ease, top 0.4s ease';
    setTimeout(() => { _canvas.style.transition = ''; }, 400);
  }
  _canvas.style.left = left + 'px';
  _canvas.style.top = top + 'px';
  _canvas.style.right = 'auto';
  _canvas.style.bottom = 'auto';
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

  _dragging = true;
  _dragStartX = e.clientX;
  _dragStartY = e.clientY;
  _dragStartLeft = _canvasLeft;
  _dragStartTop = _canvasTop;
  _longPressTriggered = false;

  _pressTimer = setTimeout(() => {
    _longPressTriggered = true;
    _dragging = false;
    setExpression('shy');
    eventBus.emit('pet:interaction', { type: 'longpress' });
  }, LONG_PRESS_TIME);
}

function onPointerMove(e) {
  if (!_dragging || _destroyed) return;

  const dx = e.clientX - _dragStartX;
  const dy = e.clientY - _dragStartY;

  if (!_longPressTriggered && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
    if (_pressTimer) { clearTimeout(_pressTimer); _pressTimer = null; }
    applyPosition(_dragStartLeft + dx, _dragStartTop + dy, false);
  }
}

function onPointerUp(e) {
  if (_destroyed) return;

  // 非左键不触发点击逻辑（右键走 contextmenu，中键忽略）
  if (e.button !== 0) {
    _dragging = false;
    if (_pressTimer) { clearTimeout(_pressTimer); _pressTimer = null; }
    return;
  }

  if (_pressTimer) { clearTimeout(_pressTimer); _pressTimer = null; }

  if (_longPressTriggered) {
    _dragging = false;
    return;
  }

  const dx = Math.abs(e.clientX - _dragStartX);
  const dy = Math.abs(e.clientY - _dragStartY);
  const wasDragging = _dragging && (dx > 5 || dy > 5);

  if (wasDragging) {
    _dragCount++;
    if (_dragCount === 1) {
      // First drag: bounce back
      applyPosition(_homeX, _homeY, true);
      _dragSuccessful = false;
      eventBus.emit('pet:interaction', { type: 'drag', count: 1 });
    } else {
      // Subsequent drags: stay at new position
      _dragSuccessful = true;
      _homeX = _canvasLeft;
      _homeY = _canvasTop;
      savePosition(_canvasLeft, _canvasTop);
      eventBus.emit('pet:interaction', { type: 'drag', count: _dragCount });
    }
    _dragging = false;
    return;
  }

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
    _dragging = false;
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

  _dragging = false;
}

function onPointerLeave(e) {
  if (_dragging) {
    if (!_dragSuccessful && _dragCount < 2) {
      applyPosition(_homeX, _homeY, true);
    }
    _dragging = false;
  }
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

// ─── Public API ─────────────────────────────────────────────

export function init(canvas) {
  _canvas = canvas;
  _destroyed = false;
  _clickCount = 0;
  _dragCount = 0;
  _dragSuccessful = false;

  // Load saved position or default (bottom-right)
  const pos = loadPosition();
  _homeX = pos.left;
  _homeY = pos.top;
  applyPosition(_homeX, _homeY, false);

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointerleave', onPointerLeave);
  canvas.addEventListener('contextmenu', onContextMenu);
  canvas.addEventListener('wheel', onWheel, { passive: false });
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
  if (_clickTimer) clearTimeout(_clickTimer);
  if (_pressTimer) clearTimeout(_pressTimer);
  if (_expressionTimer) clearTimeout(_expressionTimer);
}
