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

// 本地题库 — 预加载，即点即出，不调 LLM
const LOCAL_QUESTIONS = {
  history: [
    { q: '中国历史上第一个统一的封建王朝是？', opts: ['秦朝', '汉朝', '唐朝', '周朝'], answer: 0 },
    { q: '"贞观之治"是哪位皇帝的年号？', opts: ['李世民', '李渊', '李治', '李隆基'], answer: 0 },
    { q: '二战中日本偷袭珍珠港发生在哪一年？', opts: ['1941', '1942', '1940', '1943'], answer: 0 },
    { q: '文艺复兴发源于哪个国家？', opts: ['意大利', '法国', '英国', '德国'], answer: 0 },
    { q: '中华人民共和国成立于哪一年？', opts: ['1949', '1950', '1948', '1951'], answer: 0 },
    { q: '"丝绸之路"最早开辟于哪个朝代？', opts: ['汉朝', '唐朝', '宋朝', '明朝'], answer: 0 },
    { q: '法国大革命爆发于哪一年？', opts: ['1789', '1799', '1776', '1804'], answer: 0 },
    { q: '古埃及文明发源于哪条河流？', opts: ['尼罗河', '幼发拉底河', '底格里斯河', '恒河'], answer: 0 },
    { q: '工业革命最早发生在哪个国家？', opts: ['英国', '法国', '德国', '美国'], answer: 0 },
    { q: '第一次世界大战爆发于哪一年？', opts: ['1914', '1915', '1913', '1916'], answer: 0 },
    { q: '美国独立战争中的关键人物是？', opts: ['华盛顿', '林肯', '罗斯福', '杰斐逊'], answer: 0 },
    { q: '中国古代四大发明不包括？', opts: ['地动仪', '造纸术', '印刷术', '火药'], answer: 0 },
    { q: '罗马帝国的首个皇帝是？', opts: ['奥古斯都', '凯撒', '尼禄', '图拉真'], answer: 0 },
    { q: '辛亥革命爆发于哪一年？', opts: ['1911', '1912', '1910', '1913'], answer: 0 },
    { q: '拿破仑在哪场战役中最终失败？', opts: ['滑铁卢', '莱比锡', '特拉法加', '博罗季诺'], answer: 0 },
    { q: '明朝的开国皇帝是？', opts: ['朱元璋', '朱棣', '朱允炆', '朱高炽'], answer: 0 },
    { q: '冷战结束的标志是？', opts: ['苏联解体', '柏林墙倒塌', '古巴导弹危机', '朝鲜战争'], answer: 0 },
    { q: '人类最早的文字之一楔形文字诞生于？', opts: ['美索不达米亚', '古埃及', '古印度', '古中国'], answer: 0 },
    { q: '哥伦布首次到达美洲是在哪一年？', opts: ['1492', '1488', '1500', '1510'], answer: 0 },
    { q: '清朝的最后一位皇帝是？', opts: ['溥仪', '光绪', '咸丰', '同治'], answer: 0 },
    { q: '马丁·路德·金发表了什么著名演讲？', opts: ['我有一个梦想', '葛底斯堡演说', '铁幕演说', '就职演说'], answer: 0 },
    { q: '马可·波罗来自哪个国家？', opts: ['意大利', '法国', '西班牙', '葡萄牙'], answer: 0 },
    { q: '秦始皇统一六国是在哪一年？', opts: ['公元前221年', '公元前230年', '公元前210年', '公元前206年'], answer: 0 },
  ],
  geography: [
    { q: '世界上面积最大的国家是？', opts: ['俄罗斯', '加拿大', '中国', '美国'], answer: 0 },
    { q: '赤道穿过哪个大洲？', opts: ['非洲', '欧洲', '南极洲', '北美洲'], answer: 0 },
    { q: '中国最长的河流是？', opts: ['长江', '黄河', '珠江', '淮河'], answer: 0 },
    { q: '"千湖之国"指的是哪个国家？', opts: ['芬兰', '瑞典', '加拿大', '挪威'], answer: 0 },
    { q: '世界上最大的沙漠是？', opts: ['撒哈拉沙漠', '阿拉伯沙漠', '戈壁沙漠', '卡拉哈里沙漠'], answer: 0 },
    { q: '日本最高的山是？', opts: ['富士山', '阿尔卑斯山', '白山', '立山'], answer: 0 },
    { q: '中国的四大高原不包括？', opts: ['东北平原', '青藏高原', '内蒙古高原', '黄土高原'], answer: 0 },
    { q: '世界上人口最多的国家是？', opts: ['印度', '中国', '美国', '印度尼西亚'], answer: 0 },
    { q: '世界上最大的岛屿是？', opts: ['格陵兰岛', '新几内亚岛', '婆罗洲', '马达加斯加'], answer: 0 },
    { q: '南美洲面积最大的国家是？', opts: ['巴西', '阿根廷', '秘鲁', '哥伦比亚'], answer: 0 },
    { q: '世界上最高的山峰是？', opts: ['珠穆朗玛峰', '乔戈里峰', '干城章嘉峰', '洛子峰'], answer: 0 },
    { q: '地中海通过直布罗陀海峡连接哪个大洋？', opts: ['大西洋', '印度洋', '太平洋', '北冰洋'], answer: 0 },
    { q: '中国的省级行政区有多少个？', opts: ['34', '32', '36', '30'], answer: 0 },
    { q: '非洲最高的山是？', opts: ['乞力马扎罗山', '肯尼亚山', '鲁文佐里山', '阿特拉斯山'], answer: 0 },
    { q: '世界上最大的热带雨林是？', opts: ['亚马孙雨林', '刚果雨林', '东南亚雨林', '马达加斯加雨林'], answer: 0 },
    { q: '澳大利亚的首都是？', opts: ['堪培拉', '悉尼', '墨尔本', '布里斯班'], answer: 0 },
    { q: '连接大西洋和太平洋的人工运河是？', opts: ['巴拿马运河', '苏伊士运河', '基尔运河', '科林斯运河'], answer: 0 },
    { q: '中国的"天府之国"指的是？', opts: ['四川盆地', '关中平原', '长江三角洲', '珠江三角洲'], answer: 0 },
    { q: '世界上最大的内陆国是？', opts: ['哈萨克斯坦', '蒙古', '乍得', '尼日尔'], answer: 0 },
    { q: '巴西的官方语言是？', opts: ['葡萄牙语', '西班牙语', '英语', '法语'], answer: 0 },
    { q: '世界上最长的山脉是？', opts: ['安第斯山脉', '喜马拉雅山脉', '落基山脉', '阿尔卑斯山脉'], answer: 0 },
    { q: '加拿大有几个省和地区？', opts: ['10省3地区', '12省2地区', '8省5地区', '9省4地区'], answer: 0 },
  ],
  science: [
    { q: '水的化学式是？', opts: ['H₂O', 'CO₂', 'NaCl', 'O₂'], answer: 0 },
    { q: '光速约为每秒多少公里？', opts: ['30万', '10万', '50万', '100万'], answer: 0 },
    { q: 'DNA的双螺旋结构由谁发现？', opts: ['沃森和克里克', '达尔文', '孟德尔', '巴斯德'], answer: 0 },
    { q: '太阳系中最大的行星是？', opts: ['木星', '土星', '天王星', '海王星'], answer: 0 },
    { q: '人体最大的器官是？', opts: ['皮肤', '肝脏', '大脑', '心脏'], answer: 0 },
    { q: '声音在真空中能传播吗？', opts: ['不能', '能', '取决于频率', '部分能'], answer: 0 },
    { q: '元素周期表中，铁的符号是？', opts: ['Fe', 'Ir', 'Ie', 'Fr'], answer: 0 },
    { q: '地球上最多的气体是？', opts: ['氮气', '氧气', '二氧化碳', '氢气'], answer: 0 },
    { q: '绝对零度是多少摄氏度？', opts: ['-273.15', '-100', '-200', '-459.67'], answer: 0 },
    { q: '光合作用产生什么气体？', opts: ['氧气', '二氧化碳', '氮气', '氢气'], answer: 0 },
    { q: '最小的骨头在人体哪个部位？', opts: ['耳朵', '手指', '脚趾', '鼻子'], answer: 0 },
    { q: '牛顿第一定律又称为什么？', opts: ['惯性定律', '作用力定律', '万有引力定律', '加速度定律'], answer: 0 },
    { q: '手机屏幕常用的触控技术是？', opts: ['电容式', '电阻式', '红外式', '超声波式'], answer: 0 },
    { q: '人类有多少对染色体？', opts: ['23', '22', '24', '25'], answer: 0 },
    { q: 'pH=7 表示什么性质？', opts: ['中性', '酸性', '碱性', '强酸性'], answer: 0 },
    { q: '电流的单位是？', opts: ['安培', '伏特', '欧姆', '瓦特'], answer: 0 },
    { q: '光年是什么的单位？', opts: ['距离', '时间', '速度', '亮度'], answer: 0 },
    { q: '人体正常体温约多少摄氏度？', opts: ['37', '36', '38', '39'], answer: 0 },
    { q: '金刚石和石墨都是什么元素组成的？', opts: ['碳', '硅', '铁', '钙'], answer: 0 },
    { q: '宇宙大爆炸理论认为宇宙起源于约多少年前？', opts: ['138亿', '46亿', '100亿', '200亿'], answer: 0 },
    { q: '电磁波的传播速度在真空中等于？', opts: ['光速', '声速', '超音速', '亚光速'], answer: 0 },
    { q: '人体血液中红细胞的主要功能是？', opts: ['运输氧气', '免疫防御', '凝血', '运输激素'], answer: 0 },
  ],
  literature: [
    { q: '《红楼梦》的作者是？', opts: ['曹雪芹', '罗贯中', '吴承恩', '施耐庵'], answer: 0 },
    { q: '"To be or not to be"出自哪部作品？', opts: ['哈姆雷特', '麦克白', '李尔王', '奥赛罗'], answer: 0 },
    { q: '《百年孤独》的作者是？', opts: ['马尔克斯', '博尔赫斯', '聂鲁达', '略萨'], answer: 0 },
    { q: '"落霞与孤鹜齐飞"出自？', opts: ['滕王阁序', '岳阳楼记', '醉翁亭记', '赤壁赋'], answer: 0 },
    { q: '《西游记》的作者是？', opts: ['吴承恩', '罗贯中', '施耐庵', '曹雪芹'], answer: 0 },
    { q: '"床前明月光"的作者是？', opts: ['李白', '杜甫', '白居易', '王维'], answer: 0 },
    { q: '鲁迅的《狂人日记》发表于哪一年？', opts: ['1918', '1919', '1920', '1917'], answer: 0 },
    { q: '《三国演义》中"桃园三结义"不包括？', opts: ['曹操', '刘备', '关羽', '张飞'], answer: 0 },
    { q: '《水浒传》的作者是？', opts: ['施耐庵', '罗贯中', '吴承恩', '曹雪芹'], answer: 0 },
    { q: '"春蚕到死丝方尽"出自？', opts: ['无题', '锦瑟', '夜雨寄北', '嫦娥'], answer: 0 },
    { q: 'JK·罗琳创作了哪个系列小说？', opts: ['哈利·波特', '指环王', '纳尼亚传奇', '冰与火之歌'], answer: 0 },
    { q: '"人生自古谁无死"的下一句是？', opts: ['留取丹心照汗青', '一片冰心在玉壶', '长风破浪会有时', '天生我材必有用'], answer: 0 },
    { q: '村上春树的代表作不包括？', opts: ['人间失格', '挪威的森林', '1Q84', '海边的卡夫卡'], answer: 0 },
    { q: '《论语》记录的是谁的言行？', opts: ['孔子', '孟子', '老子', '庄子'], answer: 0 },
    { q: '"面朝大海，春暖花开"的作者是？', opts: ['海子', '顾城', '北岛', '舒婷'], answer: 0 },
    { q: '《战争与和平》的作者是？', opts: ['托尔斯泰', '陀思妥耶夫斯基', '屠格涅夫', '普希金'], answer: 0 },
    { q: '"轻轻的我走了"出自徐志摩的哪首诗？', opts: ['再别康桥', '偶然', '沙扬娜拉', '翡冷翠的一夜'], answer: 0 },
    { q: '《一千零一夜》又称为什么？', opts: ['天方夜谭', '十日谈', '格林童话', '安徒生童话'], answer: 0 },
    { q: '"大江东去，浪淘尽"的作者是？', opts: ['苏轼', '辛弃疾', '李清照', '陆游'], answer: 0 },
    { q: '莎士比亚的四大悲剧不包括？', opts: ['仲夏夜之梦', '哈姆雷特', '李尔王', '麦克白'], answer: 0 },
    { q: '《雷雨》的作者是？', opts: ['曹禺', '老舍', '巴金', '茅盾'], answer: 0 },
    { q: '"冬天来了，春天还会远吗"出自？', opts: ['雪莱', '拜伦', '济慈', '华兹华斯'], answer: 0 },
  ],
  sports: [
    { q: '足球比赛每队上场几人？', opts: ['11', '10', '9', '12'], answer: 0 },
    { q: '奥运会每几年举办一次？', opts: ['4', '2', '3', '5'], answer: 0 },
    { q: 'NBA中"飞人"指的是？', opts: ['乔丹', '科比', '詹姆斯', '库里'], answer: 0 },
    { q: '乒乓球起源于哪个国家？', opts: ['英国', '中国', '日本', '美国'], answer: 0 },
    { q: '网球四大满贯不包括？', opts: ['世界杯', '温网', '法网', '澳网'], answer: 0 },
    { q: '马拉松全程约多少公里？', opts: ['42', '21', '50', '30'], answer: 0 },
    { q: '世界杯足球赛每几年举办一次？', opts: ['4', '2', '3', '5'], answer: 0 },
    { q: '羽毛球比赛中每局多少分？', opts: ['21', '15', '25', '11'], answer: 0 },
    { q: 'F1是哪个国家的赛车赛事？', opts: ['国际性赛事', '英国', '美国', '德国'], answer: 0 },
    { q: '篮球比赛的进攻时间限制是多少秒？', opts: ['24', '30', '20', '35'], answer: 0 },
    { q: '游泳比赛中的"蛙泳"英文是？', opts: ['Breaststroke', 'Butterfly', 'Backstroke', 'Freestyle'], answer: 0 },
    { q: '世界上跑得最快的人是？', opts: ['博尔特', '刘易斯', '加特林', '鲍威尔'], answer: 0 },
    { q: '高尔夫比赛中"小鸟球"指什么？', opts: ['低于标准杆一杆', '一杆进洞', '标准杆', '高于标准杆一杆'], answer: 0 },
    { q: '中国国球是？', opts: ['乒乓球', '羽毛球', '篮球', '足球'], answer: 0 },
    { q: 'NBA总冠军奖杯叫什么？', opts: ['拉里·奥布莱恩杯', '斯坦利杯', '文斯·隆巴迪杯', '韦伯·埃利斯杯'], answer: 0 },
    { q: '排球每队上场几人？', opts: ['6', '5', '7', '8'], answer: 0 },
    { q: '第一届现代奥运会在哪里举办？', opts: ['雅典', '巴黎', '伦敦', '罗马'], answer: 0 },
    { q: '泰格·伍兹是哪个体育项目的传奇？', opts: ['高尔夫', '网球', '篮球', '棒球'], answer: 0 },
    { q: '柔道起源于哪个国家？', opts: ['日本', '中国', '韩国', '泰国'], answer: 0 },
    { q: '足球比赛中红牌代表什么？', opts: ['罚下场', '警告', '进球', '换人'], answer: 0 },
    { q: '斯诺克台球共有多少颗红球？', opts: ['15', '14', '16', '12'], answer: 0 },
  ],
  politics: [
    { q: '联合国的总部设在哪个城市？', opts: ['纽约', '日内瓦', '巴黎', '伦敦'], answer: 0 },
    { q: '中国现行宪法是哪一年通过的？', opts: ['1982', '1978', '1988', '1975'], answer: 0 },
    { q: '"三权分立"学说的提出者是？', opts: ['孟德斯鸠', '卢梭', '伏尔泰', '洛克'], answer: 0 },
    { q: '欧盟的总部设在哪个城市？', opts: ['布鲁塞尔', '斯特拉斯堡', '卢森堡', '法兰克福'], answer: 0 },
    { q: '中国的根本政治制度是？', opts: ['人民代表大会制度', '多党合作制度', '总统制', '议会制'], answer: 0 },
    { q: '美国独立宣言签署于哪一年？', opts: ['1776', '1783', '1789', '1770'], answer: 0 },
    { q: '联合国安理会常任理事国不包括？', opts: ['德国', '中国', '法国', '俄罗斯'], answer: 0 },
    { q: '"法律面前人人平等"的理念最早由谁系统阐述？', opts: ['卢梭', '孟德斯鸠', '伏尔泰', '狄德罗'], answer: 0 },
    { q: '中国的人民代表大会每届任期几年？', opts: ['5', '4', '3', '6'], answer: 0 },
    { q: '美国的立法机构是？', opts: ['国会', '议会', '上议院', '下议院'], answer: 0 },
    { q: '国际法庭设在哪个城市？', opts: ['海牙', '日内瓦', '纽约', '巴黎'], answer: 0 },
    { q: '中国的国旗设计者是？', opts: ['曾联松', '梁思成', '徐悲鸿', '张大千'], answer: 0 },
    { q: '《社会契约论》的作者是？', opts: ['卢梭', '洛克', '霍布斯', '孟德斯鸠'], answer: 0 },
    { q: '中国共产党成立于哪一年？', opts: ['1921', '1919', '1927', '1935'], answer: 0 },
    { q: '英国的政治体制是？', opts: ['君主立宪制', '共和制', '总统制', '联邦制'], answer: 0 },
    { q: '东南亚国家联盟成立于哪一年？', opts: ['1967', '1965', '1970', '1975'], answer: 0 },
    { q: '中国的国家主席任期是几年？', opts: ['5', '4', '6', '3'], answer: 0 },
    { q: 'G20峰会是什么性质的国际会议？', opts: ['国际经济合作', '军事联盟', '环境保护', '文化交流'], answer: 0 },
    { q: '美国宪法第一修正案保护什么权利？', opts: ['言论自由', '持枪权', '隐私权', '选举权'], answer: 0 },
    { q: '欧元是哪一年正式流通的？', opts: ['2002', '1999', '2000', '2005'], answer: 0 },
    { q: '中国的"一国两制"方针首先应用于哪个地区？', opts: ['香港', '澳门', '台湾', '深圳'], answer: 0 },
  ],
};

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function petQuiz() {
  return {
    open: false,
    phase: 'idle', // idle | question | feedback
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
    _queue: [],

    get categories() { return QUIZ_CATEGORIES; },
    get categoryLabel() {
      return QUIZ_CATEGORIES.find(c => c.id === this.category)?.label || '历史';
    },

    chooseCategory(id) {
      this.category = id;
      import('./chatService.js').then(m => {
        m.updatePetState({ quiz_category: id });
      });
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
      const saved = getState();
      if (saved.quizCategory) this.category = saved.quizCategory || 'history';
      this._refillQueue();
      eventBus.emit('pet:game-active', true);
      eventBus.emit('pet:game-event', { type: 'menu-open' });
    },

    closeGame() {
      this.open = false;
      eventBus.emit('pet:game-active', false);
    },

    _refillQueue() {
      const pool = LOCAL_QUESTIONS[this.category] || LOCAL_QUESTIONS.history;
      this._queue = shuffle(pool);
    },

    startRound() {
      // 队列耗尽则重新洗牌
      if (this._queue.length === 0) {
        this._refillQueue();
      }
      const q = this._queue.pop();
      this.question = q.q;
      this.options = [...q.opts];
      this.correctIdx = q.answer;
      this.phase = 'question';
      this.selectedIdx = null;
      this.isCorrect = null;
      this.loading = false;
      this.message = '';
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
