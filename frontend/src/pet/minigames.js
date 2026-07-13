/**
 * 小游戏模块 — 猜拳 + 接金平糖 + 百科问答
 *
 * 全部默认解锁，不耗 Token（百科问答除外）。
 * 接金平糖期间暂停自动触发事件。
 *
 * Alpine 组件注册:
 *   petRPS()       — 猜拳 (石头剪刀布, 3局2胜)
 *   petCandyCatch() — 接金平糖 (Canvas, 30s)
 *   petQuiz()       — 百科问答 (领域选择 + 4选项)
 *
 * 发射事件:
 *   pet:add-exp → { amount, category }
 *   pet:game-active → bool
 *   pet:game-event → { type, data? }
 */
import eventBus from './eventBus.js';
import { getState } from './growthSystem.js';

// ═══════════════════════════════════════════════════════════
// 猜拳 (Rock-Paper-Scissors)
// ═══════════════════════════════════════════════════════════

const RPS_CHOICES = [
  { id: 'rock', emoji: '✊', label: '石头', beats: 'scissors' },
  { id: 'scissors', emoji: '✌️', label: '剪刀', beats: 'paper' },
  { id: 'paper', emoji: '✋', label: '布', beats: 'rock' },
];

function rpsResolve(playerId, aiId) {
  if (playerId === aiId) return 'draw';
  const playerChoice = RPS_CHOICES.find(c => c.id === playerId);
  return playerChoice.beats === aiId ? 'win' : 'lose';
}

export function petRPS() {
  return {
    open: false,
    phase: 'idle', // idle | result | over
    playerChoice: null,
    aiChoice: null,
    result: null, // win | lose | draw
    playerWins: 0,
    aiWins: 0,
    rounds: [],
    message: '',

    get roundDisplay() {
      return `第 ${this.rounds.length + 1} 局`;
    },
    get gameOver() {
      return this.playerWins >= 2 || this.aiWins >= 2;
    },

    openGame() {
      this.open = true;
      this.phase = 'idle';
      this.playerWins = 0;
      this.aiWins = 0;
      this.rounds = [];
      this.message = '';
      eventBus.emit('pet:game-active', true);
      eventBus.emit('pet:game-event', { type: 'menu-open' });
    },

    closeGame() {
      this.open = false;
      eventBus.emit('pet:game-active', false);
    },

    choose(choiceId) {
      if (this.phase !== 'idle' || this.gameOver) return;
      this.playerChoice = choiceId;

      // AI randomly picks
      const aiIdx = Math.floor(Math.random() * 3);
      this.aiChoice = RPS_CHOICES[aiIdx].id;

      const outcome = rpsResolve(choiceId, this.aiChoice);
      this.result = outcome;
      this.phase = 'result';

      if (outcome === 'win') {
        this.playerWins++;
        eventBus.emit('pet:add-exp', { amount: 3, category: 'rps_win' });
        eventBus.emit('pet:game-event', { type: 'rps-win' });
        this.message = '你赢了这一局！+3 exp';
      } else if (outcome === 'lose') {
        this.aiWins++;
        eventBus.emit('pet:add-exp', { amount: 1, category: 'rps_lose' });
        eventBus.emit('pet:game-event', { type: 'rps-lose' });
        this.message = '你输了这一局… +1 exp';
      } else {
        this.message = '平局！再来～';
      }

      this.rounds.push({ player: choiceId, ai: this.aiChoice, outcome });

      if (this.gameOver) {
        this.phase = 'over';
        this.message = this.playerWins >= 2
          ? `🎉 你赢了！${this.playerWins}:${this.aiWins}`
          : `😿 你输了… ${this.playerWins}:${this.aiWins}`;
      } else {
        // Auto-continue after 1.5s
        setTimeout(() => {
          if (this.open && !this.gameOver) {
            this.phase = 'idle';
            this.playerChoice = null;
            this.aiChoice = null;
            this.result = null;
            this.message = '';
          }
        }, 1500);
      }
    },

    choiceEmoji(id) {
      return RPS_CHOICES.find(c => c.id === id)?.emoji || '';
    },
    choiceLabel(id) {
      return RPS_CHOICES.find(c => c.id === id)?.label || '';
    },

    playAgain() {
      this.playerWins = 0;
      this.aiWins = 0;
      this.rounds = [];
      this.phase = 'idle';
      this.playerChoice = null;
      this.aiChoice = null;
      this.result = null;
      this.message = '';
    },
  };
}

