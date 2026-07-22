# 完整恢复方案 — 从 Phase 1 残骸回到 Phase 5 完成态

> **写给三个 Track Claude 会话的操作手册。你没有决策权，只有执行权。每一步照着做。**

---

# 第一部分：事故调查结论

## 为什么会丢失代码

```
2026-07-11 会话 → 改代码（5个bug修复）→ 未 commit → 丢失
2026-07-12 会话 → 改代码（Scroll Snap 重写 + Admin后台 + 音乐音量）→ 未 commit → 丢失
2026-07-12~13 会话 → Phase 5 Wave 1 (Track A/B/C) → commit 了
2026-07-13 会话 → Phase 5 Wave 2 合并 → linter 把未 commit 的旧文件还原
```

**根本原因：每个会话改完代码后没有执行 `git add + git commit`。Django linter 在后续会话启动时检测到文件"异常修改"，将其还原到了上一个 commit 的状态。**

## 当前代码真实状态（2026-07-13 审计结论）

### 完好（有 commit 保护，未被 linter 破坏）

| 模块 | 状态 |
|------|------|
| Phase 2 相册（Album/Photo 模型、Gallery/Album/Upload 视图、路由、Admin、模板）| ✅ 完整 |
| Phase 3 音乐 API（Song 模型部分字段、Playlist/Lyric/Search/NcmFetch View、路由、Admin、musicPlayer.js）| ✅ 基本完整 |
| Phase 4 地图（MapMarker 模型、MapView、map.html 模板、Admin、index 迷你地图）| ✅ 完整 |
| Phase 5 桌宠前端（9+ JS 文件、Live2D SDK+模型文件）| ✅ 完整 |
| Phase 5 桌宠后端（PetState 模型、API 视图、pet_utils.py、路由）| ✅ 完整 |
| Phase 4 默认封面（DefaultCover 模型、get_cover_url()、Admin）| ✅ 完整 |

### 损坏/丢失（无 commit 保护，被 linter 还原）

| 文件 | 当前状态 | 应该是什么 |
|------|---------|-----------|
| `blog/models.py` (Song 模型) | 有 `ncm_id` 字段 | 应该是 `mp3_file` 字段（迁移0012已改了DB） |
| `blog/views.py` (MusicStreamView) | 使用 `song.ncm_id` 代理 NCM 音频 | 应直接返回 `mp3_file` URL |
| `templates/blog/index_display.html` | 恢复了 Scroll Snap 基本结构，但缺 FLIP 动画、程序化翻页 | 应有完整的两页磁性翻页 + 卡片移动动画 |
| `frontend/src/components/musicPlayer.js` | 无音量控制 | 应有 Web Audio API GainNode 默认20%音量 |
| `frontend/src/features/darkMode.js` | `applyTheme()` 只设 attribute，不设 class | 需同时设 classList + attribute |
| `templates/share_layout/base.html` | BACKGROUND_CONFIG 硬编码 static 路径 | 应用 `{{ BG_IMAGES_LIGHT|safe }}` / `{{ BG_IMAGES_DARK|safe }}` 动态渲染 |
| `templates/blog/gallery_list.html` | 拍立得卡片有 `bg-white/90` 背景 | 应透明 (`bg-transparent`) |
| `blog/migrations/0011-0015` | 未 commit（untracked） | 应已 commit |
| 数据库测试文章 | "nice title 1-10" 还在 | Phase 1 就该删除 |

### 不需要恢复的（已被 Scroll Snap 重写彻底取代）

- 旧的 `homepageScroll` Alpine 组件（~200行 JS + ~200行 CSS）
- 7月11日的 5 个 Bug Fixes 是针对旧 `homepageScroll` 的，新架构不需要

---

# 第二部分：通用铁律（三个 Track 都必须遵守）

## Git 规则

```
规则1: 每完成一个独立功能点，立即 git add + git commit。不允许攒到最后一次性提交。
规则2: Commit message 格式：[Phase5-Recovery-TrackX] 简短描述做了什么
规则3: 只编辑分配给你的文件列表。碰了不该碰的文件 → 合并冲突 → 前功尽弃。
规则4: 如果 Django linter 修改了你的文件，git diff 检查它改了什么。
       如果 linter 还原了你的修改，git checkout HEAD -- <file> 取回你的版本，立即 commit。
规则5: 禁止 git push --force, git reset --hard, git rebase。
规则6: 禁止 git commit --amend。每次都新建一个 commit。
```

## 分支规则

```bash
# 全部从 master 当前 HEAD (commit 2c7a232) 开出
git checkout master
git checkout -b phase5-recovery-trackX   # X = A, B, or C
```

## 验证规则

```bash
# 每次 commit 后运行，确保 0 issues
python manage.py check

# Track A 额外验证: Vite 构建
cd frontend && npx vite build --config vite.config.js

# Track B 额外验证: 检查 Song 模型与 DB 一致
python manage.py shell -c "from blog.models import Song; print(Song._meta.get_fields())"
```

---

# 第三部分：Track A — 首页 Scroll Snap 完整实现

## A.0 你只有一个文件

```
templates/blog/index_display.html
```

其他任何文件都不要碰。不碰 CSS 文件，不碰 JS 文件，不碰 Python 文件，不碰 base.html。

## A.1 你需要交付的最终效果

用户访问首页时：

```
状态1（Page 1, scrollY = 0）:
┌─────────────────────────────────┐
│                                 │
│       ┌─────────────┐           │  ← 个人信息卡居中，宽420px
│       │   [Avatar]  │           │
│       │  站点名称    │           │
│       │  站点描述    │           │
│       │  文章/分类/标签│          │
│       │  座右铭      │           │
│       │  [6个社交图标]│           │
│       └─────────────┘           │
│                                 │
│         ↓ 向下滚动探索           │  ← 滚动指示器
└─────────────────────────────────┘

  ↓ 用户滚过 40% 视口高度 ↓

状态2（Page 2, scrollY = 1vh, 自动翻页完成）:
┌─────────────────────────────────┐
│  [搜索框 — 刚出现]              │  ← 搜索框在顶部，pt-16避开导航栏
│                                 │
│  [个人信息 正方] [═══音乐播放器═══] │  ← Row 1
│  [═══歌词横幅（通栏）══════════] │  ← Row 2
│  [═══推荐文章═══] [地图 正方]   │  ← Row 3
│  [文章1] [═══文章2═══] [文章3]  │  ← Row 4
│  [═══查看全部文章═══]           │
└─────────────────────────────────┘
```

### A.1.1 动画时序

```
t=0    用户滚动超过 0.4*vh
t=0    页面开始自动向下滚动 (smooth scroll to 1vh)
t=0    个人信息卡开始从 Page1 中心位置移动到 Page2 grid 中的位置
       (transform transition, 0.8s cubic-bezier(0.34,1.2,0.64,1))
t=250ms 其他卡片开始错落浮现 (opacity 0→1, 各有 transition-delay)
t=300ms 搜索框开始出现 (opacity 0→1)
t=800ms 所有动画完成，页面稳定在 Page 2

反向操作（向上滚回）:
t=0    用户向上滚动回到 < 0.25*vh
t=0    页面自动向上滚动到顶部 (smooth scroll to 0)
t=0    搜索框立刻隐藏
t=0    其他卡片立刻隐藏
t=0    个人信息卡从 grid 位置移动回 Page1 中心位置
```

## A.2 完整 HTML/CSS/JS 代码

### A.2.1 完整文件结构

