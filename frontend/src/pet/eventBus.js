/**
 * 桌宠模块事件总线 — 解耦各子模块通信
 */
const listeners = {};

const eventBus = {
  on(event, fn) {
    (listeners[event] || (listeners[event] = [])).push(fn);
    return () => this.off(event, fn);
  },

  off(event, fn) {
    const ls = listeners[event];
    if (!ls) return;
    listeners[event] = ls.filter(f => f !== fn);
  },

  emit(event, payload) {
    (listeners[event] || []).forEach(fn => {
      try { fn(payload); } catch (e) { console.error(`[eventBus] ${event}:`, e); }
    });
  },

  once(event, fn) {
    const wrapper = (payload) => { fn(payload); this.off(event, wrapper); };
    return this.on(event, wrapper);
  },

  clear() {
    Object.keys(listeners).forEach(k => delete listeners[k]);
  },
};

export default eventBus;
