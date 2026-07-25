/**
 * 雨雪天气特效 — Canvas-based ESM module
 * init() / destroy()
 *
 * Probability-based trigger, sessionStorage persistence, fade in/out.
 * Emits 'weather-state-change' events for sakura/meteor coordination.
 */

const STORAGE_KEY_TYPE = 'weather_type';
const STORAGE_KEY_END = 'weather_end';
const STORAGE_KEY_ACTIVE = 'weather_active';

let canvas, ctx, animId;
let weatherActive = false;
let weatherType = null; // 'rain' | 'snow'
let weatherEndTime = 0;
let particles = [];
let opacity = 0;
let targetOpacity = 0;
let fadeStartTime = 0;
const FADE_DURATION = 7000; // 7s fade in/out

function readConfig() {
  const style = getComputedStyle(document.documentElement);
  const get = (name, fallback) => {
    const val = style.getPropertyValue(name).trim();
    return val ? parseFloat(val) : fallback;
  };
  return {
    probability: get('--weather-probability', 0.25),
    durationMin: get('--weather-duration-min', 10),
    durationMax: get('--weather-duration-max', 30),
  };
}

function resize() {
  if (canvas) {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
}

// Rain particle
class RainDrop {
  constructor() { this.reset(true); }
  reset(initial) {
    this.size = 0.5 + Math.random() * 0.7;
    this.x = Math.random() * canvas.width;
    this.y = initial ? Math.random() * canvas.height : Math.random() * -canvas.height;
    this.speed = 6 + Math.random() * 3;
    this.len = this.size * 18;
    this.alpha = 0.25 + Math.random() * 0.15;
  }
  update() {
    this.y += this.speed;
    if (this.y > canvas.height + 50) {
      this.y = -20;
      this.x = Math.random() * canvas.width;
    }
  }
  draw(ctx, globalAlpha) {
    const a = this.alpha * globalAlpha;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.speed * 0.25, this.y - this.len);
    ctx.strokeStyle = `rgba(190, 220, 255, ${a})`;
    ctx.lineWidth = this.size;
    ctx.lineCap = 'round';
    ctx.shadowColor = `rgba(200, 230, 255, ${a * 0.6})`;
    ctx.shadowBlur = this.size * 2;
    ctx.stroke();
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
  }
}

