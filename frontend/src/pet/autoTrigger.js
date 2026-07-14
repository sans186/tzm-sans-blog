/**
 * 自动触发引擎 — 82条预设触发规则（全不消耗 LLM Token）
 *
 * 分类:
 *   时间相关 (1-12) | 暗/亮色切换 (13-16) | 天气 (17-22) | 页面/内容 (23-30)
 *   交互行为 (31-41) | 音乐相关 (42-46) | 节日/特殊日期 (47-53)
 *   随机闲聊 (54-64) | 小游戏 (65-69) | 特殊事件 (70-74)
 *   养成/等级 (75-79) | LLM错误 (80-82)
 *
 * 期望事件（来自其他模块）:
 *   监听: pet:click → { count }  — 来自 Track A petInteraction
 *   监听: pet:drag → { isFirst } — 来自 Track A
 *   监听: pet:longpress → { }    — 来自 Track A
 *   监听: pet:chat-open → { }    — 来自 Track B chatUI
 *   监听: pet:chat-close → { }   — 来自 Track B
 *   监听: pet:game-active → bool — 来自 Track C minigames
 *   监听: pet:music-event → { type, data } — 来自 musicPlayer
 *   监听: pet:level-up → { oldLevel, newLevel } — 来自 growthSystem
 *   监听: pet:llm-error → { type } — 来自 Track B chatService
 *   监听: pet:game-event → { type, data } — 来自 minigames
 *   监听: pet:consecutive-days → { days } — 来自 growthSystem
 *
 * 发射:
 *   pet:bubble → { text, duration? }       — Track B chatUI 展示气泡
 *   pet:expression → { name, duration? }    — Track A expressionController
 *   pet:part → { partId, show, duration? }  — Track A expressionController
 *   pet:idle-deep → { }                     — Track A 视觉睡眠状态
 */
import eventBus from './eventBus.js';

// ── 内部状态 ────────────────────────────────────────────
const S = {
  lastInteraction: Date.now(),
  consecutiveClicks: 0,
  lastClickTime: 0,
  clickTimer: null,
  currentPath: window.location.pathname,
  isChatOpen: false,
  isGameActive: false,
  stayStartTime: Date.now(),
  musicPlaying: false,
  darkMode: document.documentElement.getAttribute('data-theme') === 'dark',
  dragCount: 0,
  _onArticlePage: false,
  scrolledToBottom: false,
  // Idle tracking
  idle5Triggered: false,
  idle10Triggered: false,
  idle20Triggered: false,
  idle30Triggered: false,
  idleChatterCount: 0,
  lastIdleChatterTime: 0,
  // One-shot guards
  firstVisitDone: false,
  referrerChecked: false,
  holidayChecked: false,
  pageBubbleDone: {},
  // Visibility tracking
  _hiddenTime: 0,
  // Konami
  _konamiIdx: 0,
  // Theme handler ref (must be stable for removeEventListener)
  _onThemeChange: null,
  // One-shot guards
  _weatherChecked: false,
  _lastRemindedSongId: null,
  // Cleanup refs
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

function bubble(text, opts = {}) {
  if (S.isChatOpen || S.isGameActive) return;
  eventBus.emit('pet:bubble', { text, ...opts });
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

// #1-6 每日首次访问
function checkFirstVisit() {
  if (S.firstVisitDone) return;
  S.firstVisitDone = true;
  const map = {
    morning: '早上好呀～今天也是元气满满的一天呢！',
    noon: '中午好～记得按时吃饭哦，别饿着肚子逛博客！',
    afternoon: '下午好～困了吗？来看篇文章提提神吧！',
    evening: '晚上好～今天过得怎么样？坐下来放松一下吧～',
    night: '这么晚了还没睡呀…要注意休息哦，主人会很担心你的！',
    late_night: '凌晨好…你是失眠了还是刚醒？不管怎样，我陪着你哦。',
  };
  bubble(map[period(hour())]);
}

// #7-10 停留时长触发
function checkIdle() {
  const m = idleMin();

  if (m >= 30 && !S.idle30Triggered) {
    S.idle30Triggered = true;
    bubble('你都逛了好久啦！要不要休息一下眼睛？我可以讲个笑话给你听～');
    return;
  }
  if (m >= 20 && !S.idle20Triggered) {
    S.idle20Triggered = true;
    eventBus.emit('pet:idle-deep', {});
    return;
  }
  if (m >= 10 && !S.idle10Triggered) {
    S.idle10Triggered = true;
    bubble('你还在吗？不会是睡着了吧…');
    expression('惊讶');
    return;
  }
  if (m >= 5 && !S.idle5Triggered) {
    S.idle5Triggered = true;
    randomArticle().then(a => {
      if (a) bubble(`说起来…你读过《${a.title}》吗？我觉得这篇文章写得挺有意思的～`);
    });
  }
}

// #11-12 页面可见性
function onVisibility() {
  if (document.hidden) {
    S._hiddenTime = Date.now();
  } else if (S._hiddenTime) {
    const away = (Date.now() - S._hiddenTime) / 60000;
    bubble(away >= 30 ? '你终于回来了！我都快无聊死了…' : '欢迎回来！我还以为你走了呢～');
    S._hiddenTime = 0;
  }
}

// #13-16 暗/亮色切换
function onThemeChange(theme) {
  const night = hour() >= 18 || hour() < 6;
  if (theme === 'dark') {
    bubble(night ? '天黑了～切换到暗色模式保护眼睛吧，我会一直陪着你的！'
                 : '咦，大白天的怎么切暗色模式？是想专注看文章吗？');
  } else {
    bubble(night ? '这么晚了还切亮色？小心眼睛疲劳哦…'
                 : '天亮啦！元气满满地开始吧！');
  }
}

// #23-30 页面/内容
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
        if (title && title.length < 60) {
          bubble(`这篇文章讲的是关于《${title}》的，需要我给你总结一下要点吗？`);
        } else {
          bubble('这篇文章很有意思呢！需要我给你总结一下要点吗？');
        }
      }
    }, 10000);
  } else if (path.includes('/gallery/') && !path.includes('/upload')) {
    bubble('这些照片记录了好多美好的回忆呢！你想听我讲讲其中哪一张的故事吗？');
  } else if (path.includes('/archives')) {
    bubble('哇，写了这么多篇文章！主人的知识宝库越来越丰富了～');
  } else if (path.includes('/about')) {
    bubble('想了解我的主人吗？他可是个很有趣的人呢！');
  }
}