```html
{% extends 'share_layout/base.html' %}
{% load static %}
{% load blog_tags %}

{% block content %}
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
      integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="" />

<style>
/* ==================== 全局 Snap 设置 ==================== */
html {
  scroll-snap-type: y mandatory;
  scroll-behavior: smooth;
}
.snap-page {
  scroll-snap-align: start;
}

/* ==================== Page 1: Hero（全屏居中） ==================== */
.hero-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
}

.hero-card {
  width: 460px;
  max-width: 92vw;
  padding: 2rem 2.5rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  /* FLIP 动画由 JS 控制 transform */
  will-change: transform;
}
/* hero → grid 移动动画 */
.hero-card.animating-to-grid {
  transition: transform 0.8s cubic-bezier(0.34, 1.2, 0.64, 1);
}
.hero-card.animating-to-hero {
  transition: transform 0.8s cubic-bezier(0.34, 1.2, 0.64, 1);
}

.hero-avatar {
  width: 5rem;
  height: 5rem;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 2rem;
  font-weight: 700;
  color: #fff;
  flex-shrink: 0;
  user-select: none;
}

.hero-name {
  margin-top: 0.85rem;
  font-size: 1.4rem;
  font-weight: 700;
}

.hero-desc {
  margin-top: 0.3rem;
  font-size: 0.9rem;
}

.hero-stats {
  display: flex;
  gap: 1.5rem;
  margin-top: 0.85rem;
}

.hero-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.3;
}

.hero-stat-num {
  font-weight: 700;
  font-size: 1.15rem;
}

.hero-stat-label {
  font-size: 0.75rem;
}

.hero-quote {
  margin-top: 0.85rem;
  font-size: 0.85rem;
  font-style: italic;
}

.hero-socials {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.6rem;
  margin-top: 1.25rem;
  transition: opacity 0.35s ease-out;
}

/* 卡片移走后社交图标也隐藏（由 JS 控制 opacity） */
.hero-socials.socials-hidden {
  opacity: 0;
  pointer-events: none;
}

/* ==================== 滚动指示器 ==================== */
.scroll-hint {
  position: absolute;
  bottom: 2rem;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  pointer-events: none;
  transition: opacity 0.4s ease-out;
}
.scroll-hint.hint-hidden {
  opacity: 0;
}

.scroll-hint-chevron {
  width: 1.75rem;
  height: 1.75rem;
  animation: chevron-bob 2.2s ease-in-out infinite;
}

@keyframes chevron-bob {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(6px); }
}

.scroll-hint-label {
  font-size: 0.75rem;
  letter-spacing: 0.05em;
}

/* ==================== 社交图标按钮 ==================== */
.soc-link {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 50%;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
  flex-shrink: 0;
}
.soc-link:hover {
  transform: scale(1.15);
}
.soc-link svg {
  width: 1.15rem;
  height: 1.15rem;
}
.soc-link.bili { background: rgba(251,114,153,0.15); color: #FB7299; }
.soc-link.bili:hover { box-shadow: 0 0 14px rgba(251,114,153,0.38); }
.soc-link.dy { background: rgba(0,0,0,0.08); color: #111; }
.dark .soc-link.dy, [data-theme="dark"] .soc-link.dy { background: rgba(255,255,255,0.12); color: #ddd; }
.soc-link.xhs { background: rgba(254,44,85,0.12); color: #FE2C55; }
.soc-link.xhs:hover { box-shadow: 0 0 14px rgba(254,44,85,0.33); }
.soc-link.zh { background: rgba(0,132,255,0.12); color: #0084FF; }
.soc-link.zh:hover { box-shadow: 0 0 14px rgba(0,132,255,0.33); }
.soc-link.wb { background: rgba(230,22,45,0.12); color: #E6162D; }
.soc-link.wb:hover { box-shadow: 0 0 14px rgba(230,22,45,0.33); }
.soc-link.gh { background: rgba(110,84,148,0.12); color: rgb(var(--muted-foreground)); }
.soc-link.gh:hover { box-shadow: 0 0 14px rgba(139,92,246,0.3); }

/* ==================== Page 2: Grid（可自滚动） ==================== */
.grid-page {
  height: 100vh;
  overflow-y: auto;
  padding-bottom: 2rem;
}

/* ==================== Grid 卡片浮现动画 ==================== */
.grid-card {
  opacity: 0;
  transition: opacity 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}
.grid-card.card-visible {
  opacity: 1;
}

/* ==================== 搜索框 ==================== */
.home-search {
  opacity: 0;
  transition: opacity 0.5s ease-out 0.1s;
}
.home-search.search-visible {
  opacity: 1;
}

/* ==================== Page 2 个人信息卡（正方） ==================== */
.intro-grid-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 0.35rem;
  padding: 0.75rem;
}

.intro-grid-avatar {
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.9rem;
  font-weight: 700;
  color: #fff;
  flex-shrink: 0;
}

.intro-grid-name {
  font-size: 0.9rem;
  font-weight: 700;
}

.intro-grid-stats {
  display: flex;
  gap: 0.65rem;
}

.intro-grid-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.2;
}

.intro-grid-stat-num {
  font-weight: 700;
  font-size: 0.8rem;
}

.intro-grid-stat-label {
  font-size: 0.65rem;
}

/* ==================== 音乐卡片（横排, col-span-3） ==================== */
.music-horiz {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 1.25rem;
}

.music-horiz-cover {
  width: 3.5rem;
  height: 3.5rem;
  border-radius: 0.5rem;
  object-fit: cover;
  flex-shrink: 0;
  background: rgb(var(--primary) / 0.15);
}

.music-horiz-info {
  flex: 1;
  min-width: 0;
}

.music-horiz-name {
  font-size: 0.95rem;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.music-horiz-artist {
  font-size: 0.75rem;
  margin-top: 0.1rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.music-horiz-controls {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  flex-shrink: 0;
}

.music-horiz-btn {
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.15s ease;
  cursor: pointer;
  border: none;
  background: transparent;
}

.music-horiz-btn:hover {
  transform: scale(1.1);
}

.music-horiz-btn:disabled {
  opacity: 0.3;
  cursor: default;
}
.music-horiz-btn:disabled:hover {
  transform: none;
}

/* 进度条 — 独立一行，在 music-horiz 下方 */
.music-progress-bar {
  height: 5px;
  margin: 0 1rem 0.4rem 1rem;
  border-radius: 999px;
  cursor: pointer;
  background: rgb(var(--foreground) / 0.08);
}

/* ==================== 歌词横幅 ==================== */
.lyric-banner {
  padding: 0.6rem 1.5rem;
  text-align: center;
}

/* ==================== 推荐阅读卡片 ==================== */
.featured-article .article-cover {
  min-height: 120px;
}

/* ==================== 迷你地图 ==================== */
.mini-map-card {
  position: relative;
}
.mini-map-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 0.4rem;
  text-align: center;
  background: linear-gradient(transparent, rgb(var(--bg-light) / 0.9));
}
</style>

<!-- ========================= Page 1: Hero ========================= -->
<section class="snap-page hero-page" id="page-1">
  {# 个人信息卡 — 唯一实例，通过 FLIP 移动到 Page 2 #}
  <div id="hero-card" class="glass-card hero-card"
       x-ref="heroCard"
       :class="{ 'animating-to-grid': !heroMode, 'animating-to-hero': heroMode }">
    <div class="hero-avatar bg-gradient-to-br from-purple-300 to-pink-300
                dark:from-purple-500 dark:to-pink-500"
         aria-hidden="true">
      {{ SITE_NAME|first|default:'B' }}
    </div>
    <h2 class="hero-name" style="color: rgb(var(--foreground))">
      {{ SITE_NAME }}
    </h2>
    <p class="hero-desc" style="color: rgb(var(--muted-foreground))">
      {{ SITE_DESCRIPTION|default:'分享技术与生活的角落' }}
    </p>
    <div class="hero-stats">
      <div class="hero-stat">
        <span class="hero-stat-num" style="color: rgb(var(--primary))">{{ articles_count }}</span>
        <span class="hero-stat-label" style="color: rgb(var(--muted-foreground))">文章</span>
      </div>
      <div class="hero-stat">
        <span class="hero-stat-num" style="color: rgb(var(--primary))">{{ all_categories|length }}</span>
        <span class="hero-stat-label" style="color: rgb(var(--muted-foreground))">分类</span>
      </div>
      <div class="hero-stat">
        <span class="hero-stat-num" style="color: rgb(var(--primary))">{{ all_tags|length }}</span>
        <span class="hero-stat-label" style="color: rgb(var(--muted-foreground))">标签</span>
      </div>
    </div>
    <p class="hero-quote" style="color: rgb(var(--muted-foreground))">
      &#8220;願わくば、その先に光があるように&#8221;
    </p>
    <div class="hero-socials" :class="{ 'socials-hidden': !heroMode }">
      <a href="https://space.bilibili.com/1095999316" target="_blank" rel="noopener noreferrer"
         class="soc-link bili" title="B站">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.5 3.5c.8 0 1.5.7 1.5 1.5v5.5c0 2.5-2 5-5.5 5S9 13 9 10.5V5c0-.8.7-1.5 1.5-1.5h8zM8 10c-1.7 0-3 1.3-3 3s1.3 3 3 3V10zm-3 3c0-2.2 1.3-4 3.2-4.7.3 2.7 1.5 5.2 3.3 7-.7.3-1.5.5-2.3.6-2.7.3-4.2-.7-4.2-2.9z"/></svg>
      </a>
      <a href="https://www.douyin.com/user/self" target="_blank" rel="noopener noreferrer"
         class="soc-link dy" title="抖音">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.6 6.1c-1.5-.3-2.7-1.2-3.4-2.4C15.4 2.3 15 1 15 0h-3.6v15.8c0 1.2-.9 2.2-2.1 2.4-1.5.2-2.8-1-2.8-2.4 0-1.3 1.1-2.4 2.4-2.4.3 0 .5 0 .8.1V10c-.3 0-.5-.1-.8-.1-3.1 0-5.6 2.5-5.6 5.6 0 2.8 2 5.1 4.7 5.5 3 .5 5.6-1.7 5.6-4.6V8c1.1.7 2.4 1.2 3.8 1.2V6.1h-.1z"/></svg>
      </a>
      <a href="https://www.xiaohongshu.com/user/profile/63fb5a34000000001400f921" target="_blank" rel="noopener noreferrer"
         class="soc-link xhs" title="小红书">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm3.5 6.5c.8 0 1.5.7 1.5 1.5v4c0 .8-.7 1.5-1.5 1.5h-7c-.8 0-1.5-.7-1.5-1.5v-4c0-.8.7-1.5 1.5-1.5h7zM9 14l3-4 3 4H9z"/></svg>
      </a>
      <a href="https://www.zhihu.com/people/sans-51-55" target="_blank" rel="noopener noreferrer"
         class="soc-link zh" title="知乎">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.3 5.2c1.4 0 2.5 1.1 2.5 2.5v3.5l-2.5 3-2.5-3V7.7c0-1.4 1.1-2.5 2.5-2.5zm-3.5 7.5h7v1.5h-7v-1.5zm7 3h-7V17h7v-1.3zM5.5 6.5h4V8h-4V6.5zm4 3h-4v1.5h4V9.5z"/></svg>
      </a>
      <a href="https://weibo.com/u/7091908544" target="_blank" rel="noopener noreferrer"
         class="soc-link wb" title="微博">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M10.1 14.5c-2.5-.4-4.8.6-5.2 2.2-.4 1.6 1.3 3.2 3.8 3.6 2.5.4 4.8-.6 5.2-2.2.4-1.6-1.3-3.2-3.8-3.6zm6.2-2.8c-.9-.3-1.9.1-2.2.9-.3.8.1 1.6.9 2 .9.3 1.9-.1 2.2-.9.3-.9-.1-1.7-.9-2zm2.9-1.2c-1.9-1.2-4.3-1.4-6.2-.8-.5.1-.8.7-.7 1.2.2.5.7.8 1.2.7 1.5-.5 3.3-.4 4.8.6 1.5 1 2.2 2.6 1.9 4.3-.1.5.3 1 .8 1.1.5.1 1-.2 1.1-.8.3-2.2-.5-4.3-2.1-5.9l-.8-.4z"/></svg>
      </a>
      <a href="https://github.com" target="_blank" rel="noopener noreferrer"
         class="soc-link gh" title="GitHub">
        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg>
      </a>
    </div>
  </div>

  {# 滚动指示器 #}
  <div class="scroll-hint" :class="{ 'hint-hidden': !heroMode }" aria-hidden="true">
    <svg class="scroll-hint-chevron" fill="none" stroke="currentColor"
         style="color: rgb(var(--muted-foreground))" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
            d="M19 9l-7 7-7-7"/>
    </svg>
    <span class="scroll-hint-label" style="color: rgb(var(--muted-foreground))">向下滚动探索</span>
  </div>
</section>

<!-- ========================= Page 2: Grid ========================= -->
<section class="snap-page grid-page" id="page-2">
  <div class="container mx-auto px-4 max-w-site">

    {# 搜索框 — 翻页后出现 #}
    <div class="flex justify-center mb-6 pt-16 home-search"
         :class="{ 'search-visible': !heroMode }">
      <form action="{% url 'search' %}" method="get" class="w-full max-w-xl">
        <div class="glass-card flex items-center px-5 py-2.5 rounded-full
                    transition-shadow duration-300 hover:shadow-lg">
          <svg class="w-4 h-4 flex-shrink-0" style="color: rgb(var(--muted-foreground))"
               fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
          </svg>
          <input type="search" name="q"
                 class="flex-1 ml-2.5 bg-transparent border-none outline-none text-sm"
                 style="color: rgb(var(--foreground))" aria-label="搜索">
        </div>
      </form>
    </div>

    {# Grid 卡片群 #}
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">

      {# ==== Row 1: 个人信息 (1col, 正方) + 音乐 (3col, 横向) ==== #}
      <div class="glass-card intro-grid-card aspect-square lg:col-span-1 grid-card"
           :class="{ 'card-visible': !heroMode }" style="transition-delay: 300ms;">
        <div class="intro-grid-avatar bg-gradient-to-br from-purple-300 to-pink-300
                    dark:from-purple-500 dark:to-pink-500" aria-hidden="true">
          {{ SITE_NAME|first|default:'B' }}
        </div>
        <h2 class="intro-grid-name" style="color: rgb(var(--foreground))">
          {{ SITE_NAME }}
        </h2>
        <div class="intro-grid-stats">
          <div class="intro-grid-stat">
            <span class="intro-grid-stat-num" style="color: rgb(var(--primary))">{{ articles_count }}</span>
            <span class="intro-grid-stat-label" style="color: rgb(var(--muted-foreground))">文章</span>
          </div>
          <div class="intro-grid-stat">
            <span class="intro-grid-stat-num" style="color: rgb(var(--primary))">{{ all_categories|length }}</span>
            <span class="intro-grid-stat-label" style="color: rgb(var(--muted-foreground))">分类</span>
          </div>
          <div class="intro-grid-stat">
            <span class="intro-grid-stat-num" style="color: rgb(var(--primary))">{{ all_tags|length }}</span>
            <span class="intro-grid-stat-label" style="color: rgb(var(--muted-foreground))">标签</span>
          </div>
        </div>
      </div>

      {# 音乐播放器 — 横向 #}
      <div class="glass-card overflow-hidden lg:col-span-3 grid-card"
           :class="{ 'card-visible': !heroMode }" style="transition-delay: 350ms;"
           x-data="{ get music() { return $store.music } }">
        {# 无歌曲 #}
        <div x-show="!music.playlist.length" class="music-horiz justify-center min-h-[80px]">
          <svg class="w-5 h-5" style="color: rgb(var(--primary))" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/>
          </svg>
          <span class="text-sm font-semibold ml-2" style="color: rgb(var(--foreground))">音乐</span>
        </div>
        {# 有歌曲 #}
        <div x-show="music.playlist.length">
          <div class="music-horiz">
            <img class="music-horiz-cover"
                 :src="music.currentSong?.cover_url || ''"
                 :alt="music.currentSong?.name || ''"
                 @error="$el.style.display='none'">
            <div class="music-horiz-info">
              <p class="music-horiz-name" style="color: rgb(var(--foreground))"
                 x-text="music.currentSong?.name || '—'"></p>
              <p class="music-horiz-artist" style="color: rgb(var(--muted-foreground))"
                 x-text="music.currentSong?.artist || ''"></p>
            </div>
            <div class="music-horiz-controls">
              <button @click="music.prev()" class="music-horiz-btn"
                      style="color: rgb(var(--primary))" :disabled="!music.hasPrev">
                <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/>
                </svg>
              </button>
              <button @click="music.toggle()" class="music-horiz-btn"
                      style="background: rgb(var(--primary)); color: #fff;">
                <svg x-show="!music.isPlaying" class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z"/>
                </svg>
                <svg x-show="music.isPlaying" class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>
                </svg>
              </button>
              <button @click="music.next()" class="music-horiz-btn"
                      style="color: rgb(var(--primary))" :disabled="!music.hasNext">
                <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/>
                </svg>
              </button>
            </div>
          </div>
          {# 进度条 — 在 music-horiz 外面，独立一行 #}
          <div class="music-progress-bar"
               @click="music.seek(($event.offsetX / $event.target.offsetWidth))">
            <div class="h-full rounded-full transition-all duration-300"
                 style="background: rgb(var(--primary));"
                 :style="{ width: (music.progress * 100).toFixed(1) + '%' }"></div>
          </div>
        </div>
      </div>

      {# ==== Row 2: 歌词横幅（通栏） ==== #}
      <div class="glass-card lg:col-span-4 lyric-banner grid-card"
           :class="{ 'card-visible': !heroMode }" style="transition-delay: 400ms;"
           x-data="{ get music() { return $store.music } }">
        <p class="text-base italic" style="color: rgb(var(--muted-foreground))"
           x-text="music.currentSong ? (music.currentLrc || '♫ 暂无歌词') : '&#8220;願わくば、その先に光があるように&#8221;'"></p>
        <p class="text-xs mt-0.5" style="color: rgb(var(--primary))"
           x-show="music.currentSong"
           x-text="'♫ ' + (music.currentSong?.name || '') + ' — ' + (music.currentSong?.artist || '')"></p>
      </div>

      {# ==== Row 3: 推荐文章 (3col) + 地图 (1col, 正方) ==== #}
      {% if article_list.0 %}
      <div class="glass-card overflow-hidden lg:col-span-3 grid-card featured-article"
           :class="{ 'card-visible': !heroMode }" style="transition-delay: 450ms;">
        {% with article=article_list.0 %}
        <div class="flex flex-col sm:flex-row">
          {% with cover=article.get_cover_url %}
          {% if cover %}
          <div class="sm:w-2/5 flex-shrink-0 article-cover">
            <img src="{{ cover }}" alt="{{ article.title }}"
                 class="w-full h-full object-cover" loading="lazy">
          </div>
          {% endif %}
          {% endwith %}
          <div class="flex-1 p-3 min-w-0">
            <div class="flex items-center gap-2 mb-1.5">
              <span class="text-xs px-2 py-0.5 rounded-full"
                    style="background: rgb(var(--primary) / 0.12); color: rgb(var(--primary))">
                {{ article.category.name|default:'未分类' }}
              </span>
              <span class="text-xs" style="color: rgb(var(--muted-foreground))">
                {% datetimeformat article.pub_time %}
              </span>
            </div>
            <h3 class="text-lg font-bold mb-1.5 line-clamp-2">
              <a href="{{ article.get_absolute_url }}" class="hover:underline"
                 style="color: rgb(var(--foreground))">
                {{ article.title }}
              </a>
            </h3>
            <p class="text-xs line-clamp-2" style="color: rgb(var(--muted-foreground))">
              {{ article.body|custom_markdown|striptags|truncatechars:150 }}
            </p>
            <a href="{{ article.get_absolute_url }}"
               class="inline-block mt-1.5 text-xs font-medium transition-colors"
               style="color: rgb(var(--primary))">
              阅读全文 &rarr;
            </a>
          </div>
        </div>
        {% endwith %}
      </div>
      {% endif %}

      {# 地图 — 正方形 #}
      <div class="glass-card overflow-hidden aspect-square lg:col-span-1 grid-card mini-map-card"
           :class="{ 'card-visible': !heroMode }" style="transition-delay: 500ms;">
        <a href="{% url 'blog:map' %}" class="block w-full h-full relative">
          <div id="mini-map" style="width:100%;height:100%;"></div>
          <div class="mini-map-overlay">
            <p class="font-semibold text-sm" style="color: rgb(var(--foreground))">地图打卡</p>
            <p class="text-xs" style="color: rgb(var(--muted-foreground))">
              {{ map_marker_count }} 个足迹
            </p>
          </div>
        </a>
      </div>

      {# ==== Row 4: 3 篇文章 错落 (1+2+1) ==== #}
      {% for article in article_list|slice:"1:4" %}
      {% if forloop.counter == 1 %}
      <div class="glass-card p-3 lg:col-span-1 grid-card"
           :class="{ 'card-visible': !heroMode }" style="transition-delay: 550ms;">
        {% with cover=article.get_cover_url %}
        {% if cover %}
        <div class="h-20 -mx-3 -mt-3 mb-2 rounded-t-2xl overflow-hidden">
          <img src="{{ cover }}" alt="{{ article.title }}"
               class="w-full h-full object-cover" loading="lazy">
        </div>
        {% endif %}
        {% endwith %}
        <span class="text-xs px-1.5 py-0.5 rounded-full"
              style="background: rgb(var(--primary) / 0.12); color: rgb(var(--primary))">
          {{ article.category.name|default:'未分类' }}
        </span>
        <h4 class="font-semibold text-sm mt-1 line-clamp-2">
          <a href="{{ article.get_absolute_url }}" class="hover:underline"
             style="color: rgb(var(--foreground))">{{ article.title }}</a>
        </h4>
      </div>
      {% elif forloop.counter == 2 %}
      <div class="glass-card p-3 lg:col-span-2 grid-card"
           :class="{ 'card-visible': !heroMode }" style="transition-delay: 600ms;">
        {% with cover=article.get_cover_url %}
        {% if cover %}
        <div class="h-24 -mx-3 -mt-3 mb-2 rounded-t-2xl overflow-hidden">
          <img src="{{ cover }}" alt="{{ article.title }}"
               class="w-full h-full object-cover" loading="lazy">
        </div>
        {% endif %}
        {% endwith %}
        <div class="flex items-center gap-2 mb-1">
          <span class="text-xs px-1.5 py-0.5 rounded-full"
                style="background: rgb(var(--primary) / 0.12); color: rgb(var(--primary))">
            {{ article.category.name|default:'未分类' }}
          </span>
          <span class="text-xs" style="color: rgb(var(--muted-foreground))">
            {% datetimeformat article.pub_time %}
          </span>
        </div>
        <h4 class="font-semibold line-clamp-1">
          <a href="{{ article.get_absolute_url }}" class="hover:underline"
             style="color: rgb(var(--foreground))">{{ article.title }}</a>
        </h4>
        <p class="text-xs mt-1 line-clamp-2" style="color: rgb(var(--muted-foreground))">
          {{ article.body|custom_markdown|striptags|truncatechars:80 }}
        </p>
      </div>
      {% else %}
      <div class="glass-card p-3 lg:col-span-1 grid-card"
           :class="{ 'card-visible': !heroMode }" style="transition-delay: 650ms;">
        {% with cover=article.get_cover_url %}
        {% if cover %}
        <div class="h-20 -mx-3 -mt-3 mb-2 rounded-t-2xl overflow-hidden">
          <img src="{{ cover }}" alt="{{ article.title }}"
               class="w-full h-full object-cover" loading="lazy">
        </div>
        {% endif %}
        {% endwith %}
        <span class="text-xs px-1.5 py-0.5 rounded-full"
              style="background: rgb(var(--primary) / 0.12); color: rgb(var(--primary))">
          {{ article.category.name|default:'未分类' }}
        </span>
        <h4 class="font-semibold text-sm mt-1 line-clamp-2">
          <a href="{{ article.get_absolute_url }}" class="hover:underline"
             style="color: rgb(var(--foreground))">{{ article.title }}</a>
        </h4>
      </div>
      {% endif %}
      {% endfor %}

      {# 查看全部文章 #}
      <div class="lg:col-span-4 flex items-center justify-center pt-1 grid-card"
           :class="{ 'card-visible': !heroMode }" style="transition-delay: 700ms;">
        <a href="{% url 'blog:articles' %}"
           class="inline-block glass-card px-6 py-2 text-sm font-medium
                  transition-all duration-300 hover:scale-105"
           style="color: rgb(var(--primary))">
          查看全部文章 &rarr;
        </a>
      </div>

    </div>{# end grid #}
  </div>{# end container #}
</section>

{# 迷你地图 Leaflet #}
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
        integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
<script>
(function() {
  var container = document.getElementById('mini-map');
  if (!container) return;
  var isDark = document.documentElement.classList.contains('dark');
  var tileUrl = isDark
    ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
    : 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png';
  var map = L.map('mini-map', {
    center: [35.86, 104.19], zoom: 4,
    scrollWheelZoom: false, dragging: false, doubleClickZoom: false,
    touchZoom: false, zoomControl: false, attributionControl: false
  });
  L.tileLayer(tileUrl, { subdomains: 'abcd', maxZoom: 19 }).addTo(map);
  var markers = {{ map_markers|safe|default:'[]' }};
  markers.forEach(function(m) {
    L.circleMarker([m.lat, m.lng], {
      radius: 3, fillColor: '#a855f7', fillOpacity: 0.8, color: '#fff', weight: 1
    }).addTo(map);
  });
})();
</script>

{# FLIP 动画 Alpine 组件 #}
<script>
document.addEventListener('alpine:init', () => {
  Alpine.data('homepageScroll', () => ({
    heroMode: true,
    heroDX: 0,
    heroDY: 0,
    _measured: false,
    _snapping: false,
    _ticking: false,

    init() {
      this.$nextTick(() => this.measureAndSetup());
      window.addEventListener('resize', () => this.measureAndSetup());
    },

    /* 测量 hero 位置 → grid 位置 → 计算偏移 */
    measureAndSetup() {
      const card = this.$refs.heroCard;
      if (!card) return;

      // 强制无 transform 状态读取 grid 自然位置
      card.style.transition = 'none';
      card.style.transform = 'none';
      void card.offsetHeight;

      // 获取 Page 1 居中位置
      const vw = window.innerWidth, vh = window.innerHeight;
      const heroRect = card.getBoundingClientRect();
      const heroCX = heroRect.left + heroRect.width / 2;
      const heroCY = heroRect.top + heroRect.height / 2;

      // 获取 Page 2 grid 中个人信息卡的位置
      const gridCard = document.querySelector('.intro-grid-card');
      let gridCX = heroCX, gridCY = heroCY;
      if (gridCard) {
        const gRect = gridCard.getBoundingClientRect();
        // grid 卡片在 Page 2，需要考虑到 scroll offset
        gridCX = gRect.left + gRect.width / 2;
        gridCY = gRect.top + gRect.height / 2 - vh; // 减去 Page 2 的偏移
      }

      this.heroDX = gridCX - heroCX;
      this.heroDY = gridCY - heroCY;
      this._measured = true;

      // 恢复 transition 状态
      card.style.transition = '';
      void card.offsetHeight;
    },

    onScroll() {
      if (!this._measured) return;
      if (this._snapping) return;
      if (!this._ticking) {
        this._ticking = true;
        requestAnimationFrame(() => {
          this._doCheck();
          this._ticking = false;
        });
      }
    },

    _doCheck() {
      const sy = window.scrollY;
      const vh = window.innerHeight;
      const threshold = vh * 0.4;
      const hysteresisDown = vh * 0.4;
      const hysteresisUp = vh * 0.25;

      // 如果用户正在 Page 2 内滚动（scrollY > vh 附近），不触发翻回
      if (sy > vh * 0.8 && this.heroMode === false) return;
      // 如果用户在 Page 1 顶部，不触发翻页
      if (sy < vh * 0.1 && this.heroMode === true) return;

      if (sy > hysteresisDown && this.heroMode) {
        this.flipToGrid();
      } else if (sy < hysteresisUp && !this.heroMode) {
        this.flipToHero();
      }
    },

    flipToGrid() {
      this.heroMode = false;
      this._snapping = true;
      // 磁性翻页到 Page 2
      window.scrollTo({ top: window.innerHeight, behavior: 'smooth' });
      setTimeout(() => { this._snapping = false; }, 900);
    },

    flipToHero() {
      this.heroMode = true;
      this._snapping = true;
      // 磁性翻回 Page 1
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => { this._snapping = false; }, 900);
    },
  }));
});
</script>
{% endblock %}
```

