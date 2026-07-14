/**
 * 桌宠对话气泡面板 — Alpine 组件
 * 双击桌宠打开, 含记忆开关 + 配件 Tab (Lv5 解锁)
 */
import { sendMessage, fetchPetState, updatePetState } from './chatService.js';
import eventBus from './eventBus.js';

const ACCESSORY_DEFS = [
  { id: 'Part17', name: '帽子', emoji: '🎩' },
  { id: 'Part18', name: '猫耳', emoji: '🐱' },
  { id: 'Part7', name: '墨镜', emoji: '🕶️' },
  { id: 'Part9', name: '黑框眼镜', emoji: '👓' },
  { id: 'Part16', name: '头饰', emoji: '💐' },
  { id: 'Part24', name: '后头饰', emoji: '🎀' },
  { id: 'Part12', name: '挂饰', emoji: '📿' },
  { id: 'Part53', name: '披风', emoji: '🧣' },
];

document.addEventListener('alpine:init', () => {
  Alpine.data('petChat', () => ({
    open: false,
    messages: [],
    input: '',
    loading: false,
    memoryEnabled: false,
    petState: null,
    activeTab: 'chat', // 'chat' | 'accessories'
    currentAccessories: {},
    _typewriterTimer: null,

    get showAccessoriesTab() {
      return this.petState && this.petState.level >= 5;
    },

    get isLoggedIn() {
      return window.USER_IS_AUTHENTICATED || false;
    },

    get remainingTokens() {
      if (!this.petState) return '...';
      const val = this.petState.daily_token_remaining;
      if (val === null || val === undefined) return '∞';
      return val || 0;
    },

    get tokenLimit() {
      if (!this.petState) return '...';
      const val = this.petState.daily_token_limit;
      if (val === null || val === undefined) return '∞';
      return val || 0;
    },

    async openPanel() {
      if (this.open) return;
      this.open = true;
      this.activeTab = 'chat';

      // 检查登录状态：未登录用户仅显示登录提示
      if (!this.isLoggedIn) {
        this.messages = [{
          role: 'assistant',
          content: '请先登录再和洛茜聊天哦~',
          typing: false
        }];
        this.petState = { level: 1, daily_token_remaining: 0, daily_token_limit: 0 };
        eventBus.emit('chat:opened');
        return;
      }

      // 加载状态
      try {
        const state = await fetchPetState();
        this.petState = state;
        this.memoryEnabled = state.memory_enabled || false;
        this.currentAccessories = state.accessories || {};
        if (state.memory && Object.keys(state.memory).length > 0) {
          this.messages = [];
        }
      } catch (e) {
        this.petState = { level: 1, daily_token_remaining: 0, daily_token_limit: 0 };
      }

      // 打招呼
      if (this.messages.length === 0) {
        this.addMessage('assistant', '嗨~ 我是洛茜！有什么想聊的吗？', false);
      }

      eventBus.emit('chat:opened');
    },

    closePanel() {
      this._clearTypewriter();
      this.open = false;
      eventBus.emit('chat:closed');
    },

    toggleMemory() {
      this.memoryEnabled = !this.memoryEnabled;
      updatePetState({ memory_enabled: this.memoryEnabled }).catch(() => {});
    },

    toggleAccessory(partId) {
      const current = this.currentAccessories[partId] || false;
      this.currentAccessories[partId] = !current;
      updatePetState({ accessories: this.currentAccessories }).catch(() => {});
      eventBus.emit('pet:accessories', this.currentAccessories);
    },

    async sendMessage() {
      const text = this.input.trim();
      if (!text || this.loading) return;

      this.input = '';
      this.addMessage('user', text, false);
      this.loading = true;
      this.addMessage('assistant', '', true); // typing placeholder

      const history = this.messages
        .filter(m => !m.typing && m.content)
        .slice(0, -1) // exclude the placeholder
        .map(m => ({ role: m.role, content: m.content }));

      await sendMessage(text, history, {
        onChunk: (content) => {
          this._appendToLastAssistant(content);
        },
        onDone: () => {
          const last = this.messages[this.messages.length - 1];
          if (last && last.role === 'assistant') {
            last.typing = false;
          }
          this.loading = false;
          // 刷新状态获取最新 token 信息
          fetchPetState().then(s => { this.petState = s; }).catch(() => {});
          eventBus.emit('chat:message:sent');
        },
        onError: (msg) => {
          const last = this.messages[this.messages.length - 1];
          if (last && last.role === 'assistant') {
            last.content = msg;
            last.typing = false;
          }
          this.loading = false;
        },
      });
    },

    addMessage(role, content, typing = false) {
      this.messages.push({ role, content, typing });
      this.$nextTick(() => {
        const el = this.$el.querySelector('.pet-chat-messages');
        if (el) el.scrollTop = el.scrollHeight;
      });
    },

    _appendToLastAssistant(content) {
      if (this._typewriterTimer) {
        clearTimeout(this._typewriterTimer);
      }
      const last = this.messages[this.messages.length - 1];
      if (last && last.role === 'assistant') {
        last.content += content;
        last.typing = true;
        // typing indicator removed once content appears
        if (last.content.length > 10) last.typing = false;
        this.$nextTick(() => {
          const el = this.$el.querySelector('.pet-chat-messages');
          if (el) el.scrollTop = el.scrollHeight;
        });
      }
    },

    _clearTypewriter() {
      if (this._typewriterTimer) {
        clearTimeout(this._typewriterTimer);
        this._typewriterTimer = null;
      }
    },

    onKeydown(e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.sendMessage();
      }
    },

    // Expose accessory definitions for template
    get accessories() {
      return ACCESSORY_DEFS;
    },

    isAccessoryActive(partId) {
      return !!this.currentAccessories[partId];
    },

    launchGame(gameId) {
      // setTimeout(0) 脱离 Alpine @click 的批量更新周期，
      // 否则 openGame() 的响应式变更会被吞掉不渲染
      setTimeout(() => {
        eventBus.emit('pet:launch-game', { game: gameId });
      }, 0);
    },

    destroy() {
      this._clearTypewriter();
    },
  }));
});
