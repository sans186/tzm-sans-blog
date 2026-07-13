/**
 * 桌宠自动触发对话气泡 — 非交互式文字提示
 * 监听 pet:bubble 事件, 在桌宠旁展示文本, 自动消失
 */
import eventBus from './eventBus.js';

document.addEventListener('alpine:init', () => {
  Alpine.data('speechBubble', () => ({
    visible: false,
    text: '',
    timer: null,

    init() {
      this._onBubble = (data) => {
        if (data && data.text) {
          this.show(data.text, data.duration || 5000);
        }
      };
      eventBus.on('pet:bubble', this._onBubble);
    },

    show(text, duration) {
      if (this.timer) clearTimeout(this.timer);
      this.text = text;
      this.visible = true;
      this.timer = setTimeout(() => {
        this.visible = false;
        this.timer = null;
      }, duration);
    },

    destroy() {
      if (this.timer) clearTimeout(this.timer);
      if (this._onBubble) {
        eventBus.off('pet:bubble', this._onBubble);
      }
    },
  }));
});
