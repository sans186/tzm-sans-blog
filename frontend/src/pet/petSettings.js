/**
 * 桌宠设置面板 — Alpine 组件
 * 右键桌宠打开, 含大小滑块 + 记忆开关 + 关于信息
 * 设置保存到 localStorage
 */
import eventBus from './eventBus.js';

document.addEventListener('alpine:init', () => {
  Alpine.data('petSettings', () => ({
    open: false,
    petSize: 1.0,
    memoryEnabled: false,
    version: '1.0.0',

    init() {
      const self = this;
      const saved = this._load();
      this.petSize = saved.petSize || 1.0;
      this.memoryEnabled = saved.memoryEnabled || false;

      // Sync slider when wheel zoom changes
      this._onInteraction = (data) => {
        if (data.type === 'wheel' && data.scale !== undefined) {
          self.petSize = data.scale;
        }
      };
      eventBus.on('pet:interaction', this._onInteraction);
    },

    destroy() {
      if (this._onInteraction) {
        eventBus.off('pet:interaction', this._onInteraction);
      }
    },

    openPanel() {
      this.init();
      this.open = true;
      eventBus.emit('pet:settings:opened');
    },

    closePanel() {
      this.open = false;
      this._save();
      eventBus.emit('pet:settings:closed');
    },

    onSizeChange() {
      this._save();
      eventBus.emit('pet:settings', {
        petSize: this.petSize,
        memoryEnabled: this.memoryEnabled,
      });
    },

    onMemoryToggle() {
      this._save();
      eventBus.emit('pet:settings', {
        petSize: this.petSize,
        memoryEnabled: this.memoryEnabled,
      });
    },

    _load() {
      try {
        return JSON.parse(localStorage.getItem('pet-settings') || '{}');
      } catch (e) {
        return {};
      }
    },

    _save() {
      localStorage.setItem('pet-settings', JSON.stringify({
        petSize: this.petSize,
        memoryEnabled: this.memoryEnabled,
      }));
    },
  }));
});