// Snow particle
class SnowFlake {
  constructor() { this.reset(true); }
  reset(initial) {
    this.size = 2.5 + Math.random() * 3.5;
    this.x = Math.random() * canvas.width;
    this.y = initial ? Math.random() * canvas.height : Math.random() * -canvas.height;
    this.vy = 0.3 + Math.random() * 0.3;
    this.vx = (Math.random() - 0.5) * 0.5;
    this.alpha = 0.5 + Math.random() * 0.25;
    this.angle = Math.random() * Math.PI * 2;
    this.driftAmp = 0.2 + Math.random() * 0.3;
    this.driftSpeed = 0.01 + Math.random() * 0.02;
  }
  update() {
    this.y += this.vy;
    this.x += Math.sin(this.angle) * this.driftAmp;
    this.angle += this.driftSpeed;
    if (this.y > canvas.height + 30 || this.x < -50 || this.x > canvas.width + 50) {
      this.y = -20;
      this.x = Math.random() * canvas.width;
    }
  }
  draw(ctx, globalAlpha) {
    const a = this.alpha * globalAlpha;
    const gradient = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, this.size);
    gradient.addColorStop(0, `rgba(255, 255, 255, ${a})`);
    gradient.addColorStop(0.5, `rgba(255, 255, 250, ${a * 0.6})`);
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255, 255, 255, ${a * 1.2})`;
    ctx.fill();
  }
}

function getTargetCount() {
  return weatherType === 'rain' ? 80 : 60;
}

function decideWeather() {
  // Check sessionStorage first
  const storedType = sessionStorage.getItem(STORAGE_KEY_TYPE);
  const storedEnd = sessionStorage.getItem(STORAGE_KEY_END);
  if (storedType && storedEnd) {
    const end = parseInt(storedEnd);
    if (Date.now() < end) {
      if (storedType === 'none') return null;
      return storedType;
    }
    // Expired — clear
    sessionStorage.removeItem(STORAGE_KEY_TYPE);
    sessionStorage.removeItem(STORAGE_KEY_END);
  }

  const cfg = readConfig();
  const roll = Math.random();
  if (roll < cfg.probability) {
    // Randomly pick rain or snow
    const type = Math.random() < 0.5 ? 'rain' : 'snow';
    const durationMin = cfg.durationMin * 60 * 1000;
    const durationMax = cfg.durationMax * 60 * 1000;
    const duration = durationMin + Math.random() * (durationMax - durationMin);
    const endTime = Date.now() + duration;

    sessionStorage.setItem(STORAGE_KEY_TYPE, type);
    sessionStorage.setItem(STORAGE_KEY_END, endTime.toString());
    return type;
  }

  // No weather — also give a cooldown so we don't re-roll on every page load
  const cfg2 = readConfig();
  const cdMin = cfg2.durationMin * 60 * 1000;
  const cdMax = cfg2.durationMax * 60 * 1000;
  const cd = cdMin + Math.random() * (cdMax - cdMin);
  sessionStorage.setItem(STORAGE_KEY_TYPE, 'none');
  sessionStorage.setItem(STORAGE_KEY_END, (Date.now() + cd).toString());
  return null;
}

function startFadeIn() {
  fadeStartTime = performance.now();
  targetOpacity = 1;
}

function startFadeOut() {
  fadeStartTime = performance.now();
  targetOpacity = 0;
}

function notifySakura(hide) {
  window.dispatchEvent(new CustomEvent('weather-state-change', {
    detail: { active: weatherActive, type: weatherType, hideSakura: hide }
  }));
}

function animate(timestamp) {
  animId = requestAnimationFrame(animate);

  if (!canvas) return;

  // Check expiry
  if (weatherActive && Date.now() > weatherEndTime) {
    startFadeOut();
    weatherActive = false;
    weatherType = null;
    sessionStorage.removeItem(STORAGE_KEY_TYPE);
    sessionStorage.removeItem(STORAGE_KEY_END);
    sessionStorage.removeItem(STORAGE_KEY_ACTIVE);
    notifySakura(false);
  }

  // Handle fade
  if (targetOpacity !== opacity) {
    const elapsed = timestamp - fadeStartTime;
    const progress = Math.min(1, elapsed / FADE_DURATION);
    if (targetOpacity > opacity) {
      opacity = progress;
      if (opacity >= 1) opacity = 1;
    } else {
      opacity = 1 - progress;
      if (opacity <= 0) {
        opacity = 0;
        particles = [];
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }
    }
  }

  if (opacity <= 0 && !weatherActive) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    return;
  }

  // Maintain particle count
  const target = getTargetCount();
  while (particles.length < target) {
    particles.push(weatherType === 'rain' ? new RainDrop() : new SnowFlake());
  }
  if (particles.length > target) {
    particles.length = target;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const p of particles) {
    p.update();
    p.draw(ctx, opacity);
  }
}

export function init() {
  if (canvas) return; // already initialized

  const type = decideWeather();
  if (!type) return; // no weather today

  weatherType = type;
  weatherActive = true;

  const storedEnd = sessionStorage.getItem(STORAGE_KEY_END);
  weatherEndTime = storedEnd ? parseInt(storedEnd) : Date.now() + 600000;
  sessionStorage.setItem(STORAGE_KEY_ACTIVE, 'true');

  canvas = document.createElement('canvas');
  canvas.id = 'weather-canvas';
  canvas.style.cssText =
    'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:6;';
  document.body.appendChild(canvas);
  ctx = canvas.getContext('2d');

  resize();
  window.addEventListener('resize', resize);

  // Initial particles scattered across screen
  const initialCount = getTargetCount();
  for (let i = 0; i < initialCount; i++) {
    particles.push(weatherType === 'rain' ? new RainDrop() : new SnowFlake());
  }

  startFadeIn();
  notifySakura(true);
  // Notify pet of weather change
  window.dispatchEvent(new CustomEvent('pet:weather-start', {
    detail: { type: weatherType }  // 'rain' or 'snow'
  }));
  animId = requestAnimationFrame(animate);
}

export function destroy() {
  if (animId) {
    cancelAnimationFrame(animId);
    animId = null;
  }
  if (canvas && canvas.parentNode) {
    canvas.parentNode.removeChild(canvas);
  }
  canvas = null;
  ctx = null;
  particles = [];
  weatherActive = false;
  weatherType = null;
  opacity = 0;
  window.removeEventListener('resize', resize);
}

export function isActive() {
  return weatherActive || (opacity > 0 && targetOpacity === 0);
}

export function getType() {
  return weatherType;
}