// #24-25 滚动到底
function onScroll() {
  if (S.scrolledToBottom || !S._onArticlePage) return;
  const bottom = window.innerHeight + window.scrollY >= document.body.offsetHeight - 120;
  if (!bottom) return;
  S.scrolledToBottom = true;
  bubble('读完啦！这篇写得真好～这也是主人最爱的文章之一呢。');
  const text = document.querySelector('.article-content')?.textContent || '';
  if (text.length > 5000) {
    later(() => bubble('这篇写得好长！辛苦你啦，来揉揉眼睛～'), 3500);
  }
}

// #29 首页点击文章
function onArticleClick() {
  if (S.currentPath === '/' || S.currentPath === '') {
    bubble('这篇选得好！慢慢看哦～');
  }
}

// #30 返回首页
function onReturnHome(newPath) {
  if ((newPath === '/' || newPath === '') && S.currentPath.includes('/article/')) {
    later(() => bubble('看完回来啦？觉得那篇文章怎么样？'), 1500);
  }
}

// #31-35 单击计数 (petInteraction 发射 pet:click)
function onClick(count) {
  // count 1-2 handled visually by Track A
  if (count === 3) {
    part('Part4', true);
    bubble('喂喂喂！不要一直戳我啦！再戳我就…就给你推荐一篇文章好了！');
    expression('生气');
  } else if (count === 4) {
    part('Part4', true);
    randomArticle().then(a => {
      bubble(a ? `还戳！你是小孩子吗！罚你去读那篇关于${a.title}的文章！` : '还戳！你是小孩子吗！');
    });
    expression('生气');
  } else if (count >= 5) {
    part('Part5', true, 5000);
    bubble('…………');
  }
}

// #37 长按
function onLongpress() {
  bubble('唔…别摸那里啦！好痒…');
}

// #38-38a 拖拽
function onDrag(isFirst) {
  bubble(isFirst ? '嘿！想把我挪走？我才不会离开这里呢～'
                 : '好吧好吧，这里也不错～');
  if (!isFirst) S.dragCount++;
}

// #40 点赞 (hook: listens for custom event)
function onLike() {
  bubble('谢谢你的赞呀！主人在后台看到一定会很开心的！');
}

// #41 评论
function onComment() {
  bubble('有新评论啦！你的想法真棒～主人看到会回复你的！');
}

