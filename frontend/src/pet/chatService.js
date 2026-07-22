/**
 * 桌宠对话服务 — SSE 流式请求
 * 30s 超时, 1 次重试
 */
import { getCurrentPersonality } from './personality.js';

const CHAT_URL = '/api/pet/chat/';
const TIMEOUT_MS = 30000;
const MAX_RETRIES = 1;

function getCsrfToken() {
  const el = document.querySelector('[name=csrfmiddlewaretoken]');
  return el ? el.value : '';
}

/**
 * 发送流式对话消息
 * @param {string} message - 用户消息
 * @param {Array} history - 历史消息 [{role, content}, ...]
 * @param {Object} callbacks - { onChunk(content), onDone(), onError(msg) }
 */
export async function sendMessage(message, history = [], callbacks = {}) {
  const { onChunk, onDone, onError } = callbacks;

  const abortController = new AbortController();
  const timeoutId = setTimeout(() => abortController.abort(), TIMEOUT_MS);

  let lastError = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const resp = await fetch(CHAT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRFToken': getCsrfToken(),
        },
        body: JSON.stringify({ message, history, personality: getCurrentPersonality() }),
        signal: abortController.signal,
      });

      clearTimeout(timeoutId);

      if (resp.status === 401) {
        onError && onError('请先登录后再和我聊天吧~');
        return;
      }
      if (resp.status === 429) {
        onError && onError('今天的Token用完了喵~明天再来找我聊天吧！');
        return;
      }
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        onError && onError(errData.error || '呜…好像出了点问题~');
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const dataStr = line.slice(6).trim();
          if (!dataStr) continue;

          try {
            const data = JSON.parse(dataStr);
            if (data.error) {
              onError && onError(data.text || data.error);
              return;
            }
            if (data.content && onChunk) {
              onChunk(data.content);
            }
            if (data.done && onDone) {
              onDone();
              return;
            }
          } catch (e) {
            // JSON parse error on a chunk, skip
          }
        }
      }

      onDone && onDone();
      return;

    } catch (e) {
      clearTimeout(timeoutId);
      if (e.name === 'AbortError') {
        lastError = '请求超时了，请再试一次吧~';
      } else {
        lastError = '网络好像不太稳定呢…';
      }
    }
  }

  // 所有重试都失败了
  onError && onError(lastError || '呜…好像出了点问题~');
}

/**
 * 获取桌宠状态
 * @returns {Promise<Object>}
 */
export async function fetchPetState() {
  const resp = await fetch('/api/pet/state/');
  return resp.json();
}

/**
 * 获取 Token 状态
 * @returns {Promise<Object>}
 */
export async function fetchTokenStatus() {
  const resp = await fetch('/api/pet/token-status/');
  return resp.json();
}

/**
 * 更新桌宠状态
 * @param {Object} data - 要更新的字段
 */
export async function updatePetState(data) {
  const resp = await fetch('/api/pet/state/update/', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRFToken': getCsrfToken(),
    },
    body: JSON.stringify(data),
  });
  return resp.json();
}
