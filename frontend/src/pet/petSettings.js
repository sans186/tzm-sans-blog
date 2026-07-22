/**
 * 桌宠设置面板 — Alpine 组件
 * 右键桌宠打开, 含大小滑块 + 记忆开关 + 人设选择器 + 关于信息
 * 设置保存到 localStorage
 */
import eventBus from './eventBus.js';
import { getCurrentPersonality, setPersonality, getPersonalityList } from './personality.js';

document.addEventListener('alpine:init', () => {
  Alpine.data('petSettings', () => ({
    open: false,
    petSize: 1.0,
    memoryEnabled: false,
    currentPersonality: 'default',
    personalityList: [],
    version: '2.0.0',

    init() {
      const self = this;
      const saved = this._load();
      this.petSize = saved.petSize || 1.0;
      this.memoryEnabled = saved.memoryEnabled || false;
      this.currentPersonality = getCurrentPersonality();
      this.personalityList = getPersonalityList();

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
      this.currentPersonality = getCurrentPersonality();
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

    onPersonalityChange() {
      setPersonality(this.currentPersonality);
      this._save();
      eventBus.emit('pet:personality-changed', { personality: this.currentPersonality });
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
        personality: this.currentPersonality,
      }));
    },
  }));

  /** 人设选择器 — 个人中心独立组件 */
  Alpine.data('petPersonality', () => ({
    selectedPersonality: 'default',
    savedPersonality: 'default',
    personalityList: [],
    saved: false,
    _saveTimer: null,

    get isChanged() {
      return this.selectedPersonality !== this.savedPersonality;
    },

    init() {
      const current = getCurrentPersonality();
      this.selectedPersonality = current;
      this.savedPersonality = current;
      this.personalityList = getPersonalityList();
    },

    confirmPersonality() {
      if (!this.isChanged) return;
      setPersonality(this.selectedPersonality);
      this.savedPersonality = this.selectedPersonality;
      eventBus.emit('pet:personality-changed', { personality: this.selectedPersonality });
      this.saved = true;
      if (this._saveTimer) clearTimeout(this._saveTimer);
      this._saveTimer = setTimeout(() => { this.saved = false; }, 2000);
    },
  }));
});