// #42-46 音乐
function onMusicEvent(type, data) {
  switch (type) {
    case 'play':
      S.musicPlaying = true;
      if (data?.songId && data.songId !== S._lastRemindedSongId) {
        S._lastRemindedSongId = data.songId;
        bubble('开始播放啦~ 系统音量调到 20% 左右就够了哦！');
      }
      break;
    case 'volume':
      if (data?.volume > 0.5) bubble('音量有点大诶…要不要调小一点？像咖啡馆那种感觉最舒服了～');
      break;
    case 'pause':
      bubble('不听了？也是，安静一会儿也挺好的。');
      S.musicPlaying = false;
      break;
    case 'skip': {
      const pool = ['这首也好听！', '换个风格也不错～', '这首是主人最近爱听的哦！'];
      bubble(pool[Math.floor(Math.random() * pool.length)]);
      break;
    }
    case 'end':
      bubble('播放列表播完啦～还想听的话，可以重新开始哦。');
      S.musicPlaying = false;
      break;
  }
}

// #47-53 节日
function checkHoliday() {
  if (S.holidayChecked) return;
  S.holidayChecked = true;
  const t = new Date();
  const m = t.getMonth() + 1, d = t.getDate();
  const map = {
    '1-1': '新年快乐！今年也要常来看我和主人哦～',
    '2-14': '今天是情人节呢！不管有没有对象，今天都要开心哦～',
    '12-25': 'Merry Christmas！主人给你准备了什么礼物呢？',
  };
  if (m === 10 && d >= 1 && d <= 7) {
    bubble('国庆假期快乐！出去玩了吗？还是一样宅在家看博客？');
  } else if (map[`${m}-${d}`]) {
    bubble(map[`${m}-${d}`]);
  }
  // #48 用户生日 — 需要 PetState 中记录用户生日，暂未实现
  // #49 春节（农历正月初一）、#51 中秋节（农历八月十五）— 需要农历计算库，暂未实现
}

// #17-22 天气触发 — 从后端获取天气数据后匹配预设文本
function checkWeather() {
  if (S._weatherChecked) return;
  S._weatherChecked = true;
  fetch('/api/pet/weather/')
    .then(r => r.json())
    .then(data => {
      if (data.available && data.bubble) {
        bubble(data.bubble);
      }
    })
    .catch(() => {});
}

// #54-64 随机闲聊 (每5分钟 10%概率)
function checkRandomChatter() {
  if (S.isChatOpen || S.isGameActive) return;
  const now = Date.now();
  if (now - S.lastIdleChatterTime < 300000) return;
  if (Math.random() > 0.1) { S.lastIdleChatterTime = now; return; }
  S.lastIdleChatterTime = now;

  const m = idleMin();
  if (m < 5) return;

  // #64: 15分钟无交互
  if (m >= 15 && S.idleChatterCount < 2) {
    bubble('你是不是把我忘了…（委屈）');
    expression('sad');
    S.idleChatterCount++;
    return;
  }

  const pool = [
    '你今天心情怎么样呀？想聊天的话双击我就好～',
    '你知道吗，写博客是一件很浪漫的事情呢。',
    '我刚刚偷偷数了一下，主人的博客已经写了好多文章了呢！',
    '有时候主人会半夜爬起来改bug，真是个拼命三郎…',
    '你在看什么文章呀？分享给我听听？',
    '我刚刚做了个梦，梦见主人的博客有10万粉丝了！',
    '今天有没有发生什么有趣的事情呀？',
    '听说喝咖啡和看博客更配哦～',
    '主人的编程水平又进步了！虽然我也不知道他是怎么做到的…',
    '你有没有发现博客又多了些新功能？嘿嘿～',
  ];
  bubble(pool[Math.floor(Math.random() * pool.length)]);
  S.idleChatterCount++;
}

// #65-69 小游戏
function onGameEvent(type) {
  switch (type) {
    case 'menu-open':
      bubble('想玩什么游戏？我可是游戏高手哦！');
      break;
    case 'rps-win':
      bubble(['你赢了！运气太好了吧！', '不错不错，加经验啦！', '哼，这次算你厉害！'][Math.floor(Math.random() * 3)]);
      break;
    case 'rps-lose':
      bubble(['哈哈，你输了！别灰心，再试试？', '胜败乃兵家常事！大概吧…', '要不要我放点水？'][Math.floor(Math.random() * 3)]);
      break;
    case 'quiz-correct':
      bubble('答对了！知识面很广嘛！');
      break;
    case 'quiz-wrong':
      bubble('答错啦～不过没关系，现在知道正确答案了吧！');
      break;
  }
}

// #70 外部引荐
function checkReferrer() {
  if (S.referrerChecked) return;
  S.referrerChecked = true;
  if (document.referrer && !document.referrer.includes(window.location.hostname)) {
    bubble('欢迎来到主人的博客！第一次来吗？让我带你逛逛吧～');
  }
}

// #71 窗口大小变化
let _resizeDebounce = null;
function onResize() {
  clearTimeout(_resizeDebounce);
  _resizeDebounce = later(() => {
    bubble('咦，窗口大小变了？没关系我能适应！');
  }, 2000);
}

