/**
 * 流星特效 — DOM-based ESM module (dark mode only)
 * init() / destroy()
 *
 * Uses Web Animations API. Mutually exclusive with weather.
 * SessionStorage persistence for trigger state.
 */

const STORAGE_KEY_METEOR = 'meteor_active';
const STORAGE_KEY_METEOR_END = 'meteor_end';

let container;
let meteorTimer;
let meteorActive = false;
let meteorEndTime = 0;
let styleEl;

function readConfig() {
  const style = getComputedStyle(document.documentElement);
  const get = (name, fallback) => {
    const val = style.getPropertyValue(name).trim();
    return val ? parseFloat(val) : fallback;
  };

  return {
    density: get('--meteor-density', 2),
    interval: get('--meteor-interval', 10),
    speed: get('--meteor-speed', 4),
    trailLength: get('--meteor-trail-length', 280),
    headWidth: get('--meteor-head-width', 16),
    headHeight: get('--meteor-head-height', 4),
    angleMin: get('--meteor-angle-min', 15),
    angleMax: get('--meteor-angle-max', 35),
    glowColor: style.getPropertyValue('--meteor-glow-color').trim() || '180 210 255',
    sessionDuration: get('--meteor-session-duration', 600),
  };
}

function injectStyles() {
  if (document.getElementById('meteor-styles')) return;
  styleEl = document.createElement('style');
  styleEl.id = 'meteor-styles';
  styleEl.textContent = `
    #meteor-container {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 9;
    }
    .meteor {
      position: absolute;
      pointer-events: none;
      will-change: transform, opacity;
    }
    .meteor-head {
      position: absolute;
      right: 0;
      left: auto;
      top: 50%;
      transform: translateY(-50%);
      width: var(--mh-width, 16px);
      height: var(--mh-height, 4px);
      background: #fff;
      border-radius: 50%;
      box-shadow: 0 0 30px 10px rgba(var(--mh-glow), 0.9),
                  0 0 60px 18px rgba(var(--mh-glow), 0.6);
    }
    .meteor-tail {
      position: absolute;
      right: var(--mh-width, 16px);
      left: auto;
      top: 50%;
      transform: translateY(-50%);
      width: calc(100% - var(--mh-width, 16px));
      height: 3px;
      background: linear-gradient(to left,
        rgba(255,255,255,0.95),
        rgba(var(--mh-glow), 0.4),
        transparent);
      border-radius: 0 50% 50% 0;
    }
  `;
  document.head.appendChild(styleEl);
}

function removeStyles() {
  if (styleEl && styleEl.parentNode) {
    styleEl.parentNode.removeChild(styleEl);
    styleEl = null;
  }
}

function createMeteor() {
  if (!meteorActive) return;
  if (document.hidden) return;

  const cfg = readConfig();

  const el = document.createElement('div');
  el.className = 'meteor';
  el.innerHTML = '<div class="meteor-head"></div><div class="meteor-tail"></div>';

  el.style.setProperty('--mh-width', cfg.headWidth + 'px');
  el.style.setProperty('--mh-height', cfg.headHeight + 'px');
  el.style.setProperty('--mh-glow', cfg.glowColor);

  const startX = Math.random() * window.innerWidth * 0.6;
  const startY = Math.random() * window.innerHeight * 0.25;
  const angle = cfg.angleMin + Math.random() * (cfg.angleMax - cfg.angleMin);
  const distance = window.innerHeight * (0.5 + Math.random() * 0.4);

  el.style.left = startX + 'px';
  el.style.top = startY + 'px';
  el.style.width = cfg.trailLength + 'px';
  el.style.height = '2px';
  el.style.transformOrigin = '100% 0';
  el.style.opacity = '0';

  container.appendChild(el);

  const animation = el.animate(
    [
      { opacity: 0, transform: `rotate(${angle}deg) translate(0, 0)`, offset: 0 },
      { opacity: 0.9, offset: 0.08 },
      { opacity: 0.7, offset: 0.4 },
      { opacity: 0, transform: `rotate(${angle}deg) translate(${distance}px, 0)`, offset: 1 },
    ],
    {
      duration: cfg.speed * 1000,
      easing: 'ease-out',
      fill: 'forwards',
    }
  );

  animation.onfinish = () => el.remove();
}

function decideMeteor() {
  // Check sessionStorage first (survives page navigation)
  const storedActive = sessionStorage.getItem(STORAGE_KEY_METEOR);
  const storedEnd = sessionStorage.getItem(STORAGE_KEY_METEOR_END);

  if (storedActive === 'true' && storedEnd) {
    const end = parseInt(storedEnd);
    if (Date.now() < end) return true;
    sessionStorage.removeItem(STORAGE_KEY_METEOR);
    sessionStorage.removeItem(STORAGE_KEY_METEOR_END);
    return false;
  }
  if (storedActive === 'false') return false;

  // First visit or expired: roll probability
  const cfg = readConfig();
  const triggered = Math.random() < 0.25;

  if (triggered) {
    const duration = cfg.sessionDuration * 1000;
    const endTime = Date.now() + duration;
    sessionStorage.setItem(STORAGE_KEY_METEOR, 'true');
    sessionStorage.setItem(STORAGE_KEY_METEOR_END, endTime.toString());
    return true;
  }

  sessionStorage.setItem(STORAGE_KEY_METEOR, 'false');
  return false;
}

function scheduleNext() {
  if (!meteorActive) return;
  const cfg = readConfig();
  const interval = Math.max(1200, (cfg.interval * 1000) / cfg.density);
  meteorTimer = setTimeout(() => {
    createMeteor();
    scheduleNext();
  }, interval);
}

export function init() {
  if (meteorActive) return;

  // Check if weather is running — mutually exclusive
  if (sessionStorage.getItem('weather_active') === 'true') return;

  if (!decideMeteor()) return;

  meteorActive = true;

  if (!container) {
    container = document.createElement('div');
    container.id = 'meteor-container';
    document.body.appendChild(container);
  }

  injectStyles();

  // Notify pet of meteor shower
  window.dispatchEvent(new CustomEvent('pet:weather-start', {
    detail: { type: 'meteor' }
  }));

  // Initial burst
  const burstCount = 3;
  for (let i = 0; i < burstCount; i++) {
    setTimeout(createMeteor, i * 500);
  }

  scheduleNext();
}

export function destroy() {
  meteorActive = false;

  if (meteorTimer) {
    clearTimeout(meteorTimer);
    meteorTimer = null;
  }

  if (container && container.parentNode) {
    container.parentNode.removeChild(container);
    container = null;
  }

  removeStyles();

  sessionStorage.removeItem(STORAGE_KEY_METEOR);
  sessionStorage.removeItem(STORAGE_KEY_METEOR_END);
}

export function isActive() {
  return meteorActive;
}

export function setEnabled(enabled) {
  if (enabled && !meteorActive) {
    init();
  } else if (!enabled && meteorActive) {
    destroy();
  }
}
