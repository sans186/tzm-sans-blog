/**
 * DjangoBlog 前端主入口文件
 * 使用 Alpine.js + HTMX 实现现代化服务端渲染
 */

// 导入样式文件（Vite开发模式必需）
import './styles/main.css';

import Alpine from 'alpinejs';
import focus from '@alpinejs/focus';
import intersect from '@alpinejs/intersect';
import collapse from '@alpinejs/collapse';
import htmx from 'htmx.org';

// 导入Dark Mode（会自动初始化防闪烁）
import { initDarkMode } from './features/darkMode.js';
import { initCodeCopyFeature } from './components/codeCopy.js';
import { initLegacyCommentsFeature } from './components/legacyComments.js';

// [TRACK_A] 特效导入
import { init as initSakura, destroy as destroySakura, setVisible as setSakuraVisible } from './effects/sakura.js';
import { init as initWeather, destroy as destroyWeather, isActive as isWeatherActive } from './effects/weather.js';
import { init as initMeteor, destroy as destroyMeteor } from './effects/meteor.js';
import { init as initBreathLight } from './effects/breath-light.js';
import { init as initBackground, setTheme as setBgTheme } from './effects/background.js';
// [TRACK_A_END]

// 注册Alpine插件
Alpine.plugin(focus);
Alpine.plugin(intersect);
Alpine.plugin(collapse);

// 导入组件
import commentSystem from './components/commentSystem.js';
import backToTop from './components/backToTop.js';
import navigation from './components/navigation.js';
import imageLightbox from './components/imageLightbox.js';
import photoLightbox from './components/photoLightbox.js';
import reactionPicker from './components/reactionPicker.js';
import galleryMasonry from './components/galleryMasonry.js';
import './components/musicPlayer.js';  // [PHASE3] Alpine store + mini player

// [PHASE5] 桌宠模块导入 (Track A/B/C)
import eventBus from './pet/eventBus.js';
import './pet/chatUI.js';              // [Track B] Alpine petChat 组件 (需在 Alpine.start() 前)
import { petSettings, petPersonality } from './pet/petSettings.js';         // [Track A] Alpine 设置面板 + 人设选择器
import './pet/speechBubble.js';        // [Track A] Alpine speechBubble 组件 (自动触发对话气泡)
import { init as initL2D, destroy as destroyL2D, setScale } from './pet/l2dManager.js';        // [Track A]
import { init as initPetInteraction, destroy as destroyPetInteraction } from './pet/petInteraction.js';  // [Track A]
import { init as initExpression, destroy as destroyExpression } from './pet/expressionController.js';    // [Track A]
import { init as initAutoTrigger, destroy as destroyAutoTrigger } from './pet/autoTrigger.js';          // [Track C]
import { init as initGrowth } from './pet/growthSystem.js';     // [Track C]
import { init as initArtWall, destroy as destroyArtWall } from './pet/artWall.js';
// [PHASE5_END]

// 注册全局Alpine数据
Alpine.data('commentSystem', commentSystem);
Alpine.data('backToTop', backToTop);
Alpine.data('navigation', navigation);
Alpine.data('imageLightbox', imageLightbox);
Alpine.data('photoLightbox', photoLightbox);
Alpine.data('reactionPicker', reactionPicker);
Alpine.data('galleryMasonry', galleryMasonry);
// [PHASE5] 桌宠 Alpine 组件
Alpine.data('petSettings', petSettings);
Alpine.data('petPersonality', petPersonality);

// 全局工具函数
window.Alpine = Alpine;
window.htmx = htmx;

// 启动Alpine
Alpine.start();

// 初始化Dark Mode
initDarkMode();

// [TRACK_A] 特效生命周期
const isReadingPage = () => /\/article\//.test(window.location.pathname);

initBreathLight();
initBackground();

let sakuraInited = false;
let weatherInited = false;
let meteorInited = false;

function startNonReadingEffects() {
  if (isReadingPage()) return;
  if (!sakuraInited) { initSakura(document.body); sakuraInited = true; }
  if (!weatherInited) { initWeather(); weatherInited = true; }
}

