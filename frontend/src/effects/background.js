/**
 * 背景层管理 — 背景图/视频 + 轮换 + 模糊叠加层
 * init() / destroy()
 *
 * 查找 base.html 中预置的 #anime-bg-layer 和 #anime-bg-overlay 元素进行管理。
 * 背景文件列表通过 data-bg-light / data-bg-dark 属性或 window.BACKGROUND_CONFIG 配置。
 */

let bgLayer, bgOverlay;
let rotationTimer;
let currentIndex = 0;
let currentTheme = 'light';
let files = { light: [], dark: [] };

function readConfig() {
  const style = getComputedStyle(document.documentElement);
  const get = (name, fallback) => {
    const val = style.getPropertyValue(name).trim();
    return val ? parseInt(val) : fallback;
  };
  return {
    blurAmount: style.getPropertyValue('--bg-blur-amount').trim() || '8px',
    rotateInterval: get('--bg-rotate-interval', 30),
  };
}

function resolveFiles() {
  if (window.BACKGROUND_CONFIG) {
    files.light = window.BACKGROUND_CONFIG.light || [];
    files.dark = window.BACKGROUND_CONFIG.dark || [];
    return;
  }

  if (bgLayer) {
    const lightData = bgLayer.getAttribute('data-bg-light');
    const darkData = bgLayer.getAttribute('data-bg-dark');
    if (lightData) files.light = lightData.split(',').map(s => s.trim()).filter(Boolean);
    if (darkData) files.dark = darkData.split(',').map(s => s.trim()).filter(Boolean);
  }
}

function isVideo(path) {
  return /\.(mp4|webm|ogg)$/i.test(path);
}

function setBackground(path) {
  if (!bgLayer) return;
  bgLayer.innerHTML = '';
  if (!path) return;

  if (isVideo(path)) {
    const video = document.createElement('video');
    video.src = path;
    video.autoplay = true;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.style.cssText = 'width:100%;height:100%;object-fit:cover;';
    bgLayer.appendChild(video);
  } else {
    const img = document.createElement('img');
    img.src = path;
    img.alt = '';
    img.style.cssText = 'width:100%;height:100%;object-fit:cover;';
    bgLayer.appendChild(img);
  }
}

function rotate() {
  const list = files[currentTheme];
  if (!list || list.length === 0) return;
  currentIndex = (currentIndex + 1) % list.length;
  setBackground(list[currentIndex]);
}

function updateBlur(amount) {
  if (bgOverlay) {
    bgOverlay.style.backdropFilter = `blur(${amount})`;
    bgOverlay.style.webkitBackdropFilter = `blur(${amount})`;
  }
}

export function init() {
  if (bgLayer) return;

  // Find existing elements from base.html
  bgLayer = document.getElementById('anime-bg-layer');
  bgOverlay = document.getElementById('anime-bg-overlay');

  if (!bgLayer || !bgOverlay) return;

  const cfg = readConfig();

  resolveFiles();

  const list = files[currentTheme];
  if (list && list.length > 0) {
    currentIndex = Math.floor(Math.random() * list.length);
    setBackground(list[currentIndex]);
  }

  updateBlur(cfg.blurAmount);

  const interval = cfg.rotateInterval;
  if (interval > 0 && (files.light.length > 1 || files.dark.length > 1)) {
    rotationTimer = setInterval(rotate, interval * 1000);
  }
}

export function destroy() {
  if (rotationTimer) {
    clearInterval(rotationTimer);
    rotationTimer = null;
  }
  // Don't remove elements — they're in the HTML
  bgLayer = null;
  bgOverlay = null;
}

export function setTheme(theme) {
  currentTheme = theme;
  const list = files[theme];
  if (list && list.length > 0) {
    currentIndex = 0;
    setBackground(list[0]);
  }
}

export function setBlur(amount) {
  updateBlur(amount);
}

export function getBlurOverlay() {
  return bgOverlay;
}