// #72-73 网络状态
function onOffline() { bubble('糟糕，网络好像断开了…不过我还是会陪着你的！'); }
function onOnline() { bubble('网络恢复啦！太好了！'); }

// #74 Konami Code
function onKonamiKey(e) {
  if (e.key === KONAMI[S._konamiIdx]) {
    S._konamiIdx++;
    if (S._konamiIdx === KONAMI.length) {
      S._konamiIdx = 0;
      bubble('你居然发现了秘籍！不愧是资深玩家呢～');
      part('Part6', true, 5000);
    }
  } else {
    S._konamiIdx = e.key === KONAMI[0] ? 1 : 0;
  }
}

// #75-79 等级/养成
function onLevelUp({ newLevel }) {
  bubble(`恭喜你升到Lv.${newLevel}啦！离我更近一步了呢～`);
  if (newLevel >= 10) later(() => bubble('Lv10！你是最忠实的访客之一了！主人一定也很想认识你～'), 3000);
  else if (newLevel >= 5) later(() => bubble('Lv5达成！可以解锁自定义配件搭配了哦！'), 3000);
  else if (newLevel >= 3) later(() => bubble('已经Lv3了！你算是我的好朋友啦！'), 3000);
}

function onConsecutiveDays({ days }) {
  if (days > 0 && days % 7 === 0) {
    bubble('你已经连续7天来看我啦！是喜欢上我了吗？');
  }
}

// #80-82 LLM 错误
function onLLMError(type) {
  const map = {
    timeout: '唔…我的脑袋好像卡住了，等一下再试试吧？',
    error: '唔…我的脑袋好像卡住了，等一下再试试吧？',
    'token-exhausted': '你今天跟我说了太多话啦，我的小脑瓜要过载了…明天再来聊吧！经验多了以后每天能说的话就更多了哦～',
    'not-logged-in': '登录之后才能和我聊天哦！主人说这是为了我好…',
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

  // 活动事件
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

  // EventBus
  S._unsubs = [
    eventBus.on('pet:click', ({ count }) => onClick(count)),
    eventBus.on('pet:longpress', onLongpress),
    eventBus.on('pet:drag', ({ isFirst }) => onDrag(isFirst)),
    eventBus.on('pet:chat-open', () => { S.isChatOpen = true; }),
    eventBus.on('pet:chat-close', () => { S.isChatOpen = false; }),
    eventBus.on('pet:game-active', v => { S.isGameActive = v; }),
    eventBus.on('pet:music-event', ({ type, data }) => onMusicEvent(type, data)),
    eventBus.on('pet:level-up', onLevelUp),
    eventBus.on('pet:llm-error', ({ type }) => onLLMError(type)),
    eventBus.on('pet:game-event', ({ type }) => onGameEvent(type)),
    eventBus.on('pet:consecutive-days', onConsecutiveDays),
    // 点赞/评论 hooks — 由页面脚本按需发射
    eventBus.on('pet:like', onLike),
    eventBus.on('pet:comment', onComment),
  ];

  // Weather effect notification
  S._onWeatherStart = (e) => {
    const messages = {
      rain: '外面下雨了呢，听雨声写代码是不是很惬意~',
      snow: '下雪了！好浪漫啊，注意保暖哦~',
      meteor: '快看！流星！快许愿！'
    };
    const msg = messages[e.detail?.type];
    if (msg && !S._weatherBubbleShown) {
      S._weatherBubbleShown = true;
      bubble(msg);
      later(() => { S._weatherBubbleShown = false; }, 600000); // 10 minutes cooldown
    }
  };
  window.addEventListener('pet:weather-start', S._onWeatherStart);

  // 初始检查
  later(checkFirstVisit, 800);
  later(checkReferrer, 2000);
  later(() => checkHoliday(), 1000);
  later(() => onPageEnter(S.currentPath), 1200);
  later(() => checkWeather(), 3000);  // 天气 API 稍晚调用，避免阻塞首屏

  // 文章点击监听 (首页)
  document.body.addEventListener('click', e => {
    const link = e.target.closest('a[href*="/article/"]');
    if (link) onArticleClick();
  }, { passive: true });

  // HTMX 导航后重检页面
  document.body.addEventListener('htmx:afterSwap', () => {
    const prev = S.currentPath;
    S.currentPath = window.location.pathname;
    S.scrolledToBottom = false;
    S._onArticlePage = S.currentPath.includes('/article/');
    onReturnHome(S.currentPath);
    later(() => onPageEnter(S.currentPath), 1200);
  });

  // 5分钟周期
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
