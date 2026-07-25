/**
 * 桌宠设置面板 + 人设选择器 Alpine 组件
 * 通过 main.js 注册，与项目其他组件保持一致的注册模式
 */
import eventBus from './eventBus.js';
import { getCurrentPersonality, setPersonality, getPersonalityList } from './personality.js';

// ── 设置面板（右键打开）───────────────────────────────────

export function petSettings() {
  return {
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
      } catch (e) { return {}; }
    },

    _save() {
      localStorage.setItem('pet-settings', JSON.stringify({
        petSize: this.petSize,
        memoryEnabled: this.memoryEnabled,
        personality: this.currentPersonality,
      }));
    },
  };
}

// ── 人设选择器（个人中心）─────────────────────────────────

export function petPersonality() {
  const current = getCurrentPersonality();
  return {
    selectedPersonality: current,
    savedPersonality: current,
    personalityList: getPersonalityList(),
    saved: false,
    isChanged: false,
    _saveTimer: null,

    init() {
      this.isChanged = false;
      // x-model 初始化时 x-for 选项尚未渲染，select 无法匹配 model 值
      // $nextTick 后选项已就绪，直接设置 DOM value 强制同步显示
      const saved = this.savedPersonality;
      this.$nextTick(() => {
        const select = this.$el.querySelector('select');
        if (select) select.value = saved;
      });
    },

    onSelectChange() {
      this.isChanged = this.selectedPersonality !== this.savedPersonality;
    },

    confirmPersonality() {
      if (!this.isChanged) return;
      setPersonality(this.selectedPersonality);
      this.savedPersonality = this.selectedPersonality;
      this.isChanged = false;
      eventBus.emit('pet:personality-changed', { personality: this.selectedPersonality });
      this.saved = true;
      if (this._saveTimer) clearTimeout(this._saveTimer);
      this._saveTimer = setTimeout(() => { this.saved = false; }, 2000);
    },
  };
}

// ── 暴露到 window，确保 Alpine 可以访问 ──────────────────
if (typeof window !== 'undefined') {
  window.__petPersonality = { getCurrentPersonality, setPersonality, getPersonalityList };
}
