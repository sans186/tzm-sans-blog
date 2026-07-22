/**
 * 自动触发引擎 — 基于人设语句库的触发规则
 *
 * 所有气泡文本通过 personality.js 的 getLine() 获取，
 * 根据用户选择的人设自动切换语气和内容。
 *
 * 新增: hover 悬浮触发
 * 移除: 拖拽相关触发（drag_first, drag_again）
 *
 * 期望事件:
 *   监听: pet:click → { count }
 *   监听: pet:longpress → { }
 *   监听: pet:hover → { }          — 新增
 *   监听: pet:chat-open → { }
 *   监听: pet:chat-close → { }
 *   监听: pet:music-event → { type, data }
 *   监听: pet:level-up → { oldLevel, newLevel }
 *   监听: pet:llm-error → { type }
 *   监听: pet:consecutive-days → { days }
 *
 * 发射:
 *   pet:bubble → { text, duration? }
 *   pet:expression → { name, duration? }
 *   pet:part → { partId, show, duration? }
 *   pet:idle-deep → { }
 */
import eventBus from './eventBus.js';
import { getLine } from './personality.js';

// ── 内部状态 ────────────────────────────────────────────
const S = {
  lastInteraction: Date.now(),
  currentPath: window.location.pathname,
  isChatOpen: false,
  stayStartTime: Date.now(),
  musicPlaying: false,
  darkMode: document.documentElement.getAttribute('data-theme') === 'dark',
  _onArticlePage: false,
  scrolledToBottom: false,
  idle5Triggered: false,
  idle10Triggered: false,
  idle20Triggered: false,
  idle30Triggered: false,
  idleChatterCount: 0,
  lastIdleChatterTime: 0,
  firstVisitDone: false,
  referrerChecked: false,
  holidayChecked: false,
  pageBubbleDone: {},
  _hiddenTime: 0,
  _konamiIdx: 0,
  _onThemeChange: null,
  _weatherChecked: false,
  _lastRemindedSongId: null,
  _unsubs: [],
  _timers: [],
  _weatherBubbleShown: false,
  _onWeatherStart: null,
};

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

// ── 工具函数 ────────────────────────────────────────────

function hour() { return new Date().getHours(); }

function period(h) {
  if (h >= 6 && h < 12) return 'morning';
  if (h >= 12 && h < 14) return 'noon';
  if (h >= 14 && h < 18) return 'afternoon';
  if (h >= 18 && h < 22) return 'evening';
  if (h >= 22 || h < 2) return 'night';
  return 'late_night';
}

function idleMin() { return (Date.now() - S.lastInteraction) / 60000; }

function bubble(key, fallback) {
  if (S.isChatOpen) return;
  const text = getLine(key) || fallback || '';
  if (!text) return;
  eventBus.emit('pet:bubble', { text });
}

function expression(name, dur = 3000) {
  eventBus.emit('pet:expression', { name, duration: dur });
}

function part(id, show, dur = 4000) {
  eventBus.emit('pet:part', { partId: id, show, duration: dur });
}

async function randomArticle() {
  try {
    const res = await fetch('/api/articles/meta/');
    if (!res.ok) return null;
    const data = await res.json();
    const articles = data.articles || [];
    return articles.length ? articles[Math.floor(Math.random() * articles.length)] : null;
  } catch (_) { return null; }
}

function later(fn, ms) {
  const t = setTimeout(fn, ms);
  S._timers.push(t);
  return t;
}

// ── 触发处理 ─────────────────────────────────────────────

function checkFirstVisit() {
  if (S.firstVisitDone) return;
  S.firstVisitDone = true;
  bubble(period(hour()));
}

function checkIdle() {
  const m = idleMin();

  if (m >= 30 && !S.idle30Triggered) {
    S.idle30Triggered = true;
    bubble('idle_30m');
    return;
  }
  if (m >= 20 && !S.idle20Triggered) {
    S.idle20Triggered = true;
    eventBus.emit('pet:idle-deep', {});
    return;
  }
  if (m >= 10 && !S.idle10Triggered) {
    S.idle10Triggered = true;
    bubble('idle_10m');
    expression('surprised');
    return;
  }
  if (m >= 5 && !S.idle5Triggered) {
    S.idle5Triggered = true;
    randomArticle().then(a => {
      const text = getLine('idle_5m');
      if (text && a) {
        eventBus.emit('pet:bubble', { text: text.replace(/\{title\}/g, a.title) });
      } else if (text) {
        eventBus.emit('pet:bubble', { text });
      }
    });
  }
}

function onVisibility() {
  if (document.hidden) {
    S._hiddenTime = Date.now();
  } else if (S._hiddenTime) {
    const away = (Date.now() - S._hiddenTime) / 60000;
    bubble(away >= 30 ? 'away_long' : 'away_short');
    S._hiddenTime = 0;
  }
}

function onThemeChange(theme) {
  const night = hour() >= 18 || hour() < 6;
  if (theme === 'dark') {
    bubble(night ? 'dark_night' : 'dark_day');
  } else {
    bubble(night ? 'light_night' : 'light_day');
  }
}