### A.2.2 关键实现细节说明

**1. FLIP 动画原理:**
- `heroCard` 是唯一的个人信息卡 DOM 元素
- `measureAndSetup()` 测量它在 Page 1（居中）和 Page 2（grid 格子）中的位置差
- `heroMode` 为 true 时卡片 transform: translate(0, 0)（在 Page 1 自然位置）
- `heroMode` 为 false 时卡片 transform: translate(dx, dy)（视觉上位移到 Page 2 位置）
- CSS transition 负责丝滑动画（0.8s cubic-bezier）

**2. 磁性翻页:**
- 不依赖纯 CSS Scroll Snap 的吸附，用程序化 `window.scrollTo`
- 用户滚过 40% 视口 → `scrollTo(1vh, smooth)` → CSS snap 也帮忙吸附
- 用户滚回 25% 视口以下 → `scrollTo(0, smooth)`
- `_snapping` 锁防止翻页期间重复触发
- rAF 节流防止高频 scroll 事件

**3. 卡片浮现动画:**
- 所有 Page 2 卡片初始 `opacity: 0`（`.grid-card` class）
- `heroMode === false` 时添加 `.card-visible` class（`opacity: 1`）
- 每个卡片有不同的 `transition-delay`（300ms ~ 700ms）
- 搜索框用单独的 `.home-search` 动画