function stopParticleEffects() {
  if (sakuraInited) { destroySakura(); sakuraInited = false; }
  if (weatherInited) { destroyWeather(); weatherInited = false; }
  if (meteorInited) { destroyMeteor(); meteorInited = false; }
}

function handleThemeChange(theme) {
  if (isReadingPage()) return;
  if (theme === 'dark') {
    if (!isWeatherActive() && !meteorInited) { initMeteor(); meteorInited = true; }
  } else {
    if (meteorInited) { destroyMeteor(); meteorInited = false; }
  }
  if (!weatherInited || !isWeatherActive()) {
    if (weatherInited) { destroyWeather(); weatherInited = false; }
    if (!isReadingPage()) { initWeather(); weatherInited = true; }
  }
}

window.addEventListener('theme-change', (e) => handleThemeChange(e.detail.theme));
window.addEventListener('weather-state-change', (e) => {
  if (sakuraInited) setSakuraVisible(!e.detail.hideSakura);
});

const currentTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
if (!isReadingPage()) {
  startNonReadingEffects();
  if (currentTheme === 'dark' && !isWeatherActive()) { initMeteor(); meteorInited = true; }
}

document.body.addEventListener('htmx:afterSwap', () => {
  const nowReading = isReadingPage();
  if (nowReading) stopParticleEffects();
  else if (!sakuraInited) startNonReadingEffects();
});
// [TRACK_A_END]

// [PHASE5_PET_INIT] 桌宠模块初始化
const petCanvas = document.getElementById('l2d-canvas');
if (petCanvas) {
  initExpression();
  initL2D(petCanvas).then((success) => {
    if (success) {
      initPetInteraction(petCanvas);
    } else {
      console.warn('[Phase5] Live2D 模型加载失败，桌宠交互功能不可用');
    }
  });
  initGrowth();
  initAutoTrigger();

  // Wire interaction events → panels
  eventBus.on('pet:interaction', (data) => {
    if (data.type === 'click_1') {
      const el = document.querySelector('[x-data="petChat"]');
      if (!el) return;
      const proxy = (el.__x && el.__x.$data) || (el._x_dataStack && el._x_dataStack[0]);
      if (proxy && typeof proxy.openPanel === 'function') proxy.openPanel();
    } else if (data.type === 'rightclick') {
      const el = document.querySelector('[x-data="petSettings"]');
      if (!el) return;
      const proxy = (el.__x && el.__x.$data) || (el._x_dataStack && el._x_dataStack[0]);
      if (proxy && typeof proxy.openPanel === 'function') proxy.openPanel();
    }
  });

  // Wire settings size change → model zoom
  eventBus.on('pet:settings', (data) => {
    if (data.petSize !== undefined) {
      setScale(data.petSize);
    }
  });
}
// [PHASE5_PET_INIT_END]

// 初始化代码复制按钮
initCodeCopyFeature();

// 初始化旧版评论回复功能
initLegacyCommentsFeature();

// HTMX 配置
htmx.config.defaultSwapStyle = 'innerHTML';
htmx.config.defaultSwapDelay = 0;
htmx.config.defaultSettleDelay = 20;

// HTMX boost 配置：自动提取 #main 内容
document.body.addEventListener('htmx:beforeSwap', function(evt) {
    // 对于 boost 的请求，确保正确提取内容
    if (evt.detail.boosted && evt.detail.target.id === 'main') {
        console.log('HTMX boost navigation:', evt.detail.pathInfo.requestPath);
    }
});

// HTMX 加载完成后重新初始化 Alpine 组件
document.body.addEventListener('htmx:afterSwap', function(evt) {
    // Alpine 会自动检测新的 DOM 元素并初始化
    console.log('Content swapped, Alpine auto-initializing new components');

    // 滚动到顶部（可选）
    if (evt.detail.boosted) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
});

// NProgress页面加载进度条（保留原有功能）
import NProgress from './utils/nprogress.js';
NProgress.configure({ showSpinner: false });

