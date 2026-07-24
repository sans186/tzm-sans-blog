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
let config = { blurAmount: '8px', rotateHours: 0 };

function readConfig() {
  const style = getComputedStyle(document.documentElement);
  return {
    blurAmount: style.getPropertyValue('--bg-blur-amount').trim() || '8px',
    rotateHours: parseFloat(style.getPropertyValue('--bg-rotate-interval').trim()) || 0,
  };
}

function getTimeBasedIndex(list, hoursPerPeriod) {
  if (!list || list.length === 0 || !hoursPerPeriod) return 0;
  const periodMs = hoursPerPeriod * 3600000;
  return Math.floor(Date.now() / periodMs) % list.length;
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
  // Clear previous content (video elements)
  bgLayer.innerHTML = '';
  // Reset background-image
  bgLayer.style.backgroundImage = '';
  bgLayer.style.backgroundSize = '';
  bgLayer.style.backgroundPosition = '';
  bgLayer.style.backgroundRepeat = '';

  if (!path) return;

  if (isVideo(path)) {
    const video = document.createElement('video');
    video.src = path;
    video.autoplay = true;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.style.cssText = 'width:100%;height:100%;object-fit:cover;object-position:center top;';
    bgLayer.appendChild(video);
  } else {
    // Use CSS background-image for reliable aspect-ratio handling
    bgLayer.style.backgroundImage = 'url(' + path + ')';
    bgLayer.style.backgroundSize = 'cover';
    bgLayer.style.backgroundPosition = 'top center';
    bgLayer.style.backgroundRepeat = 'no-repeat';
  }
}

function updateBlur(amount) {
  if (bgOverlay) {
    bgOverlay.style.backdropFilter = 'blur(' + amount + ')';
    bgOverlay.style.webkitBackdropFilter = 'blur(' + amount + ')';
  }
}

export function init() {
  if (bgLayer) return;

  bgLayer = document.getElementById('anime-bg-layer');
  bgOverlay = document.getElementById('anime-bg-overlay');

  if (!bgLayer || !bgOverlay) return;

  const cfg = readConfig();
  config = cfg;

  resolveFiles();

  const list = files[currentTheme];
  if (list && list.length > 0 && cfg.rotateHours > 0) {
    currentIndex = getTimeBasedIndex(list, cfg.rotateHours);
  } else if (list && list.length > 0) {
    currentIndex = 0;
  }
  if (list && list.length > 0) {
    setBackground(list[currentIndex]);
  }

  updateBlur(cfg.blurAmount);

  if (cfg.rotateHours > 0 && (files.light.length > 1 || files.dark.length > 1)) {
    rotationTimer = setInterval(function() {
      const newIndex = getTimeBasedIndex(files[currentTheme], cfg.rotateHours);
      if (newIndex !== currentIndex) {
        currentIndex = newIndex;
        setBackground(files[currentTheme][currentIndex]);
      }
    }, 60000);
  }

  window.addEventListener('theme-change', function(e) {
    setTheme(e.detail.theme);
  });
  window.__bgSetTheme = setTheme;
}

export function destroy() {
  if (rotationTimer) {
    clearInterval(rotationTimer);
    rotationTimer = null;
  }
  bgLayer = null;
  bgOverlay = null;
}

export function setTheme(theme) {
  currentTheme = theme;
  const list = files[theme];
  if (list && list.length > 0) {
    currentIndex = config.rotateHours > 0
      ? getTimeBasedIndex(list, config.rotateHours)
      : 0;
    setBackground(list[currentIndex]);
  }
}

export function setBlur(amount) {
  updateBlur(amount);
}

export function getBlurOverlay() {
  return bgOverlay;
}
