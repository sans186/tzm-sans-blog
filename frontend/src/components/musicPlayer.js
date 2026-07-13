/**
 * 音乐播放器 — 全局 Alpine Store + miniPlayer 组件
 *
 * 架构:
 *   $store.music    ← 全局状态 (playlist, currentSong, isPlaying, lrc...)
 *   miniPlayer      ← base.html 悬浮迷你播放器组件
 *   首页音乐卡片     ← 直接读取 $store.music
 */
import Alpine from 'alpinejs';

/* ======== 默认音量 (0.0 ~ 1.0) — 不论系统音量多大, 默认 20% ======== */
const DEFAULT_VOLUME = 0.2;
const VOLUME_STORAGE_KEY = 'music-volume';

function getSavedVolume() {
  const saved = localStorage.getItem(VOLUME_STORAGE_KEY);
  if (saved !== null) {
    const v = parseFloat(saved);
    if (!isNaN(v) && v >= 0 && v <= 1) return v;
  }
  return DEFAULT_VOLUME;
}

/* ======== LRC 解析工具 ======== */
const LRC_LINE_RE = /^\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)/;

function parseLrc(lrcText) {
  if (!lrcText) return [];
  const lines = [];
  for (const raw of lrcText.split('\n')) {
    const m = raw.match(LRC_LINE_RE);
    if (!m) continue;
    const min = parseInt(m[1], 10);
    const sec = parseInt(m[2], 10);
    const ms = parseInt(m[3], 10) / (m[3].length === 2 ? 100 : 1000);
    lines.push({ time: min * 60 + sec + ms, text: m[4].trim() });
  }
  return lines;
}

/* ======== Alpine Store ======== */
document.addEventListener('alpine:init', () => {
  Alpine.store('music', {
    playlist: [],
    currentIndex: 0,
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    lrcData: [],
    currentLrc: '',
    _audio: null,
    _initDone: false,

    // 音量控制
    volume: getSavedVolume(),
    _audioContext: null,
    _gainNode: null,

    get currentSong() {
      return this.playlist[this.currentIndex] || null;
    },

    get hasPrev() {
      return this.currentIndex > 0;
    },

    get hasNext() {
      return this.currentIndex < this.playlist.length - 1;
    },

    get progress() {
      return this.duration > 0 ? this.currentTime / this.duration : 0;
    },

    /* ---- 初始化 ---- */
    init() {
      if (this._initDone) return;
      this._initDone = true;

      const audio = document.getElementById('global-audio');
      if (!audio) return;
      this._audio = audio;

      // 设置 Web Audio API 路由: audio → GainNode → destination
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this._audioContext = new AudioCtx();
          this._gainNode = this._audioContext.createGain();
          this._gainNode.gain.value = this.volume;
          const source = this._audioContext.createMediaElementSource(audio);
          source.connect(this._gainNode);
          this._gainNode.connect(this._audioContext.destination);
        }
      } catch (e) {
        console.warn('Music: Web Audio API unavailable, volume control disabled', e);
      }

      audio.addEventListener('timeupdate', () => {
        this.currentTime = audio.currentTime;
        this.duration = audio.duration || 0;
        this._syncLrc(audio.currentTime);
      });
      audio.addEventListener('play', () => { this.isPlaying = true; });
      audio.addEventListener('pause', () => { this.isPlaying = false; });
      audio.addEventListener('ended', () => { this.next(); });
      audio.addEventListener('error', () => {
        this.isPlaying = false;
        console.warn('Music: audio error, skipping track');
        setTimeout(() => this.next(), 1500);
      });

      this._fetchPlaylist();
    },

    /* ---- 数据加载 ---- */
    async _fetchPlaylist() {
      try {
        const resp = await fetch('/api/music/playlist/');
        if (!resp.ok) return;
        const data = await resp.json();
        this.playlist = data.songs || [];
        if (this.playlist.length > 0) {
          this.currentIndex = 0;
          this._loadLrc(0);
        }
      } catch (e) {
        console.warn('Music: failed to fetch playlist', e);
      }
    },

    async _loadLrc(index) {
      const song = this.playlist[index];
      if (!song) return;
      this.lrcData = [];
      this.currentLrc = '';
      try {
        const resp = await fetch(`/api/music/lyric/${song.id}/`);
        if (!resp.ok) return;
        const data = await resp.json();
        // 有翻译就用翻译，否则用原文
        this.lrcData = parseLrc(data.tlyric || data.lrc);
      } catch (e) {
        console.warn('Music: failed to fetch lyric', e);
      }
    },

    /* ---- 播放控制 ---- */
    play(index) {
      if (index != null && index !== this.currentIndex) {
        this.currentIndex = index;
        this._loadLrc(index);
      }
      const song = this.currentSong;
      if (!song || !this._audio) return;

      // 构建音频 URL — 如果有本地缓存则用本地，否则通过 NCM API 代理播放
      this._audio.src = `/api/music/stream/${song.id}/`;
      this._audio.play().catch(e => {
        console.warn('Music: play failed', e);
      });
    },

    pause() {
      if (this._audio) this._audio.pause();
    },

    toggle() {
      if (this.isPlaying) {
        this.pause();
      } else {
        this.play();
      }
    },

    next() {
      if (!this.hasNext) return;
      this.currentIndex++;
      this._loadLrc(this.currentIndex);
      if (this.isPlaying) this.play();
    },

    prev() {
      if (!this.hasPrev) return;
      this.currentIndex--;
      this._loadLrc(this.currentIndex);
      if (this.isPlaying) this.play();
    },

    /* ---- 音量控制 ---- */
    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, parseFloat(v) || 0));
      if (this._gainNode) {
        this._gainNode.gain.value = this.volume;
      }
      localStorage.setItem(VOLUME_STORAGE_KEY, this.volume);
    },

    /* ---- 进度控制 ---- */
    seek(percent) {
      if (!this._audio || !this.duration) return;
      this._audio.currentTime = percent * this.duration;
    },

    formatTime(sec) {
      if (!sec || !isFinite(sec)) return '0:00';
      const m = Math.floor(sec / 60);
      const s = Math.floor(sec % 60);
      return `${m}:${String(s).padStart(2, '0')}`;
    },

    /* ---- LRC 同步 (二分查找) ---- */
    _syncLrc(currentTime) {
      const lines = this.lrcData;
      if (!lines.length) return;
      let lo = 0, hi = lines.length - 1;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (lines[mid].time <= currentTime) {
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      const idx = Math.max(0, hi);
      if (lines[idx].text !== this.currentLrc) {
        this.currentLrc = lines[idx].text;
      }
    },

    /* ---- 主题色同步 ---- */
    _syncColors() {
      // no-op: CSS 变量自动跟随，store 不需要额外操作
    },
  });

  /* ======== miniPlayer 组件 (base.html 悬浮迷你播放器) ======== */
  Alpine.data('miniPlayer', () => ({
    expanded: false,

    init() {
      this.$store.music.init();
    },

    get music() {
      return this.$store.music;
    },

    toggleExpand() {
      this.expanded = !this.expanded;
    },

    handleProgressClick(e) {
      const rect = e.currentTarget.getBoundingClientRect();
      const pct = (e.clientX - rect.left) / rect.width;
      this.music.seek(Math.max(0, Math.min(1, pct)));
    },
  }));
});

export default {};
