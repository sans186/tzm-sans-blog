/**
 * 桌宠交互 — 点击/双击/长按/拖拽/滚轮
 * Track A — Phase 5
 */
import { setTranslate, setScale } from './l2dManager.js';
import { setExpression, triggerBlink } from './expressionController.js';
import eventBus from './eventBus.js';

// ─── State ──────────────────────────────────────────────────
let _canvas = null;
let _destroyed = false;

// Click chain
let _clickCount = 0;
let _clickTimer = null;
const CLICK_TIMEOUT = 500; // ms between clicks to chain
const DBL_CLICK_TIME = 300;

// Long press
let _pressTimer = null;
let _longPressTriggered = false;
const LONG_PRESS_TIME = 1000;

// Drag
let _dragging = false;
let _dragStartX = 0;
let _dragStartY = 0;
let _dragCurrentX = 0;
let _dragCurrentY = 0;
let _dragCount = 0;          // how many times dragged
let _dragSuccessful = false; // stay after second drag
let _scale = 1.0;

// Last click time for dblclick detection
let _lastClickTime = 0;
let _lastClickX = 0;
let _lastClickY = 0;

// ─── Random expressions for click ───────────────────────────
const CLICK_EXPRESSIONS = ['smile', 'happy', 'surprised'];
function randomExpression() {
  return CLICK_EXPRESSIONS[Math.floor(Math.random() * CLICK_EXPRESSIONS.length)];
}

// Reset expression after a delay
let _expressionTimer = null;
function showTemporaryExpression(name, durationMs = 2000) {
  setExpression(name);
  if (_expressionTimer) clearTimeout(_expressionTimer);
  _expressionTimer = setTimeout(() => setExpression('neutral'), durationMs);
}

// ─── Event Handlers ─────────────────────────────────────────

function onMouseDown(e) {
  if (_destroyed) return;

  _dragging = true;
  _dragStartX = e.clientX;
  _dragStartY = e.clientY;
  _dragCurrentX = _dragStartX;
  _dragCurrentY = _dragStartY;
  _longPressTriggered = false;

  // Start long press timer
  _pressTimer = setTimeout(() => {
    _longPressTriggered = true;
    _dragging = false;
    // Long press: blush + shy
    setExpression('shy');
    eventBus.emit('pet:interaction', { type: 'longpress' });
  }, LONG_PRESS_TIME);
}

function onMouseMove(e) {
  if (!_dragging || _destroyed) return;

  const dx = e.clientX - _dragStartX;
  const dy = e.clientY - _dragStartY;

  if (!_longPressTriggered && (Math.abs(dx) > 5 || Math.abs(dy) > 5)) {
    // Actually dragging — cancel long press
    if (_pressTimer) { clearTimeout(_pressTimer); _pressTimer = null; }
    _dragCurrentX = e.clientX;
    _dragCurrentY = e.clientY;
    setTranslate(_dragCurrentX - _dragStartX, _dragCurrentY - _dragStartY);
  }
}

function onMouseUp(e) {
  if (_destroyed) return;

  if (_pressTimer) { clearTimeout(_pressTimer); _pressTimer = null; }

  if (_longPressTriggered) {
    _dragging = false;
    return;
  }

  const dx = Math.abs(e.clientX - _dragStartX);
  const dy = Math.abs(e.clientY - _dragStartY);
  const wasDragging = _dragging && (dx > 5 || dy > 5);

  if (wasDragging) {
    // Drag ended
    _dragCount++;
    if (_dragCount === 1) {
      // First drag: snap back
      setTranslate(0, 0);
      _dragSuccessful = false;
      eventBus.emit('pet:interaction', { type: 'drag', count: 1 });
    } else {
      // Second+ drag: stay at position
      _dragSuccessful = true;
      eventBus.emit('pet:interaction', { type: 'drag', count: _dragCount });
    }
    _dragging = false;
    return;
  }

  // Click — check for double-click
  const now = Date.now();
  const timeSinceLastClick = now - _lastClickTime;
  const closeToLast = Math.abs(e.clientX - _lastClickX) < 10 &&
                      Math.abs(e.clientY - _lastClickY) < 10;

  _lastClickX = e.clientX;
  _lastClickY = e.clientY;

  if (timeSinceLastClick < DBL_CLICK_TIME && closeToLast) {
    // Double click!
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

  // Handle click chain
  if (_clickTimer) clearTimeout(_clickTimer);

  _clickTimer = setTimeout(() => {
    // Fire click chain event
    let eventType = 'click';
    if (_clickCount >= 5) {
      eventType = 'click_5plus';
    } else if (_clickCount === 4) {
      eventType = 'click_4';
    } else if (_clickCount === 3) {
      eventType = 'click_3';
    } else if (_clickCount === 2) {
      eventType = 'click_2';
    } else {
      eventType = 'click_1';
    }

    eventBus.emit('pet:interaction', { type: eventType, count: _clickCount });

    // Visual feedback
    if (_clickCount === 1) {
      showTemporaryExpression(randomExpression());
    } else if (_clickCount === 2) {
      const expr = CLICK_EXPRESSIONS.filter(e => e !== randomExpression());
      showTemporaryExpression(expr[0] || 'surprised');
    } else if (_clickCount === 3) {
      setExpression('angry');
    } else if (_clickCount >= 5) {
      setExpression('speechless');
    }

    _clickCount = 0;
    _clickTimer = null;
  }, CLICK_TIMEOUT);

  _dragging = false;
}

function onMouseLeave() {
  if (_dragging) {
    // Cancel drag if mouse leaves canvas
    if (!_dragSuccessful && _dragCount < 2) {
      setTranslate(0, 0);
    }
    _dragging = false;
  }
  if (_pressTimer) { clearTimeout(_pressTimer); _pressTimer = null; }
}

function onWheel(e) {
  if (_destroyed) return;
  e.preventDefault();

  const delta = e.deltaY > 0 ? -0.05 : 0.05;
  _scale = Math.max(0.7, Math.min(1.3, _scale + delta));
  setScale(_scale);
  eventBus.emit('pet:interaction', { type: 'wheel', scale: _scale });
}

// ─── Public API ─────────────────────────────────────────────

export function init(canvas) {
  _canvas = canvas;
  _destroyed = false;
  _clickCount = 0;
  _dragCount = 0;
  _dragSuccessful = false;
  _scale = 1.0;

  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('mouseleave', onMouseLeave);
  canvas.addEventListener('wheel', onWheel, { passive: false });

  // Touch support
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const t = e.touches[0];
    onMouseDown({ clientX: t.clientX, clientY: t.clientY, preventDefault: () => {} });
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const t = e.touches[0];
    onMouseMove({ clientX: t.clientX, clientY: t.clientY });
  }, { passive: false });
  canvas.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0];
    onMouseUp({ clientX: t.clientX, clientY: t.clientY, preventDefault: () => {} });
  });
}

export function destroy() {
  _destroyed = true;
  if (_canvas) {
    _canvas.removeEventListener('mousedown', onMouseDown);
    _canvas.removeEventListener('mousemove', onMouseMove);
    _canvas.removeEventListener('mouseup', onMouseUp);
    _canvas.removeEventListener('mouseleave', onMouseLeave);
    _canvas.removeEventListener('wheel', onWheel);
    _canvas = null;
  }
  if (_clickTimer) clearTimeout(_clickTimer);
  if (_pressTimer) clearTimeout(_pressTimer);
  if (_expressionTimer) clearTimeout(_expressionTimer);
}