function onPageEnter(path) {
  const key = path.split('?')[0];
  if (S.pageBubbleDone[key]) return;
  S.pageBubbleDone[key] = true;

  if (path.includes('/article/')) {
    S._onArticlePage = true;
    later(() => {
      if (S._onArticlePage && !S.isChatOpen) {
        const titleEl = document.querySelector('h1.article-title, .article-header h1, h1[itemprop="headline"]');
        const title = titleEl ? titleEl.textContent.trim() : '';
        const text = getLine('article_page');
        if (text && text.includes('{title}') && title && title.length < 60) {
          eventBus.emit('pet:bubble', { text: text.replace(/\{title\}/g, title) });
        } else if (text) {
          eventBus.emit('pet:bubble', { text });
        }
      }
    }, 10000);
  } else if (path.includes('/gallery/') && !path.includes('/upload')) {
    bubble('gallery_page');
  } else if (path.includes('/archives')) {
    bubble('archives_page');
  } else if (path.includes('/about')) {
    bubble('about_page');
  }
}

function onScroll() {
  if (S.scrolledToBottom || !S._onArticlePage) return;
  const bottom = window.innerHeight + window.scrollY >= document.body.offsetHeight - 120;
  if (!bottom) return;
  S.scrolledToBottom = true;
  bubble('scroll_bottom');
  const text = document.querySelector('.article-content')?.textContent || '';
  if (text.length > 5000) {
    later(() => bubble('long_article'), 3500);
  }
}

function onArticleClick() {
  if (S.currentPath === '/' || S.currentPath === '') {
    bubble('home_click');
  }
}

function onReturnHome(newPath) {
  if ((newPath === '/' || newPath === '') && S.currentPath.includes('/article/')) {
    later(() => bubble('return_home'), 1500);
  }
}

function onClick(count) {
  if (count === 3) {
    part('Part4', true);
    bubble('click_3');
    expression('angry');
  } else if (count === 4) {
    part('Part4', true);
    randomArticle().then(a => {
      const text = getLine('click_4');
      if (text && a) {
        eventBus.emit('pet:bubble', { text: text.replace(/\{title\}/g, a.title) });
      } else if (text) {
        eventBus.emit('pet:bubble', { text });
      }
    });
    expression('angry');
  } else if (count >= 5) {
    part('Part5', true, 5000);
    bubble('click_5plus');
  }
}

function onLongpress() {
  bubble('longpress');
}

function onHover() {
  bubble('hover');
}

function onLike() {
  bubble('like');
}

function onComment() {
  bubble('comment');
}

function onMusicEvent(type, data) {
  switch (type) {
    case 'play':
      S.musicPlaying = true;
      if (data?.songId && data.songId !== S._lastRemindedSongId) {
        S._lastRemindedSongId = data.songId;
        bubble('music_play');
      }
      break;
    case 'volume':
      if (data?.volume > 0.5) bubble('music_volume');
      break;
    case 'pause':
      bubble('music_pause');
      S.musicPlaying = false;
      break;
    case 'skip':
      bubble('music_skip');
      break;
    case 'end':
      bubble('music_end');
      S.musicPlaying = false;
      break;
  }
}

function checkHoliday() {
  if (S.holidayChecked) return;
  S.holidayChecked = true;
  const t = new Date();
  const m = t.getMonth() + 1, d = t.getDate();
  const map = {
    '1-1': 'new_year',
    '2-14': 'valentine',
    '12-25': 'christmas',
  };
  if (m === 10 && d >= 1 && d <= 7) {
    bubble('national_day');
  } else if (map[`${m}-${d}`]) {
    bubble(map[`${m}-${d}`]);
  }
}

function checkWeather() {
  if (S._weatherChecked) return;
  S._weatherChecked = true;
  fetch('/api/pet/weather/')
    .then(r => r.json())
    .then(data => {
      if (data.available && data.bubble) {
        eventBus.emit('pet:bubble', { text: data.bubble });
      }
    })
    .catch(() => {});
}

function checkRandomChatter() {
  if (S.isChatOpen) return;
  const now = Date.now();
  if (now - S.lastIdleChatterTime < 300000) return;
  if (Math.random() > 0.1) { S.lastIdleChatterTime = now; return; }
  S.lastIdleChatterTime = now;

  const m = idleMin();
  if (m < 5) return;

  if (m >= 15 && S.idleChatterCount < 2) {
    const text = getLine('idle_10m');
    if (text) eventBus.emit('pet:bubble', { text });
    expression('sad');
    S.idleChatterCount++;
    return;
  }

  bubble('chatter_pool');
  S.idleChatterCount++;
}

function checkReferrer() {
  if (S.referrerChecked) return;
  S.referrerChecked = true;
  if (document.referrer && !document.referrer.includes(window.location.hostname)) {
    bubble('referrer');
  }
}

let _resizeDebounce = null;
function onResize() {
  clearTimeout(_resizeDebounce);
  _resizeDebounce = later(() => bubble('resize'), 2000);
}

function onOffline() { bubble('offline'); }
function onOnline() { bubble('online'); }

