/**
 * 背景层管理 — 背景图/视频 + 轮换 + 模糊叠加层
 * init() / destroy()
 *
 * 查找 base.html 中预置的 #anime-bg-layer 和 #anime-bg-overlay 元素进行管理。
 * 背景文件列表通过 data-bg-all 属性或 window.BACKGROUND_CONFIG 配置。
 * 不再区分亮/暗模式，所有主题共用同一套壁纸。
 */

let bgLayer, bgOverlay;
let rotationTimer;
let currentIndex = 0;
let files = [];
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
    files = window.BACKGROUND_CONFIG.all || [];
    return;
  }

  if (bgLayer) {
    const allData = bgLayer.getAttribute('data-bg-all');
    if (allData) files = allData.split(',').map(s => s.trim()).filter(Boolean);
  }
}

function isVideo(path) {
  return /\.(mp4|webm|ogg)$/i.test(path);
}

function setBackground(path) {
  if (!bgLayer) return;
  bgLayer.innerHTML = '';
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

  if (files.length > 0 && cfg.rotateHours > 0) {
    currentIndex = getTimeBasedIndex(files, cfg.rotateHours);
  } else if (files.length > 0) {
    currentIndex = 0;
  }
  if (files.length > 0) {
    setBackground(files[currentIndex]);
  }

  updateBlur(cfg.blurAmount);

  if (cfg.rotateHours > 0 && files.length > 1) {
    rotationTimer = setInterval(function() {
      const newIndex = getTimeBasedIndex(files, cfg.rotateHours);
      if (newIndex !== currentIndex) {
        currentIndex = newIndex;
        setBackground(files[currentIndex]);
      }
    }, 60000);
  }
}

export function destroy() {
  if (rotationTimer) {
    clearInterval(rotationTimer);
    rotationTimer = null;
  }
  bgLayer = null;
  bgOverlay = null;
}

export function setBlur(amount) {
  updateBlur(amount);
}

export function getBlurOverlay() {
  return bgOverlay;
}