**4. 社交图标:**
- Page 1 hero 模式时显示（`.hero-socials`）
- 翻页后隐藏（`:class="{ 'socials-hidden': !heroMode }"`）
- Page 2 个人信息卡很小，不放社交图标（用户明确要求）

**5. 迷你地图:**
- CartoDB Voyager 瓦片（亮暗通用）
- center: [35.86, 104.19]（中国地理中心）, zoom: 4
- 标记 radius: 3（缩小），颜色紫色 `#a855f7`

### A.3 测试验证步骤

```
1. python manage.py check  # 确保 0 issues
2. python manage.py runserver
3. 浏览器打开 http://127.0.0.1:8000/
4. 检查 Page 1: 个人信息卡是否居中, 社交图标是否可见
5. 向下滚动超过 40%: 页面是否自动翻到 Page 2
6. 检查 Page 2: 搜索框是否出现, 卡片是否错落浮现
7. 个人信息卡是否移动到 grid 位置（视觉效果）
8. 向上滚回顶部: 是否翻回 Page 1, 个人信息卡是否回位
9. 音乐卡片: 播放/暂停/上下一首/进度条点击跳转
10. 歌词横幅: 是否实时显示 LRC
11. 迷你地图: 是否显示中国+标记
12. 亮暗色切换: 迷你地图瓦片是否跟随切换
```