function onKonamiKey(e) {
  if (e.key === KONAMI[S._konamiIdx]) {
    S._konamiIdx++;
    if (S._konamiIdx === KONAMI.length) {
      S._konamiIdx = 0;
      bubble('konami');
      part('Part6', true, 5000);
    }
  } else {
    S._konamiIdx = e.key === KONAMI[0] ? 1 : 0;
  }
}

function onLevelUp({ newLevel }) {
  const text = getLine('level_up');
  if (text) {
    eventBus.emit('pet:bubble', { text: text.replace(/\{level\}/g, newLevel) });
  }
  if (newLevel === 5) later(() => bubble('level_5'), 3000);
}

function onConsecutiveDays({ days }) {
  if (days > 0 && days % 7 === 0) {
    bubble('consecutive_7');
  }
}

function onLLMError(type) {
  const map = {
    timeout: 'llm_timeout',
    error: 'llm_error',
    'token-exhausted': 'token_exhausted',
    'not-logged-in': 'not_logged_in',
  };
  if (map[type]) bubble(map[type]);
}

// ── 周期检查 ─────────────────────────────────────────────
let _intervalId = null;

function tick() {
  checkIdle();
  checkRandomChatter();
}

// ── 活动追踪 ─────────────────────────────────────────────
function onActivity() {
  S.lastInteraction = Date.now();
  S.idle5Triggered = false;
  S.idle10Triggered = false;
  S.idle20Triggered = false;
  S.idle30Triggered = false;
}

// ── 初始化 / 销毁 ───────────────────────────────────────

export function init() {
  S.lastInteraction = Date.now();
  S.stayStartTime = Date.now();
  S.currentPath = window.location.pathname;
  S.darkMode = document.documentElement.getAttribute('data-theme') === 'dark';

  ['click', 'mousemove', 'keydown', 'scroll', 'touchstart'].forEach(evt =>
    document.addEventListener(evt, onActivity, { passive: true }));

  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  S._onThemeChange = e => onThemeChange(e.detail?.theme);
  window.addEventListener('theme-change', S._onThemeChange);
  document.addEventListener('keydown', onKonamiKey);
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);
  window.addEventListener('resize', onResize);

  S._unsubs = [
    eventBus.on('pet:click', ({ count }) => onClick(count)),
    eventBus.on('pet:longpress', onLongpress),
    eventBus.on('pet:hover', onHover),
    eventBus.on('pet:chat-open', () => { S.isChatOpen = true; }),
    eventBus.on('pet:chat-close', () => { S.isChatOpen = false; }),
    eventBus.on('pet:music-event', ({ type, data }) => onMusicEvent(type, data)),
    eventBus.on('pet:level-up', onLevelUp),
    eventBus.on('pet:llm-error', ({ type }) => onLLMError(type)),
    eventBus.on('pet:consecutive-days', onConsecutiveDays),
    eventBus.on('pet:like', onLike),
    eventBus.on('pet:comment', onComment),
  ];

  S._onWeatherStart = (e) => {
    const typeMap = { rain: 'rain', snow: 'snow', meteor: 'meteor' };
    const key = typeMap[e.detail?.type];
    if (key && !S._weatherBubbleShown) {
      S._weatherBubbleShown = true;
      bubble(key);
      later(() => { S._weatherBubbleShown = false; }, 600000);
    }
  };
  window.addEventListener('pet:weather-start', S._onWeatherStart);

  later(checkFirstVisit, 800);
  later(checkReferrer, 2000);
  later(() => checkHoliday(), 1000);
  later(() => onPageEnter(S.currentPath), 1200);
  later(() => checkWeather(), 3000);

  document.body.addEventListener('click', e => {
    const link = e.target.closest('a[href*="/article/"]');
    if (link) onArticleClick();
  }, { passive: true });

  document.body.addEventListener('htmx:afterSwap', () => {
    const prev = S.currentPath;
    S.currentPath = window.location.pathname;
    S.scrolledToBottom = false;
    S._onArticlePage = S.currentPath.includes('/article/');
    onReturnHome(S.currentPath);
    later(() => onPageEnter(S.currentPath), 1200);
  });

  _intervalId = setInterval(tick, 300000);
}

export function destroy() {
  clearInterval(_intervalId);
  window.removeEventListener('scroll', onScroll);
  document.removeEventListener('visibilitychange', onVisibility);
  if (S._onThemeChange) {
    window.removeEventListener('theme-change', S._onThemeChange);
    S._onThemeChange = null;
  }
  document.removeEventListener('keydown', onKonamiKey);
  window.removeEventListener('online', onOnline);
  window.removeEventListener('offline', onOffline);
  window.removeEventListener('resize', onResize);
  S._unsubs.forEach(fn => { if (typeof fn === 'function') fn(); });
  if (S._onWeatherStart) {
    window.removeEventListener('pet:weather-start', S._onWeatherStart);
    S._onWeatherStart = null;
  }
  S._timers.forEach(clearTimeout);
  S._unsubs = [];
  S._timers = [];
}

export function getState() {
  return { ...S };
}