// 页面加载时的进度条
NProgress.start();
NProgress.set(0.4);

const interval = setInterval(() => {
    NProgress.inc();
}, 1000);

window.addEventListener('DOMContentLoaded', () => {
    NProgress.done();
    clearInterval(interval);
});

// 页面导航时的进度条
window.addEventListener('beforeunload', () => {
    NProgress.start();
});

// HTMX 事件监听 - 配合 NProgress
document.body.addEventListener('htmx:beforeRequest', () => {
  NProgress.start();
});

document.body.addEventListener('htmx:afterRequest', () => {
  NProgress.done();
});

// [PHASE6] 标题连击彩蛋 — 点击站点标题 5 次触发
(function() {
  var clickCount = 0;
  var clickTimer = null;
  var RESET_MS = 2000;
  var THRESHOLD = 5;

  function resetClicks() {
    clickCount = 0;
  }

  document.addEventListener('click', function(e) {
    var logo = e.target.closest('a[href="/"]');
    if (!logo) { resetClicks(); return; }

    clickCount++;
    clearTimeout(clickTimer);
    clickTimer = setTimeout(resetClicks, RESET_MS);

    if (clickCount >= THRESHOLD) {
      resetClicks();

      var floatEl = document.createElement('div');
      floatEl.textContent = '🌸 你发现了秘密！🌸';
      floatEl.style.cssText = [
        'position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);',
        'z-index: 9999; pointer-events: none;',
        'font-size: 2rem; font-weight: 700;',
        'color: #fb7299; text-shadow: 0 0 20px rgba(251,114,153,0.6);',
        'animation: motto-float 3s ease-out forwards;'
      ].join('');

      var style = document.createElement('style');
      style.textContent = [
        '@keyframes motto-float {',
        '  0% { opacity: 1; transform: translate(-50%, -50%) scale(0.5); }',
        '  20% { opacity: 1; transform: translate(-50%, -50%) scale(1.2); }',
        '  100% { opacity: 0; transform: translate(-50%, -50%) scale(1.5) translateY(-60px); }',
        '}'
      ].join('\n');
      document.head.appendChild(style);
      document.body.appendChild(floatEl);

      setTimeout(function() {
        floatEl.remove();
        style.remove();
      }, 3100);
    }
  });
})();
// [PHASE6_END]

console.log('✨ DjangoBlog Frontend Loaded (Alpine.js + HTMX + Tailwind CSS)');

// [2.0] 艺术画墙初始化 + HTMX 重新挂载
(function bootArtWall() {
  let currentContainer = null;
  let cleanup = null;

  function mount() {
    const container = document.getElementById('art-wall-container');
    const dataEl = document.getElementById('art-wall-data');
    if (!container || !dataEl) {
      console.log('[ArtWall] mount skipped: container=' + !!container + ' data=' + !!dataEl);
      return;
    }
    if (container === currentContainer) return;

    let paintings;
    try {
      paintings = JSON.parse(dataEl.textContent);
    } catch (e) {
      console.warn('[ArtWall] JSON parse failed:', e);
      return;
    }
    if (!paintings.length) {
      console.log('[ArtWall] No paintings data');
      return;
    }
    console.log('[ArtWall] Mounting with ' + paintings.length + ' paintings, container size: ' + container.offsetWidth + 'x' + container.offsetHeight);

    initArtWall(container, paintings);
    currentContainer = container;

    let destroyed = false;
    cleanup = function () {
      if (destroyed) return;
      destroyed = true;
      destroyArtWall(container);
      currentContainer = null;
      cleanup = null;
    };
  }

  // 首次挂载
  mount();

  // HTMX 离开画墙页面时销毁
  document.body.addEventListener('htmx:beforeSwap', function (evt) {
    if (evt.detail.target.id === 'main' && cleanup) {
      cleanup();
    }
  });

  // HTMX 回到画墙页面时重新挂载
  document.body.addEventListener('htmx:afterSwap', function () {
    mount();
  });

  window.addEventListener('beforeunload', function () {
    if (cleanup) cleanup();
  });
})();