### A.4 Commit 计划

```
Commit 1: "fix: Scroll Snap 两页布局 + FLIP 个人信息卡移动动画"
  → index_display.html 完整文件（所有 HTML/CSS/JS）

Commit 2: "fix: 程序化磁性翻页 — 替代纯 CSS Snap"
  → 如有增量修改

Commit 3: "fix: 卡片浮现时序 + 搜索框动画 + 微调"
  → transition-delay 调整, 样式微调
```

---

# 第四部分：Track B — 后端修复 + 音乐 + 背景 + 暗色模式

## B.0 你只编辑这些文件

```
blog/models.py                              ← Song 模型修复 (line 429-450)
blog/views.py                               ← MusicStreamView 修复 (line 664-682)
frontend/src/components/musicPlayer.js      ← 音量控制（全文件修改）
frontend/src/features/darkMode.js           ← classList 修复 (line 34-47)
templates/share_layout/base.html            ← 背景动态加载 (line 190-208)
templates/blog/gallery_list.html            ← 去底图背景 (line 19)
```

绝不碰：
- `templates/blog/index_display.html` （Track A 的）
- `frontend/src/pet/*` （Track C 的）
- `blog/pet_utils.py` （Track C 的）
- `blog/migrations/` 下的文件内容（只做 git add，不改内容）

## B.1 需求 1：修复 Song 模型（阻塞性 bug）

### 问题

- `blog/models.py` line 436: `ncm_id = models.BigIntegerField('网易云歌曲ID', unique=True)` 
- 迁移 `0012_add_mp3_file_to_song.py` 已经从数据库移除了 `ncm_id` 列，添加了 `mp3_file` 列
- `blog/views.py` line 671: `MusicStreamView` 使用 `song.ncm_id` 会抛出 `OperationalError: no such column: blog_song.ncm_id`

### 修改 1/2: models.py

**当前代码** (line 429-450):
```python
# [PHASE3] 音乐模块 — Song 模型
class Song(models.Model):
    """歌曲 — NCM API 缓存"""
    name = models.CharField('歌曲名', max_length=200)
    artist = models.CharField('歌手', max_length=200)
    album = models.CharField('专辑', max_length=200, blank=True)
    cover_url = models.URLField('封面图URL', max_length=500, blank=True)
    ncm_id = models.BigIntegerField('网易云歌曲ID', unique=True)
    lrc_lyric = models.TextField('原文歌词(LRC)', blank=True)
    tlyric = models.TextField('翻译歌词(LRC)', blank=True)
    duration = models.PositiveIntegerField('时长(秒)', default=0)
    order = models.PositiveIntegerField('排序', default=0)
    is_active = models.BooleanField('启用', default=True)
    creation_time = models.DateTimeField('creation time', default=now)
```