// ═══════════════════════════════════════════════════════════
// 接金平糖 (Candy Catch)
// ═══════════════════════════════════════════════════════════

export function petCandyCatch() {
  return {
    open: false,
    phase: 'idle', // idle | playing | over
    score: 0,
    bonusCount: 0,
    timeLeft: 30,
    message: '',

    // Canvas
    canvas: null,
    ctx: null,
    _w: 0, _h: 0,
    _basketX: 0,
    _basketW: 64,
    _basketH: 48,
    _candies: [],
    _candyImg: null,
    _candyLoaded: false,
    _rafId: null,
    _timerId: null,
    _spawnId: null,
    _keys: {},
    _lastSpawn: 0,

    // 糖果颜色叠加（用同一张贴图 + 不同色相旋转模拟多种糖果）
    _candyHues: [0, 30, 60, 180, 270, 330],

    get canvasWidth() { return Math.min(480, window.innerWidth - 32); },
    get canvasHeight() { return 360; },

    openGame() {
      this.open = true;
      this.phase = 'idle';
      this.score = 0;
      this.bonusCount = 0;
      this.timeLeft = 30;
      this.message = '← → 或 A D 键移动篮子接住糖果！';
      eventBus.emit('pet:game-active', true);
      eventBus.emit('pet:game-event', { type: 'menu-open' });
      this.$nextTick(() => this._initCanvas());
    },

    closeGame() {
      this._cleanup();
      this.open = false;
      eventBus.emit('pet:game-active', false);
    },

    startGame() {
      this.phase = 'playing';
      this.score = 0;
      this.bonusCount = 0;
      this.timeLeft = 30;
      this._candies = [];
      this._lastSpawn = 0;
      this._startLoop();
      this._timerId = setInterval(() => {
        this.timeLeft--;
        if (this.timeLeft <= 0) this._endGame();
      }, 1000);
      this._spawnId = setInterval(() => this._spawnCandy(), 600);
    },

    _initCanvas() {
      this.canvas = this.$el.querySelector('canvas');
      if (!this.canvas) return;
      this.canvas.width = this.canvasWidth;
      this.canvas.height = this.canvasHeight;
      this.ctx = this.canvas.getContext('2d');
      this._w = this.canvas.width;
      this._h = this.canvas.height;
      this._basketX = this._w / 2;
      // 预加载糖果贴图
      if (!this._candyLoaded) {
        this._candyImg = new Image();
        this._candyImg.onload = () => { this._candyLoaded = true; };
        this._candyImg.onerror = () => { this._candyImg = null; };
        this._candyImg.src = '/static/pet/candy.png';
      }
    },

    _startLoop() {
      const onKeyDown = e => { this._keys[e.key] = true; };
      const onKeyUp = e => { this._keys[e.key] = false; };
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      this._keyCleanup = () => {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      };

      const loop = () => {
        if (this.phase !== 'playing') return;
        this._update();
        this._draw();
        this._rafId = requestAnimationFrame(loop);
      };
      this._rafId = requestAnimationFrame(loop);
    },

    _spawnCandy() {
      if (this.phase !== 'playing') return;
      const hueIdx = Math.floor(Math.random() * this._candyHues.length);
      this._candies.push({
        x: 20 + Math.random() * (this._w - 40),
        y: -20,
        r: 8 + Math.random() * 6,
        speed: 1.2 + Math.random() * 1.8,
        hueIdx: hueIdx,
        rotation: Math.random() * 360,
        rotSpeed: (Math.random() - 0.5) * 3,
      });
    },

    _update() {
      // Basket movement
      const speed = 6;
      if (this._keys['ArrowLeft'] || this._keys['a'] || this._keys['A']) this._basketX -= speed;
      if (this._keys['ArrowRight'] || this._keys['d'] || this._keys['D']) this._basketX += speed;
      this._basketX = Math.max(this._basketW / 2, Math.min(this._w - this._basketW / 2, this._basketX));

      // Candy falling
      for (let i = this._candies.length - 1; i >= 0; i--) {
        const c = this._candies[i];
        c.y += c.speed;
        c.rotation += c.rotSpeed;

        // Collision with basket
        const dx = Math.abs(c.x - this._basketX);
        const dy = c.y + c.r - (this._h - this._basketH);
        if (dy >= 0 && dy < 20 && dx < this._basketW / 2 + c.r) {
          this._candies.splice(i, 1);
          this.score++;
          eventBus.emit('pet:add-exp', { amount: 2, category: 'candy' });
          if (this.score > 0 && this.score % 10 === 0 && this.bonusCount < 3) {
            this.bonusCount++;
            eventBus.emit('pet:add-exp', { amount: 5, category: 'candy_bonus' });
            this.message = `🎉 满10颗！额外 +5 exp (${this.bonusCount}/3)`;
            setTimeout(() => { if (this.phase === 'playing') this.message = ''; }, 2000);
          }
          continue;
        }

        // Off screen
        if (c.y > this._h + 20) {
          this._candies.splice(i, 1);
        }
      }
    },

    _draw() {
      const ctx = this.ctx;
      if (!ctx) return;

      // Background
      ctx.fillStyle = 'rgba(30, 20, 50, 0.85)';
      ctx.fillRect(0, 0, this._w, this._h);

      // Gradient sky
      const grad = ctx.createLinearGradient(0, 0, 0, this._h);
      grad.addColorStop(0, 'rgba(40, 30, 60, 0.9)');
      grad.addColorStop(1, 'rgba(20, 10, 30, 0.9)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this._w, this._h);

      // Stars
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 20; i++) {
        const sx = (i * 137 + 50) % this._w;
        const sy = (i * 97 + 20) % (this._h * 0.5);
        const sr = 0.6 + (i % 3) * 0.4;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }

      // Candies — 优先使用贴图，回退到纯色圆形
      for (const c of this._candies) {
        const size = c.r * 2.2;
        if (this._candyLoaded && this._candyImg) {
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate((c.rotation * Math.PI) / 180);
          // 叠加色相
          const hue = this._candyHues[c.hueIdx] || 0;
          ctx.filter = `hue-rotate(${hue}deg) saturate(1.3)`;
          ctx.drawImage(this._candyImg, -size / 2, -size / 2, size, size);
          ctx.filter = 'none';
          // 柔光
          ctx.globalAlpha = 0.35;
          ctx.drawImage(this._candyImg, -size / 2 - 2, -size / 2 - 2, size + 4, size + 4);
          ctx.globalAlpha = 1;
          ctx.restore();
        } else {
          // 回退：纯色圆形
          const colors = ['#ff6b9d', '#ffa502', '#7bed9f', '#70a1ff', '#ff6348', '#eccc68'];
          ctx.fillStyle = colors[c.hueIdx] || '#ff6b9d';
          ctx.beginPath();
          ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = (colors[c.hueIdx] || '#ff6b9d') + '66';
          ctx.beginPath();
          ctx.arc(c.x, c.y, c.r + 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Basket
      const bx = this._basketX;
      const by = this._h - this._basketH;
      ctx.fillStyle = '#e8d5b7';
      ctx.beginPath();
      ctx.moveTo(bx - this._basketW / 2, by);
      ctx.quadraticCurveTo(bx - this._basketW / 2 - 4, by + this._basketH, bx, by + this._basketH + 4);
      ctx.quadraticCurveTo(bx + this._basketW / 2 + 4, by + this._basketH, bx + this._basketW / 2, by);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#c4a882';
      ctx.lineWidth = 2;
      ctx.stroke();
    },

    _endGame() {
      this.phase = 'over';
      this._cleanup();
      this.message = `游戏结束！接到了 ${this.score} 颗糖 🍬`;
    },

    _cleanup() {
      if (this._rafId) cancelAnimationFrame(this._rafId);
      if (this._timerId) clearInterval(this._timerId);
      if (this._spawnId) clearInterval(this._spawnId);
      if (this._keyCleanup) this._keyCleanup();
      this._rafId = null;
      this._timerId = null;
      this._spawnId = null;
      this._keyCleanup = null;
    },
  };
}

// ═══════════════════════════════════════════════════════════
// 百科问答 (Quiz)
// ═══════════════════════════════════════════════════════════

const QUIZ_CATEGORIES = [
  { id: 'history', label: '历史' },
  { id: 'geography', label: '地理' },
  { id: 'politics', label: '政治' },
  { id: 'sports', label: '体育' },
  { id: 'science', label: '科学' },
  { id: 'literature', label: '文学' },
];

// 本地备用题库（后端 API 不可用时使用）
const LOCAL_QUESTIONS = {
  history: [
    { q: '中国历史上第一个统一的封建王朝是？', opts: ['秦朝', '汉朝', '唐朝', '周朝'], answer: 0 },
    { q: '"贞观之治"是哪位皇帝的年号？', opts: ['李世民', '李渊', '李治', '李隆基'], answer: 0 },
    { q: '二战中日本偷袭珍珠港发生在哪一年？', opts: ['1941', '1942', '1940', '1943'], answer: 0 },
    { q: '文艺复兴发源于哪个国家？', opts: ['意大利', '法国', '英国', '德国'], answer: 0 },
  ],
  geography: [
    { q: '世界上面积最大的国家是？', opts: ['俄罗斯', '加拿大', '中国', '美国'], answer: 0 },
    { q: '赤道穿过哪个大洲？', opts: ['非洲', '欧洲', '南极洲', '北美洲'], answer: 0 },
    { q: '中国最长的河流是？', opts: ['长江', '黄河', '珠江', '淮河'], answer: 0 },
    { q: '"千湖之国"指的是哪个国家？', opts: ['芬兰', '瑞典', '加拿大', '挪威'], answer: 0 },
  ],
  science: [
    { q: '水的化学式是？', opts: ['H₂O', 'CO₂', 'NaCl', 'O₂'], answer: 0 },
    { q: '光速约为每秒多少公里？', opts: ['30万', '10万', '50万', '100万'], answer: 0 },
    { q: 'DNA的双螺旋结构由谁发现？', opts: ['沃森和克里克', '达尔文', '孟德尔', '巴斯德'], answer: 0 },
    { q: '太阳系中最大的行星是？', opts: ['木星', '土星', '天王星', '海王星'], answer: 0 },
  ],
  literature: [
    { q: '《红楼梦》的作者是？', opts: ['曹雪芹', '罗贯中', '吴承恩', '施耐庵'], answer: 0 },
    { q: '"To be or not to be"出自哪部作品？', opts: ['哈姆雷特', '麦克白', '李尔王', '奥赛罗'], answer: 0 },
    { q: '《百年孤独》的作者是？', opts: ['马尔克斯', '博尔赫斯', '聂鲁达', '略萨'], answer: 0 },
    { q: '"落霞与孤鹜齐飞"出自？', opts: ['滕王阁序', '岳阳楼记', '醉翁亭记', '赤壁赋'], answer: 0 },
  ],
  sports: [
    { q: '足球比赛每队上场几人？', opts: ['11', '10', '9', '12'], answer: 0 },
    { q: '奥运会每几年举办一次？', opts: ['4', '2', '3', '5'], answer: 0 },
    { q: 'NBA中"飞人"指的是？', opts: ['乔丹', '科比', '詹姆斯', '库里'], answer: 0 },
  ],
  politics: [
    { q: '联合国的总部设在哪个城市？', opts: ['纽约', '日内瓦', '巴黎', '伦敦'], answer: 0 },
    { q: '中国现行宪法是哪一年通过的？', opts: ['1982', '1978', '1988', '1975'], answer: 0 },
    { q: '"三权分立"学说的提出者是？', opts: ['孟德斯鸠', '卢梭', '伏尔泰', '洛克'], answer: 0 },
  ],
};

export function petQuiz() {
  return {
    open: false,
    phase: 'idle', // idle | question | feedback | over
    category: 'history',
    question: null,
    options: [],
    correctIdx: 0,
    selectedIdx: null,
    isCorrect: null,
    score: 0,
    totalQuestions: 0,
    message: '',
    loading: false,

    get categories() { return QUIZ_CATEGORIES; },
    get categoryLabel() {
      return QUIZ_CATEGORIES.find(c => c.id === this.category)?.label || '历史';
    },

    chooseCategory(id) {
      this.category = id;
      // 保存到服务器 PetState
      import('./chatService.js').then(m => {
        m.updatePetState({ quiz_category: id });
      });
      // 同步到本地 growthSystem state
      import('./growthSystem.js').then(m => {
        const state = m.getState();
        if (state) state.quizCategory = id;
      });
    },

    openGame() {
      this.open = true;
      this.phase = 'idle';
      this.score = 0;
      this.totalQuestions = 0;
      this.message = '选择一个领域开始答题吧！';
      // Restore saved preference
      const saved = getState();
      if (saved.quizCategory) this.category = saved.quizCategory || 'history';
      eventBus.emit('pet:game-active', true);
      eventBus.emit('pet:game-event', { type: 'menu-open' });
    },

    closeGame() {
      this.open = false;
      eventBus.emit('pet:game-active', false);
    },

    async startRound() {
      this.phase = 'question';
      this.selectedIdx = null;
      this.isCorrect = null;
      this.loading = true;
      this.message = '';

      // Try LLM first, fall back to local
      const q = await this._fetchQuestion();
      if (q) {
        this.question = q.q;
        this.options = q.opts;
        this.correctIdx = q.answer;
      } else {
        this._loadLocalQuestion();
      }
      this.loading = false;
      this.totalQuestions++;
    },

    selectAnswer(idx) {
      if (this.phase !== 'question' || this.selectedIdx !== null) return;
      this.selectedIdx = idx;
      this.isCorrect = idx === this.correctIdx;
      this.phase = 'feedback';

      if (this.isCorrect) {
        this.score++;
        eventBus.emit('pet:add-exp', { amount: 5, category: 'quiz_correct' });
        eventBus.emit('pet:game-event', { type: 'quiz-correct' });
        this.message = '✅ 答对了！+5 exp';
      } else {
        eventBus.emit('pet:add-exp', { amount: 1, category: 'quiz_wrong' });
        eventBus.emit('pet:game-event', { type: 'quiz-wrong' });
        this.message = `❌ 答错了… 正确答案是: ${this.options[this.correctIdx]} +1 exp`;
      }

      // Auto next question after 2.5s
      setTimeout(() => {
        if (this.open && this.phase === 'feedback') {
          this.startRound();
        }
      }, 2500);
    },

    async _fetchQuestion() {
      try {
        const prompt = `你是一个百科问答出题官。请出一道关于「${this.categoryLabel}」的单选题，要求难度适中。严格按以下JSON格式回复（不要其他文字）：
{"q": "题目?", "opts": ["选项A", "选项B", "选项C", "选项D"], "answer": 0}
其中answer是正确答案的索引(0-3)。`;

        const res = await fetch('/api/pet/chat/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRFToken': getCSRF() },
          body: JSON.stringify({ message: prompt, mode: 'quiz' }),
        });
        if (!res.ok) return null;
        const data = await res.json();
        if (data.reply) {
          // Extract JSON from reply (may have markdown wrapping)
          const jsonMatch = data.reply.match(/\{[\s\S]*\}/);
          if (jsonMatch) return JSON.parse(jsonMatch[0]);
        }
      } catch (_) { /* fall through to local */ }
      return null;
    },

    _loadLocalQuestion() {
      const pool = LOCAL_QUESTIONS[this.category] || LOCAL_QUESTIONS.history;
      const q = pool[Math.floor(Math.random() * pool.length)];
      this.question = q.q;
      this.options = [...q.opts];
      this.correctIdx = q.answer;
    },
  };
}

function getCSRF() {
  const el = document.querySelector('[name=csrfmiddlewaretoken]');
  return el ? el.value : '';
}

// ═══════════════════════════════════════════════════════════
// 注册 Alpine 组件
// ═══════════════════════════════════════════════════════════

export function init() {
  if (typeof window.Alpine !== 'undefined') {
    window.Alpine.data('petRPS', petRPS);
    window.Alpine.data('petCandyCatch', petCandyCatch);
    window.Alpine.data('petQuiz', petQuiz);
  }
}

export function destroy() {
  // Alpine data deregistration is not needed; components are cleaned up when DOM is removed
}
