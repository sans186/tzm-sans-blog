/**
 * 樱花飘落特效 — Canvas-based ESM module
 * init(container) / destroy()
 */

let canvas, ctx, petals, animId, supplementTimer;
let containerEl;
let sakuraActive = false;

let cachedConfig = null;

function readConfig() {
  if (cachedConfig) return cachedConfig;

  const style = getComputedStyle(document.documentElement);
  const get = (name, fallback) => {
    const val = style.getPropertyValue(name).trim();
    return val ? parseFloat(val) : fallback;
  };

  cachedConfig = {
    petalMinSize: get('--sakura-size-min', 8),
    petalMaxSize: get('--sakura-size-max', 25),
    density: get('--sakura-density', 2.0),
    speed: get('--sakura-speed', 1.0),
  };
  return cachedConfig;
}

function invalidateConfig() {
  cachedConfig = null;
}

function createPetalImage() {
  // Create an offscreen image element to load the petal once
  const img = new Image();
  img.src = '/static/blog/images/sakura_petal.png';
  return img;
}

let petalImg = null;

class Petal {
  constructor(cfg) {
    this.size = cfg.petalMinSize + Math.random() * (cfg.petalMaxSize - cfg.petalMinSize);
    this.x = Math.random() * canvas.width;
    this.y = -this.size - Math.random() * 200;
    this.vx = (-1.2 + Math.random() * 0.9) * cfg.speed;
    this.vy = (2.4 + Math.random() * 1.6) * cfg.speed;
    this.rotation = Math.random() * 360;
    this.rotSpeed = (0.6 + Math.random() * 0.8) * (Math.random() < 0.5 ? 1 : -1);
    this.swingAmp = 0.2 + Math.random() * 0.8;
    this.swingFreq = 0.008 + Math.random() * 0.02;
    this.swingPhase = Math.random() * Math.PI * 2;
    this.opacity = 0.6 + Math.random() * 0.35;
    this.time = Math.random() * 100;
  }

  update(dt) {
    this.time += dt;
    this.vy += 0.004 * dt;
    this.vy *= 0.999;
    this.vx *= 0.999;

    const swing = Math.sin(this.time * this.swingFreq + this.swingPhase) * this.swingAmp;
    this.x += (this.vx + swing) * dt;
    this.y += this.vy * dt;
    this.rotation += this.rotSpeed * dt;

    const margin = 80;
    return !(this.y > canvas.height + margin ||
             this.x < -margin ||
             this.x > canvas.width + margin);
  }

  draw(ctx, img) {
    ctx.save();
    ctx.globalAlpha = this.opacity;
    ctx.translate(this.x, this.y);
    ctx.rotate((this.rotation * Math.PI) / 180);

    if (img && img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, -this.size / 2, -this.size / 2, this.size, this.size);
    } else {
      // Fallback: draw a simple petal shape
      ctx.fillStyle = '#e8b4c8';
      ctx.beginPath();
      ctx.ellipse(0, 0, this.size / 2, this.size / 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function resize() {
  if (canvas) {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  invalidateConfig();
}

function onThemeChange() {
  invalidateConfig();
}

function getMaxPetals(cfg) {
  const base = Math.round(window.innerWidth / 30);
  return Math.round(base * cfg.density * 1.2);
}

function animate() {
  if (!sakuraActive) return;
  animId = requestAnimationFrame(animate);

  if (document.hidden) return;

  const cfg = readConfig();
  const maxPetals = getMaxPetals(cfg);

  // Remove excess petals
  while (petals.length > maxPetals) {
    petals.pop();
  }

  // Add petals if needed
  while (petals.length < maxPetals) {
    petals.push(new Petal(cfg));
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let i = petals.length - 1; i >= 0; i--) {
    if (!petals[i].update(1)) {
      petals[i] = new Petal(cfg);
    }
    petals[i].draw(ctx, petalImg);
  }
}

function supplement() {
  if (!sakuraActive || document.hidden) return;
  const cfg = readConfig();
  const maxPetals = getMaxPetals(cfg);
  if (petals.length < maxPetals) {
    petals.push(new Petal(cfg));
  }
}

export function init(container) {
  if (sakuraActive) return;

  containerEl = container || document.body;

  canvas = document.createElement('canvas');
  canvas.id = 'sakura-canvas';
  canvas.style.cssText =
    'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:8;';
  containerEl.appendChild(canvas);
  ctx = canvas.getContext('2d');

  resize();
  window.addEventListener('resize', resize);

  petalImg = createPetalImage();

  const cfg = readConfig();
  const baseCount = Math.round(window.innerWidth / 30);
  const initCount = Math.round(baseCount * cfg.density);
  petals = [];

  // Initial burst — staggered creation
  for (let i = 0; i < initCount; i++) {
    const petal = new Petal(cfg);
    petal.y = Math.random() * window.innerHeight; // scatter vertically
    petals.push(petal);
  }

  sakuraActive = true;
  animId = requestAnimationFrame(animate);

  const interval = Math.max(250, Math.round(1000 / cfg.density));
  supplementTimer = setInterval(supplement, interval);

  window.addEventListener('theme-change', onThemeChange);
}

export function destroy() {
  sakuraActive = false;

  if (animId) {
    cancelAnimationFrame(animId);
    animId = null;
  }
  if (supplementTimer) {
    clearInterval(supplementTimer);
    supplementTimer = null;
  }
  if (canvas && canvas.parentNode) {
    canvas.parentNode.removeChild(canvas);
  }
  canvas = null;
  ctx = null;
  petals = null;
  petalImg = null;
  cachedConfig = null;
  window.removeEventListener('resize', resize);
  window.removeEventListener('theme-change', onThemeChange);
}

export function setVisible(visible) {
  if (canvas) {
    canvas.style.display = visible ? '' : 'none';
  }
}