**替换为**:
```python
# [PHASE3] 音乐模块 — Song 模型
class Song(models.Model):
    """歌曲 — 本地 MP3 + NCM 元数据"""
    name = models.CharField('歌曲名', max_length=200)
    artist = models.CharField('歌手', max_length=200)
    album = models.CharField('专辑', max_length=200, blank=True)
    cover_url = models.URLField('封面图URL', max_length=500, blank=True)
    mp3_file = models.FileField('MP3文件', upload_to='music/', blank=True, null=True)
    lrc_lyric = models.TextField('原文歌词(LRC)', blank=True)
    tlyric = models.TextField('翻译歌词(LRC)', blank=True)
    duration = models.PositiveIntegerField('时长(秒)', default=0)
    order = models.PositiveIntegerField('排序', default=0)
    is_active = models.BooleanField('启用', default=True)
    creation_time = models.DateTimeField('creation time', default=now)
```

**关键变更**: `ncm_id` 字段删除，`mp3_file` 字段添加。其他不变。

### 修改 2/2: views.py

**当前 MusicStreamView** (line 664-682):
```python
class MusicStreamView(View):
    """GET /api/music/stream/<song_id>/ — 代理 NCM 音频流"""

    def get(self, request, song_id):
        song = get_object_or_404(Song, pk=song_id, is_active=True)
        import requests as req
        try:
            r = req.get(f"http://localhost:3000/song/url", params={"id": song.ncm_id},
                        timeout=8)
            r.raise_for_status()
            data = r.json()
            url = data.get("data", [{}])[0].get("url") if data.get("data") else None
            if url:
                return HttpResponse(
                    '', status=302, headers={'Location': url, 'Cache-Control': 'no-cache'})
        except req.RequestException:
            pass
        return JsonResponse({"error": "Stream not available"}, status=503)
```

**替换为**:
```python
class MusicStreamView(View):
    """GET /api/music/stream/<song_id>/ — 返回本地 MP3 文件流"""

    def get(self, request, song_id):
        song = get_object_or_404(Song, pk=song_id, is_active=True)
        if song.mp3_file:
            return HttpResponse(
                '', status=302,
                headers={'Location': song.mp3_file.url, 'Cache-Control': 'no-cache'})
        return JsonResponse({"error": "No audio file"}, status=503)
```

## B.2 需求 2：音乐播放器默认音量 20%

### 文件: `frontend/src/components/musicPlayer.js`

### 当前状态

文件开头没有音量常量定义。Alpine Store 没有 `volume`、`_gainNode`、`setVolume()` 等属性。

### 修改步骤

**步骤 1**: 在文件顶部（`import Alpine from 'alpinejs';` 之后, `/* ======== LRC 解析工具 ======== */` 之前）插入:

```javascript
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
```

**步骤 2**: 在 Alpine Store 初始化中添加音量相关属性。找到 `Alpine.store('music', {` 那一行，在 store 对象中添加:

```javascript
    // 音量控制
    volume: getSavedVolume(),
    _audioContext: null,
    _gainNode: null,

    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, parseFloat(v) || 0));
      if (this._gainNode) {
        this._gainNode.gain.value = this.volume;
      }
      localStorage.setItem(VOLUME_STORAGE_KEY, this.volume);
    },
```

**步骤 3**: 修改 `_initDone` 初始化逻辑，使其初始化 `AudioContext` + `GainNode`。找到 `_initDone: false,` 和初始化 audio 的代码，确保 Web Audio API 被使用。

**步骤 4**: 更新 `base.html` 中的 miniPlayer 音量滑块。在 `templates/share_layout/base.html` 中找到 miniPlayer 组件，在控制按钮附近添加:

```html
<input type="range" min="0" max="100"
       :value="Math.round($store.music.volume * 100)"
       @input="$store.music.setVolume($event.target.value / 100)"
       class="volume-slider w-16 h-1 appearance-none rounded-full cursor-pointer
              bg-[rgb(var(--foreground)/0.15)] [&::-webkit-slider-thumb]:appearance-none
              [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:h-3
              [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[rgb(var(--primary))]"
       title="音量">
```

**注意**: 步骤 4 需要你读 `base.html` 找到 miniPlayer 组件的具体位置。miniPlayer 是 `x-data="miniPlayer"` 的 Alpine 组件。

## B.3 需求 3：暗色模式切换 bug 修复

### 文件: `frontend/src/features/darkMode.js`

### 问题

`applyTheme()` 函数（line 34-41）只设置了 `data-theme` attribute，但没有添加/移除 `classList.add('dark')`。然而 `base.html` 的内联 anti-flicker 脚本同时设置了 attribute 和 class。导致：
- 首次加载（内联脚本）用 class + attribute → 正常
- 用户切换主题（darkMode.js）只用 attribute → CSS 可能不生效

### 修改

**当前代码** (line 34-41):
```javascript
function applyTheme(theme) {
    if (theme === 'dark') {
        document.documentElement.setAttribute(THEME_ATTR, 'dark');
        document.body.setAttribute(THEME_ATTR, 'dark');
    } else {
        document.documentElement.removeAttribute(THEME_ATTR);
        document.body.removeAttribute(THEME_ATTR);
    }
}
```

**替换为**:
```javascript
function applyTheme(theme) {
    const root = document.documentElement;
    const body = document.body;
    if (theme === 'dark') {
        root.setAttribute(THEME_ATTR, 'dark');
        root.classList.add('dark');
        body.setAttribute(THEME_ATTR, 'dark');
        body.classList.add('dark');
    } else {
        root.removeAttribute(THEME_ATTR);
        root.classList.remove('dark');
        body.removeAttribute(THEME_ATTR);
        body.classList.remove('dark');
    }
}
```

同时确保 `setTheme()` 也调用 `background.js` 的主题切换。在 `setTheme()` 函数中，在 `document.dispatchEvent(event);` 之后添加:

```javascript
    // 通知背景管理器切换主题
    if (window.__bgSetTheme) {
        window.__bgSetTheme(validTheme);
    }
```

并在 `background.js` 的 `init()` 末尾暴露:
```javascript
window.__bgSetTheme = setTheme;
```

但这个修改不是必须的（`theme-change` 事件已经存在，`background.js` 如果监听了就能响应）。检查一下 `background.js` 是否监听了 `theme-change` 事件，如果没有监听，在 `background.js` 的 `init()` 中添加:

```javascript
window.addEventListener('theme-change', function(e) {
    setTheme(e.detail.theme);
});
```

## B.4 需求 4：背景图片动态加载

### 文件: `templates/share_layout/base.html`

### 问题

`window.BACKGROUND_CONFIG`（line 191-208）使用硬编码的 `{% static 'backgrounds/light/1.png' %}` 等路径。`background_image_processor` 上下文处理器已经注入了 `BG_IMAGES_LIGHT` 和 `BG_IMAGES_DARK` 变量（Python list of URL strings），但模板没有使用。

### 修改

**当前代码** (line 189-208):
```javascript
// 背景壁纸配置 — background.js 在初始化时读取此对象
window.BACKGROUND_CONFIG = {
  light: [
    '{% static "backgrounds/light/1.png" %}',
    '{% static "backgrounds/light/l2.png" %}',
    '{% static "backgrounds/light/l3.png" %}',
    '{% static "backgrounds/light/l4.png" %}',
    '{% static "backgrounds/light/l5.png" %}',
  ],
  dark: [
    '{% static "backgrounds/dark/d1.png" %}',
    '{% static "backgrounds/dark/d2.png" %}',
    '{% static "backgrounds/dark/d3.png" %}',
    '{% static "backgrounds/dark/d4.png" %}',
    '{% static "backgrounds/dark/d5.png" %}',
    '{% static "backgrounds/dark/d6.png" %}',
    '{% static "backgrounds/dark/d7.png" %}',
  ]
};
```

**替换为**:
```javascript
// 背景壁纸配置 — 由 Admin 管理, background_image_processor 提供
window.BACKGROUND_CONFIG = {
  light: {{ BG_IMAGES_LIGHT|safe }},
  dark: {{ BG_IMAGES_DARK|safe }},
};
```

