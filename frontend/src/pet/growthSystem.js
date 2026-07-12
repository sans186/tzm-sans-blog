/**
 * 养成系统 — 经验/等级/日上限管理 + API 同步
 *
 * 等级公式: level = floor(sqrt(exp / 10)) + 1
 *
 * 日经验上限:
 *   猜拳赢 30 (10次×3) | 猜拳输 15 (15次×1)
 *   接金平糖 40 (20颗×2) | 满10奖励 15 (3次×5)
 *   百科对 30 (6题×5) | 百科错 10 (10题×1)
 *   聊天 20 (20条×1) | 每日首访 3 (1次×3)
 *
 * 期望事件:
 *   监听: pet:add-exp → { amount, category }
 *   发射: pet:exp-gain → { amount, category, total, level }
 *   发射: pet:level-up → { oldLevel, newLevel, exp }
 *   发射: pet:state-ready → { level, exp, ... }
 */
import eventBus from './eventBus.js';

const API_BASE = '/api/pet';

const DAILY_CAPS = {
  rock_paper_scissors_win: 30,
  rock_paper_scissors_lose: 15,
  candy_catch: 40,
  candy_catch_bonus: 15,
  quiz_correct: 30,
  quiz_wrong: 10,
  chat: 20,
  daily_visit: 3,
};

function calcLevel(exp) {
  return Math.floor(Math.sqrt(exp / 10)) + 1;
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

const state = {
  level: 1,
  exp: 0,
  dailyExpRPS: 0,
  dailyExpCandy: 0,
  dailyExpQuiz: 0,
  dailyExpChat: 0,
  dailyExpDate: null,
  dailyVisitDone: false,
  consecutiveDays: 0,
  initialized: false,
};

let _fetchPromise = null;

async function fetchState() {
  if (_fetchPromise) return _fetchPromise;
  _fetchPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/state/`);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    } finally {
      _fetchPromise = null;
    }
  })();
  return _fetchPromise;
}

async function syncToServer(updates) {
  try {
    await fetch(`${API_BASE}/state/update/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': getCSRF() },
      body: JSON.stringify(updates),
    });
  } catch (e) {
    // Server sync is best-effort; state is held client-side
  }
}

function getCSRF() {
  const el = document.querySelector('[name=csrfmiddlewaretoken]');
  return el ? el.value : '';
}

function resetDailyIfNeeded() {
  const today = todayStr();
  if (state.dailyExpDate !== today) {
    state.dailyExpRPS = 0;
    state.dailyExpCandy = 0;
    state.dailyExpQuiz = 0;
    state.dailyExpChat = 0;
    state.dailyExpDate = today;
    state.dailyVisitDone = false;
  }
}

/**
 * @param {number} amount
 * @param {string} category — rps_win|rps_lose|candy|candy_bonus|quiz_correct|quiz_wrong|chat|daily_visit
 * @returns {{ capped: boolean, levelUp?: boolean, newLevel?: number, oldLevel?: number }}
 */
async function addExp(amount, category) {
  resetDailyIfNeeded();

  const capMap = {
    rps_win: ['rock_paper_scissors_win', 'dailyExpRPS'],
    rps_lose: ['rock_paper_scissors_lose', 'dailyExpRPS'],
    candy: ['candy_catch', 'dailyExpCandy'],
    candy_bonus: ['candy_catch_bonus', 'dailyExpCandy'],
    quiz_correct: ['quiz_correct', 'dailyExpQuiz'],
    quiz_wrong: ['quiz_wrong', 'dailyExpQuiz'],
    chat: ['chat', 'dailyExpChat'],
    daily_visit: ['daily_visit', null],
  };

  const mapping = capMap[category];
  if (!mapping) return { capped: false };

  const [capKey, dailyKey] = mapping;

  if (dailyKey && state[dailyKey] >= DAILY_CAPS[capKey]) {
    return { capped: true };
  }

  const oldLevel = state.level;
  state.exp += amount;
  if (dailyKey) state[dailyKey] += amount;

  const newLevel = calcLevel(state.exp);
  state.level = newLevel;

  eventBus.emit('pet:exp-gain', { amount, category, total: state.exp, level: state.level });

  const didLevelUp = newLevel > oldLevel;
  if (didLevelUp) {
    eventBus.emit('pet:level-up', { oldLevel, newLevel, exp: state.exp });
  }

  // Best-effort server sync
  const updates = { exp: state.exp, level: state.level, daily_exp_date: state.dailyExpDate };
  switch (category) {
    case 'rps_win': case 'rps_lose':
      updates.daily_exp_rock_paper_scissors = state.dailyExpRPS; break;
    case 'candy': case 'candy_bonus':
      updates.daily_exp_candy_catch = state.dailyExpCandy; break;
    case 'quiz_correct': case 'quiz_wrong':
      updates.daily_exp_quiz = state.dailyExpQuiz; break;
    case 'chat':
      updates.daily_exp_chat = state.dailyExpChat; break;
  }
  syncToServer(updates);

  return { capped: false, levelUp: didLevelUp, newLevel, oldLevel };
}

export function init() {
  fetchState().then(data => {
    if (data && Object.keys(data).length > 0) {
      state.level = data.level ?? 1;
      state.exp = data.exp ?? 0;
      state.dailyExpRPS = data.daily_exp_rock_paper_scissors ?? 0;
      state.dailyExpCandy = data.daily_exp_candy_catch ?? 0;
      state.dailyExpQuiz = data.daily_exp_quiz ?? 0;
      state.dailyExpChat = data.daily_exp_chat ?? 0;
      state.dailyExpDate = data.daily_exp_date ?? null;
      state.consecutiveDays = data.consecutive_days ?? 0;
      state.initialized = true;
    }
    eventBus.emit('pet:state-ready', { ...state });
  });

  resetDailyIfNeeded();

  // Daily visit bonus (only once per real day)
  if (!state.dailyVisitDone) {
    state.dailyVisitDone = true;
    addExp(3, 'daily_visit');
  }

  eventBus.on('pet:add-exp', ({ amount, category }) => {
    addExp(amount, category);
  });
}

export function destroy() {
  // State stays in memory; no cleanup needed
}

export function getState() {
  return { ...state };
}

export function getLevelProgress() {
  const currentLevelExp = 10 * (state.level - 1) ** 2;
  const nextLevelExp = 10 * state.level ** 2;
  const intoCurrent = state.exp - currentLevelExp;
  const needTotal = nextLevelExp - currentLevelExp;
  const pct = needTotal > 0 ? Math.min(100, Math.max(0, Math.round(100 * intoCurrent / needTotal))) : 100;
  return {
    currentLevel: state.level,
    currentExp: state.exp,
    expForNext: nextLevelExp,
    expIntoLevel: intoCurrent,
    expNeeded: needTotal,
    percent: pct,
  };
}

export { calcLevel, DAILY_CAPS };