**重要**: `BG_IMAGES_LIGHT` 和 `BG_IMAGES_DARK` 的值由 `background_image_processor` 提供。它们是 Python 的 `list` 类型，在 Django 模板中被渲染为 JSON 数组格式（如 `['/media/bg/1.png', '/media/bg/2.png']`）。`|safe` 过滤器防止 HTML 转义。

**验证**: 如果 Admin 中没有配置任何 BackgroundImage，`BG_IMAGES_LIGHT` 应该是带 fallback 的：`background_image_processor` 代码（`blog/context_processors.py` line 58-70）在 Admin 无配置时会 fallback 到静态文件。

## B.5 需求 5：相册卡片去底图背景

### 文件: `templates/blog/gallery_list.html`

### 修改

**当前代码** (line 19):
```html
            <div class="polaroid-frame bg-white/90 dark:bg-gray-800/90 shadow-lg
```

**替换为**:
```html
            <div class="polaroid-frame bg-transparent shadow-lg
```

**目的**: 让相册图片和标题悬浮在页面上，不要有明显的卡片背景。

## B.6 需求 6：commit 所有 uncommitted migrations

```bash
git add blog/migrations/0011_analytics_code_optional.py
git add blog/migrations/0012_add_mp3_file_to_song.py
git add blog/migrations/0013_backgroundimage_defaultcover_mapmarker.py
git add blog/migrations/0014_add_pet_state.py
git add blog/migrations/0015_pet_token_config.py
git commit -m "chore: commit pending migrations 0011-0015"
```

## B.7 背景轮换逻辑验证

### 文件: `frontend/src/effects/background.js`

当前 `background.js` 通过 `window.BACKGROUND_CONFIG` 读取背景列表，通过 `readConfig()` 从 CSS 变量 `--bg-rotate-interval` 读取轮换间隔（小时）。

**验证步骤**:
1. 在 `anime-theme.css` 中确认 `--bg-rotate-interval` 已定义（单位：小时），默认 0（不轮换）。
2. 确认 `background.js` 的 `getTimeBasedIndex()` 用时间戳 = 所有用户在同一时段看到同一张背景。
3. 确认 `background.js` 监听了 `theme-change` 事件以便暗色切换时换背景。

如果 `background.js` 没有监听 `theme-change`，在 `init()` 中添加:
```javascript
window.addEventListener('theme-change', function(e) {
    setTheme(e.detail.theme);
});
```

## B.8 测试验证步骤

```
1. python manage.py check  # 必须 0 issues
2. python manage.py shell -c "
   from blog.models import Song
   # 验证 Song 模型没有 ncm_id 字段
   print([f.name for f in Song._meta.get_fields()])
   # 应该包含 'mp3_file'，不包含 'ncm_id'
   "
3. 启动 dev server: python manage.py runserver
4. Admin 后台 → 上传测试歌曲 → 首页音乐卡片播放 → 音量是否默认低
5. 切换亮/暗色 → 是否正常切换（无闪烁，背景跟着换）
6. Admin 后台 → 上传背景图片 (BackgroundImage) → 首页背景是否显示上传的图片
7. Admin 后台 → 上传默认封面 (DefaultCover) → 无图片文章是否显示默认封面
8. 相册页面 → 卡片背景是否透明悬浮
```

## B.9 Commit 计划

```
Commit 1: "fix: Song 模型 mp3_file 替换 ncm_id, 匹配迁移 0012"
  → blog/models.py + blog/views.py (MusicStreamView)

Commit 2: "feat: 音乐播放器默认音量 20% + Web Audio API GainNode"
  → frontend/src/components/musicPlayer.js + base.html (音量滑块)

Commit 3: "fix: 暗色模式 classList 同步 + 背景图动态加载 + 相册卡片透明"
  → darkMode.js + base.html + gallery_list.html

Commit 4: "chore: commit pending migrations 0011-0015"
  → blog/migrations/0011-0015 (git add only, 不改内容)
```

---

# 第五部分：Track C — 桌宠系统完善

## C.0 你只编辑这些文件

```
frontend/src/pet/minigames.js              ← 百科问答领域保存
frontend/src/pet/expressionController.js   ← 表情验证
frontend/src/pet/autoTrigger.js            ← 82条触发语核对
frontend/src/pet/chatService.js            ← site info 传递
frontend/src/pet/growthSystem.js           ← 经验值验证（可能不改）
blog/pet_utils.py                          ← Site Info Card
blog/views.py                              ← PetChatView (line ~730+)
```

绝不碰：
- `templates/blog/index_display.html` （Track A 的）
- `blog/models.py` （Track B 的，除了可能需要读 Song 模型）
- `frontend/src/components/musicPlayer.js` （Track B 的）

## C.1 Live2D 表情验证

### 现状

`static/pet/model/cat.model3.json` 的内容:
```json
{
  "Version": 3,
  "FileReferences": {
    "Moc": "cat.moc3",
    "Textures": ["cat.4096/texture_00.png"],
    "Physics": "cat.physics3.json",
    "DisplayInfo": "cat.cdi3.json"
  },
  "Groups": [
    {
      "Target": "Parameter",
      "Name": "LipSync",
      "Ids": []
    },
    {
      "Target": "Parameter",
      "Name": "EyeBlink",
      "Ids": ["ParamEyeLOpen", "ParamEyeROpen"]
    }
  ]
}
```

### 结论

**该模型文件不包含 `Expressions` 字段。** 这意味着：
- Live2D Cubism SDK 无法通过标准的 `setExpression()` 方法切换表情
- 模型支持: EyeBlink（眨眼，通过 `ParamEyeLOpen`/`ParamEyeROpen` 参数）
- 模型支持: LipSync（嘴型同步，但 `Ids` 为空，实际不支持）

### 你需要做的

在 `expressionController.js` 中:
1. 确认当前代码不调用 `setExpression()` 方法（因为模型不支持）
2. 如果当前代码尝试调用 `setExpression()`，改为通过控制 `ParamEyeLOpen`/`ParamEyeROpen` 参数来实现简单的"情绪表达":
   - 开心: 快速眨眼 (param 值快速 1→0→1)
   - 困倦: 半闭眼 (param 值 = 0.5)
   - 惊讶: 眼睛张大 (param 值 = 1.2, 大眼效果)
3. 在代码注释中说明: "该 cat 模型不包含 Expression 参数，采用参数操纵实现简易表情"
4. 添加 CSS 辅助效果: 通过 canvas 的 CSS transform 实现弹跳(scale)、倾斜(rotate)、脸红(overlay)

具体来说，修改 `expressionController.js`:
```javascript
/**
 * 表情控制器 — 基于 Live2D 参数操纵（cat 模型不支持标准 Expression）
 *
 * cat.model3.json 的 Groups 中:
 *   - EyeBlink: ParamEyeLOpen, ParamEyeROpen (支持眨眼)
 *   - LipSync: 空 (不支持嘴型同步)
 *   - 无 Expressions 字段
 *
 * 通过操纵以下参数实现情绪表达:
 *   开心: 快速眨眼 + canvas scale(1.05)
 *   生气: 眼睛微闭 + canvas rotate(-2deg)
 *   惊讶: 眼睛张大 + canvas scale(1.1)
 *   困倦: 半闭眼 + canvas translateY(5px)
 *   害羞: 快速眨眼 + 红色 overlay
 */
```

## C.2 核对 82 条触发语

### 文件: `frontend/src/pet/autoTrigger.js`

### 文件: `桌宠的自动触发的功能.txt`（项目根目录）

### 核对流程

逐条对照需求文档和代码:

```
需求 #1-6 (时间问候):       检查 autoTrigger.js 中的时间段判断
需求 #7-10 (停留超时):      检查 S.idle5Triggered 等状态
需求 #11-12 (页面切换):     检查 visibilitychange 事件监听
需求 #13-16 (暗亮色切换):   检查 theme-change 事件监听
需求 #17-22 (天气):         检查是否已实现天气 API 调用（如实说明未实现）
需求 #23-30 (页面/内容):    检查路径监听和滚动监听
需求 #31-35 (点击桌宠):     检查 pet:click 事件监听
需求 #36 (双击):            检查 pet:dblclick 或双击逻辑
需求 #37 (长按):            检查 pet:longpress 事件
需求 #38-38a (拖拽):        检查 pet:drag 事件
需求 #39 (滚轮缩放):        检查 wheel 事件
需求 #40-41 (点赞/评论):    检查是否有相关事件监听
需求 #42-46 (音乐):         检查 pet:music-event 事件
需求 #47-53 (节日):         检查日期判断逻辑
需求 #54-64 (随机闲聊):     检查随机触发逻辑
需求 #65-69 (小游戏):       检查 pet:game-event 事件
需求 #70-74 (特殊事件):     检查 referrer/resize/online/Konami
需求 #75-79 (养成/等级):    检查 pet:level-up 事件
需求 #80-82 (LLM错误):      检查 pet:llm-error 事件
```

对于每条:
- 如果已实现: 确认触发条件和消息文本与需求文档一致
- 如果未实现: 添加到代码中
- 如果实现不完整: 补全

**注意**: 自动触发全部是预设固定文本，不调用 LLM，不消耗 Token。

## C.3 Site Info Card

### 文件: `blog/pet_utils.py`

### 当前状态

`build_system_prompt()` 函数只注入了 `blog_name`, `blog_description`, `blog_url`。没有文章数量、分类、站长等信息。

### 修改

在 `build_system_prompt()` 函数中添加 site info 参数和注入逻辑:

```python
def build_system_prompt(blog_name, blog_description="", blog_url="",
                        site_info=None, memory=None):
    """构建角色 System Prompt"""
    prompt = f"""你是在「{blog_name}」博客生活的桌宠角色「洛茜」。
性别: 女 | 性格: 活泼可爱、有点傲娇、喜欢和访客聊天
回答控制在 1~3 句话，用日系语气，适当使用「~」「嘛」「呢」「哟」等语气词
不知道的事情诚实说不知道，不要编造"""

    if blog_description:
        prompt += f"\n\n关于博客: {blog_description}"
    if blog_url:
        prompt += f"\n博客地址: {blog_url}"

    if site_info:
        prompt += f"\n\n{site_info}"

    if memory:
        prompt += f"\n\n你对当前访客的了解: {compress_memory(memory)}"

    return prompt
```

然后在 `blog/views.py` 的 `PetChatView` 中构建 site_info 字符串并传入:

```python
# 在 PetChatView.post() 中, 调用 build_system_prompt 之前:
from blog.models import Article, Category
article_count = Article.objects.filter(status='p', type='a').count()
categories = ', '.join(Category.objects.values_list('name', flat=True)[:10])
site_info = f"""【本站信息卡 — 仅在用户询问相关问题时参考】
- 文章总数: {article_count}
- 分类: {categories}
- 站长: sans186
- 技术栈: Django + Alpine.js + Tailwind CSS
- 功能: 文章/相册/音乐/地图打卡/桌宠AI"""
```

## C.4 百科问答领域保存

### 文件: `frontend/src/pet/minigames.js`

### 修改

在 `petQuiz()` 组件中，当用户选择领域时，将领域保存到 `PetState`:

```javascript
// 在 chooseCategory(id) 方法中添加:
chooseCategory(id) {
  this.category = id;
  // 保存到服务器
  import('./chatService.js').then(m => {
    m.updatePetState({ quiz_category: id });
  });
  // 也保存到 growthSystem 的 state
  import('./growthSystem.js').then(m => {
    const state = m.getState();
    if (state) state.quizCategory = id;
  });
},
```

## C.5 成长系统经验值验证

### 文件: `frontend/src/pet/growthSystem.js`

### 验证清单

无需修改代码，只需验证以下值是否正确:

```
经验值:
  猜拳赢: +3exp (日上限 30)
  猜拳输: +1exp (日上限 15)
  接糖: +2exp (日上限 40)
  接糖奖励: +5exp (日上限 15) [奖励部分]
  百科答对: +5exp (日上限 30)
  百科答错: +1exp (日上限 10)
  聊天: +3exp (日上限 20)
  首访: +3exp

等级公式: level = floor(sqrt(exp / 10)) + 1
  Lv1: 0-9 exp
  Lv2: 10-39 exp
  Lv3: 40-89 exp
  Lv5: 160-249 exp
  Lv10: 810-959 exp

Token 公式: min(base + (level-1) * per_level, cap)
  默认: base=5000, per_level=500, cap=20000
  Lv1: 5000
  Lv5: 7000
  Lv10: 9500
  Lv31: 20000 (cap)
```

如果发现值不匹配，修正它们。如果都正确，不做修改。

## C.6 测试验证步骤

```
1. 检查 Live2D 模型: cat.model3.json 是否包含 Expressions → 结论: 不包含
2. autoTrigger.js: 对照需求文档逐条 check
3. Site Info Card: 发送聊天消息 "这个博客有多少文章？" → LLM 能否正确回答
4. 百科问答: 切换领域 → 刷新页面 → 领域是否保存
5. 成长系统: 触发各游戏 → 经验值是否按预期增加
```

## C.7 Commit 计划

```
Commit 1: "fix: Live2D 表情验证 — cat 模型不支持 Expression, 改用参数操纵"
  → expressionController.js (更新注释和实现)

Commit 2: "fix: 核对并补全 82 条自动触发语 + Site Info Card"
  → autoTrigger.js + pet_utils.py + views.py (PetChatView)

Commit 3: "feat: 百科问答领域保存到 PetState"
  → minigames.js
```

---

# 第六部分：三轨完成后（Wave 2 合并）

## 合并步骤

```bash
# 1. 切回 master
git checkout master

# 2. 依次合并（按 B → C → A 顺序，减少冲突）
git merge phase5-recovery-trackB
# 如果有冲突，解决后 commit

git merge phase5-recovery-trackC
# blog/views.py 可能有冲突（Track B 改了 MusicStreamView, Track C 改了 PetChatView）
# 两个函数在不同位置，保留双方修改即可

git merge phase5-recovery-trackA
# index_display.html 应该只有 Track A 改过，不会冲突

# 3. 验证
python manage.py check
python manage.py migrate
cd frontend && npx vite build --config vite.config.js

# 4. 清理测试数据
python manage.py shell -c "
from blog.models import Article
Article.objects.filter(title__startswith='nice title').delete()
print('Test articles deleted')
"

# 5. 启动测试
python manage.py runserver
```

## 最终验证清单

```
□ python manage.py check → 0 issues
□ 首页 Page 1 个人信息卡居中，社交图标可见
□ 向下滚动 → 磁性翻页到 Page 2
□ 卡片移动动画丝滑（0.8s cubic-bezier）
□ Page 2 搜索框出现在顶部
□ 音乐播放器横向布局，播放/暂停/上下首正常
□ 进度条点击跳转
□ 歌词横幅实时更新
□ 迷你地图显示中国+标记
□ 暗色/亮色切换正常（背景+地图瓦片跟随切换）
□ Admin 上传的背景图在首页显示
□ Admin 上传的默认封面在无图片文章显示
□ 相册页面卡片透明悬浮
□ 桌宠 Live2D 渲染正常
□ 桌宠对话面板可打开/关闭/发送消息
□ 桌宠小游戏（猜拳/接糖/百科问答）正常
□ 百科问答领域可切换并保存
□ Token 系统按等级计算
□ 所有 migrations 已 commit
```

---

# 第七部分：给站长的操作指南

## 你需要做的事

1. **打开 3 个独立的 Claude Code 会话**（或 Claude.ai 聊天窗口）
2. **每个会话给相同的上下文**：
   - 项目根目录的 `CLAUDE.md`
   - 本文件 `RECOVERY_PLAN.md`
   - 告诉 Claude: "严格按 RECOVERY_PLAN.md 执行你的 Track X，不要发挥，不要碰其他 Track 的文件"
3. **Track 分配**：
   - 会话 1: Track A（Phase 5 Recovery Track A）→ 只改 `index_display.html`
   - 会话 2: Track B（Phase 5 Recovery Track B）→ 改后端+音乐+背景+暗色
   - 会话 3: Track C（Phase 5 Recovery Track C）→ 改桌宠
4. **每完成一个 Track，运行 `python manage.py check` 验证**
5. **三轨都完成后**，告诉我来做 Wave 2 合并，或者你自己按第六章的步骤合并

## 重要提醒

- 不管 Claude 说什么，不要让它偏离 RECOVERY_PLAN.md
- 如果 Claude 说"我建议用另一种方式"，拒绝。严格按本文件执行。
- 如果 Claude 想碰其他 Track 的文件，阻止它。
- 每个 Track 应该产生 3-4 个 commit。没有 commit = 白做。
