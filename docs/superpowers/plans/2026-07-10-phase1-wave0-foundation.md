# Phase 1 Wave 0: 基础设施 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 建立淡紫二次元色彩体系，在所有共享文件中预埋标记桩代码，为后续 3 轨并行开发提供无冲突基础。

**Architecture:** 新建 `anime-theme.css` 集中管理所有视觉 CSS 变量，重写 `main.css` 语义色值指向新变量，在 `base.html`/`main.js`/`darkMode.js`/`urls.py`/`views.py` 中插入注释标记桩。

**Tech Stack:** CSS custom properties, Tailwind CSS 3, Vite 5, Django 5.2 Templates

## Global Constraints

- 不改后端逻辑 (models/admin 等)
- CSS 变量集中管理在 `anime-theme.css` 的 `:root` 中
- 所有标记桩用 `[TRACK_X]` / `[TRACK_X_END]` 注释分隔
- 不破坏现有功能，`runserver` 必须正常启动

---

### Task 1: 创建色彩体系 CSS 文件

**Files:**
- Create: `frontend/src/styles/anime-theme.css`

**Interfaces:**
- Produces: CSS variables consumed by tailwind.config.js and all templates
  - `--bg-light`, `--fg-light`, `--primary-light`, `--accent-light`
  - `--bg-dark`, `--fg-dark`, `--primary-dark`, `--accent-dark`
  - `--card-bg-light`, `--card-blur-light`, `--card-bg-dark`, `--card-blur-dark`
  - `--card-radius`
  - `--bg-blur-amount`, `--bg-rotate-interval`
  - `--sakura-density`, `--sakura-size-min`, `--sakura-size-max`, `--sakura-speed`
  - `--weather-probability`, `--weather-duration-min`, `--weather-duration-max`
  - `--breath-color-top`, `--breath-color-bottom`, `--breath-duration`, `--breath-opacity`, `--breath-height`
  - `--meteor-density`, `--meteor-interval`

- [ ] **Step 1: 创建 `frontend/src/styles/anime-theme.css`**

```css
/* ==================== 二次元风格色彩体系 ====================
 * 所有可调参数集中于此文件，修改后全局生效
 * 亮色模式：淡紫底色 + 柔和紫色主调 + 暖粉点缀
 * 暗色模式：暗紫灰底 + 薰衣草主调 + 暖粉点缀
 */

/* ── 亮色模式 ── */
:root {
  --bg-light: 245 242 255;
  --fg-light: 40 30 55;
  --primary-light: 168 130 220;
  --accent-light: 240 171 252;

  /* 毛玻璃卡片 - 亮色 */
  --card-bg-light: rgba(255, 255, 255, 0.25);
  --card-blur-light: 16px;
  --card-radius: 16px;

  /* ── 暗色模式 ── */
  --bg-dark: 45 31 58;
  --fg-dark: 230 220 240;
  --primary-dark: 180 160 220;
  --accent-dark: 240 171 252;

  /* 毛玻璃卡片 - 暗色 (更实心) */
  --card-bg-dark: rgba(25, 18, 35, 0.7);
  --card-blur-dark: 12px;

  /* ── 背景 ── */
  --bg-blur-amount: 8px;
  --bg-rotate-interval: 30;

  /* ── 樱花 ── */
  --sakura-density: 2.0;
  --sakura-size-min: 8;
  --sakura-size-max: 25;
  --sakura-speed: 1.0;

  /* ── 雨雪 ── */
  --weather-probability: 0.25;
  --weather-duration-min: 10;
  --weather-duration-max: 30;

  /* ── 呼吸灯 ── */
  --breath-color-top: 168 130 220;
  --breath-color-bottom: 240 171 252;
  --breath-duration: 4;
  --breath-opacity: 0.15;
  --breath-height: 2px;

  /* ── 流星 (仅暗色) ── */
  --meteor-density: 2;
  --meteor-interval: 10;

  /* ── 暗色模式 CSS 变量别名 (给 tailwind 用) ── */
  --background: var(--bg-light);
  --foreground: var(--fg-light);
  --primary: var(--primary-light);
  --accent: var(--accent-light);
  --card: var(--card-bg-light);
  --card-foreground: var(--fg-light);
  --border: 255 255 255;
  --muted: 240 235 250;
  --muted-foreground: 130 120 150;
  --secondary: 245 240 255;
  --secondary-foreground: 40 30 55;
}

/* ── 暗色模式覆盖 ── */
.dark,
[data-theme="dark"] {
  --background: var(--bg-dark);
  --foreground: var(--fg-dark);
  --primary: var(--primary-dark);
  --accent: var(--accent-dark);
  --card: var(--card-bg-dark);
  --card-foreground: var(--fg-dark);
  --border: 120 100 150;
  --muted: 55 40 68;
  --muted-foreground: 160 150 175;
  --secondary: 55 40 68;
  --secondary-foreground: 230 220 240;
}
```

- [ ] **Step 2: Verify file created**

Run: `ls -la frontend/src/styles/anime-theme.css`
Expected: File exists, ~2KB

- [ ] **Step 3: Commit**

```bash
git add frontend/src/styles/anime-theme.css
git commit -m "feat: add anime-theme.css color system"
```

---

### Task 2: 重写 main.css 语义色值

**Files:**
- Modify: `frontend/src/styles/main.css:172-245`

**Interfaces:**
- Consumes: CSS variables from `anime-theme.css`
- Produces: Updated semantic color tokens used by all Tailwind components

- [ ] **Step 1: 在 main.css 顶部 import anime-theme.css**

在 `frontend/src/styles/main.css` 第 1 行之前插入:

```css
@import './anime-theme.css';
```

- [ ] **Step 2: 替换语义色值区块 (main.css 行 172-245)**

找到 `/* ==================== 语义化 CSS 变量系统 ==================== */` 区块（从约第 172 行到第 245 行），将其替换为空（因为 anime-theme.css 已覆盖 `:root` 和 `[data-theme="dark"]` 中的 `--background` 等变量）。

具体操作：删除 main.css 第 172 行到第 245 行之间的所有内容（即两个 `/* ====================` 注释之间的整个语义变量定义区块），替换为一行注释：

```css
/* 语义化 CSS 变量已迁移至 anime-theme.css */
```

保留原有的 8 套配色方案 CSS 变量（`:root[data-color-scheme="purple"]` 等），它们仍然需要提供 `--color-primary-50` 到 `--color-primary-900` 的色阶值。

- [ ] **Step 3: 验证**

Run: `grep -c "anime-theme" frontend/src/styles/main.css`
Expected: `1` (import 行存在)

Run: `grep "语义化 CSS 变量" frontend/src/styles/main.css`
Expected: 显示替换后的注释行

- [ ] **Step 4: Commit**

```bash
git add frontend/src/styles/main.css
git commit -m "feat: import anime-theme.css, remove duplicate semantic vars"
```

---

### Task 3: 更新 tailwind.config.js 色值映射

**Files:**
- Modify: `frontend/tailwind.config.js:19-59`

**Interfaces:**
- Consumes: CSS variables from anime-theme.css
- Produces: Tailwind utility classes (bg-primary, text-accent, border-border, etc.)

- [ ] **Step 1: 扩展 tailwind.config.js colors 区块**

在 `frontend/tailwind.config.js` 的 `colors` 对象中添加新颜色令牌。在现有 `primary` 颜色定义之后、`border` 之前插入:

```js
// 二次元主题专用色
'anime-primary': 'rgb(var(--primary) / <alpha-value>)',
'anime-accent': 'rgb(var(--accent) / <alpha-value>)',
'anime-bg': 'rgb(var(--background) / <alpha-value>)',
'anime-fg': 'rgb(var(--foreground) / <alpha-value>)',
```

完整上下文 - 在 `colors: {` 块内，`primary: { ... },` 之后添加:

```js
colors: {
  // 主题色系统 (保留)
  primary: {
    50: 'rgb(var(--color-primary-50) / <alpha-value>)',
    // ... existing primary shades ...
  },
  // ★ 新增: 二次元主题专用色
  'anime-primary': 'rgb(var(--primary) / <alpha-value>)',
  'anime-accent': 'rgb(var(--accent) / <alpha-value>)',
  'anime-bg': 'rgb(var(--background) / <alpha-value>)',
  'anime-fg': 'rgb(var(--foreground) / <alpha-value>)',
  // 语义化颜色 (保留)
  border: 'rgb(var(--border) / <alpha-value>)',
  // ... rest unchanged
},
```

- [ ] **Step 2: 验证 Tailwind 配置语法正确**

Run: `cd frontend && npx tailwindcss --help > /dev/null 2>&1 && echo "OK"`
Expected: `OK` (配置语法无错误)

- [ ] **Step 3: Commit**

```bash
git add frontend/tailwind.config.js
git commit -m "feat: add anime color tokens to tailwind config"
```

---

### Task 4: 预埋 base.html 标记区域

**Files:**
- Modify: `templates/share_layout/base.html:176-190`

**Interfaces:**
- Produces: `[TRACK_A]` / `[TRACK_A_END]` and `[TRACK_B]` / `[TRACK_B_END]` comment markers for parallel sessions

- [ ] **Step 1: 在 base.html 中插入标记注释**

在 `templates/share_layout/base.html` 的 `<body>` 标签后、`<div id="page">` 之前插入 TRACK_A 背景层区域；在现有 nav include 前后插入 TRACK_B 区域。

将第 175-178 行:
```django
<body data-color-scheme="{{ COLOR_SCHEME|default:'purple' }}"
      data-authenticated="{% if user.is_authenticated %}true{% else %}false{% endif %}"
      x-data="{ searchOpen: false }">
<div id="page" class="hfeed site flex min-h-screen flex-col">
    {% load i18n %}
    {% include 'share_layout/nav.html' %}
```

改为:
```django
<body data-color-scheme="{{ COLOR_SCHEME|default:'purple' }}"
      data-authenticated="{% if user.is_authenticated %}true{% else %}false{% endif %}"
      x-data="{ searchOpen: false }">

<!-- [TRACK_A] 背景层 + Canvas 特效层 (特效+背景 Track 编辑此区域) -->
<!-- [TRACK_A_END] -->

<div id="page" class="hfeed site flex min-h-screen flex-col">
    {% load i18n %}

    <!-- [TRACK_B] 导航栏 include (导航 Track 编辑此区域) -->
    {% include 'share_layout/nav.html' %}
    <!-- [TRACK_B_END] -->
```

- [ ] **Step 2: 验证模板语法**

Run: `cd .. && python manage.py check`
Expected: `System check identified no issues (0 silenced).`

- [ ] **Step 3: Commit**

```bash
git add templates/share_layout/base.html
git commit -m "feat: add TRACK_A/B marker comments in base.html"
```

---

### Task 5: 预埋 main.js 特效桩代码

**Files:**
- Modify: `frontend/src/main.js:1-7`

**Interfaces:**
- Produces: Comment stubs for `[TRACK_A]` parallel session to fill in

- [ ] **Step 1: 在 main.js 顶部插入 import 桩，底部插入生命周期桩**

在 `frontend/src/main.js` 第 1 行之前插入:

```js
// === [TRACK_A] 特效模块导入 (特效+背景 Track 编辑此区域) ===
// import { initSakura, destroySakura } from './effects/sakura.js';
// import { initWeather, destroyWeather } from './effects/weather.js';
// import { initMeteor, destroyMeteor } from './effects/meteor.js';
// import { initBreathLight, destroyBreathLight } from './effects/breath-light.js';
// import { initBackground } from './effects/background.js';
// === [TRACK_A_END] ===
```

在 `// 启动Alpine` 行之前、`// 全局工具函数` 行之后插入:

```js
// === [TRACK_A] 特效初始化 (特效+背景 Track 编辑此区域) ===
// initSakura();
// initBreathLight();
// initWeather();
// initBackground();
//
// // 暗色模式变化时切换流星
// document.addEventListener('theme-change', (e) => {
//   if (e.detail.theme === 'dark') {
//     initMeteor();
//   } else {
//     destroyMeteor();
//   }
// });
// === [TRACK_A_END] ===
```

- [ ] **Step 2: 验证 JS 语法**

Run: `cd frontend && node -e "import('./src/main.js').then(() => console.log('OK'))"`
Expected: `OK` (或至少无语法错误)

- [ ] **Step 3: Commit**

```bash
git add frontend/src/main.js
git commit -m "feat: add TRACK_A effect stubs in main.js"
```

---

### Task 6: 预埋 darkMode.js 事件桩

**Files:**
- Modify: `frontend/src/features/darkMode.js:57-69`

**Interfaces:**
- Produces: `theme-change` CustomEvent dispatch stub for Track A to fill in

- [ ] **Step 1: 在 setTheme() 函数中插入事件桩**

在 `frontend/src/features/darkMode.js` 的 `setTheme()` 函数中，第 61 行 `localStorage.setItem` 之后、第 63 行 `const event = new CustomEvent('themeChanged'` 之前，插入:

```js
// === [TRACK_A] theme-change 事件发射 (特效+背景 Track 编辑此区域) ===
// document.dispatchEvent(new CustomEvent('theme-change', {
//   detail: { theme: validTheme }
// }));
// === [TRACK_A_END] ===
```

让现有 `themeChanged` 事件保持不变（已有消费者可能依赖它），新增的 `theme-change` 事件由 Track A 激活后专门用于特效模块。

- [ ] **Step 2: 验证**

Run: `grep -A 3 "TRACK_A.*theme-change" frontend/src/features/darkMode.js`
Expected: 显示桩注释区域

- [ ] **Step 3: Commit**

```bash
git add frontend/src/features/darkMode.js
git commit -m "feat: add TRACK_A theme-change event stub in darkMode.js"
```

---

### Task 7: 预埋 URL 和 View 桩代码

**Files:**
- Modify: `blog/urls.py:7-11`
- Modify: `blog/views.py:400-408` (or end of file)

**Interfaces:**
- Produces: Placeholder URL routes and view functions for Track C to replace

- [ ] **Step 1: 在 urls.py 中添加占位路由**

在 `blog/urls.py` 的 `urlpatterns` 列表末尾（`]` 之前）添加两个占位路由:

```python
# === [TRACK_C] 首页 + 关于页路由 (首页+关于 Track 编辑此区域) ===
path(
    r'',
    views.index_display_placeholder,
    name='index_display'),
path(
    'about.html',
    views.about_placeholder,
    name='about'),
# === [TRACK_C_END] ===
```

注意: 原有的 `path(r'', views.IndexView.as_view(), name='index')` 需要临时改名以避免冲突。将第 9 行改为:

```python
path(
    r'articles.html',
    views.IndexView.as_view(),
    name='index'),
```

这样原首页文章列表改为 `/articles.html`，`/` 留给新的展示首页。

- [ ] **Step 2: 在 views.py 末尾添加占位视图函数**

在 `blog/views.py` 文件末尾追加:

```python
# === [TRACK_C] 首页 + 关于页视图 (首页+关于 Track 编辑此区域) ===

def index_display_placeholder(request):
    """占位视图 - Phase 1 Track C 将替换为 IndexDisplayView"""
    from django.http import HttpResponse
    return HttpResponse('[Phase1] 首页展示页面 - 待 Track C 实现')

def about_placeholder(request):
    """占位视图 - Phase 1 Track C 将替换为 AboutView"""
    from django.http import HttpResponse
    return HttpResponse('[Phase1] 关于页面 - 待 Track C 实现')

# === [TRACK_C_END] ===
```

- [ ] **Step 3: 验证 Django 无报错**

Run: `python manage.py check`
Expected: `System check identified no issues (0 silenced).`

Run: `python manage.py runserver 0.0.0.0:8000` 然后在另一个终端:
Run: `curl -s http://localhost:8000/ && echo "---" && curl -s http://localhost:8000/about.html && echo "---" && curl -s http://localhost:8000/articles.html | head -c 100`

Expected: `/` 和 `/about.html` 返回占位文字，`/articles.html` 返回正常文章列表 HTML

- [ ] **Step 4: Commit**

```bash
git add blog/urls.py blog/views.py
git commit -m "feat: add TRACK_C URL and view stubs, move article list to /articles.html"
```

---

### Task 8: 创建特效和背景目录结构

**Files:**
- Create: `frontend/src/effects/.gitkeep`
- Create: `static/backgrounds/light/.gitkeep`
- Create: `static/backgrounds/dark/.gitkeep`

- [ ] **Step 1: 创建目录和占位文件**

```bash
mkdir -p frontend/src/effects
touch frontend/src/effects/.gitkeep

mkdir -p static/backgrounds/light
echo "亮色模式背景图片和视频放在此目录" > static/backgrounds/light/README.txt

mkdir -p static/backgrounds/dark
echo "暗色模式背景图片和视频放在此目录" > static/backgrounds/dark/README.txt
```

- [ ] **Step 2: Commit**

```bash
git add frontend/src/effects/ static/backgrounds/
git commit -m "feat: create effects and backgrounds directory structure"
```

---

### Task 9: 最终验证

- [ ] **Step 1: 全量检查**

```bash
# Django check
python manage.py check

# 启动服务器
python manage.py runserver 0.0.0.0:8000 &
sleep 2

# 验证所有关键路由
curl -s -o /dev/null -w "%{http_code}" http://localhost:8000/           # 期望 200
curl -s -o /dev/null -w "%{http_code}" http://localhost:8000/about.html  # 期望 200
curl -s -o /dev/null -w "%{http_code}" http://localhost:8000/articles.html # 期望 200
curl -s -o /dev/null -w "%{http_code}" http://localhost:8000/archives.html # 期望 200

# 停止服务器
kill %1
```

所有路由返回 200。

- [ ] **Step 2: 验证标记桩完整性**

```bash
echo "=== base.html markers ===" && grep -c "TRACK_A" templates/share_layout/base.html && grep -c "TRACK_B" templates/share_layout/base.html
echo "=== main.js markers ===" && grep -c "TRACK_A" frontend/src/main.js
echo "=== darkMode.js markers ===" && grep -c "TRACK_A" frontend/src/features/darkMode.js
echo "=== urls.py markers ===" && grep -c "TRACK_C" blog/urls.py
echo "=== views.py markers ===" && grep -c "TRACK_C" blog/views.py
echo "=== anime-theme.css ===" && wc -l frontend/src/styles/anime-theme.css
```

Expected: 每个文件至少 1 个标记、anime-theme.css 非空。

- [ ] **Step 3: 更新 PROGRESS.md 会话记录**

在 PROGRESS.md 底部"会话记录"区域追加:

```markdown
### 2026-07-10 — Phase 1 Wave 0
**完成**: 色彩体系(anime-theme.css) + 共享桩代码(base.html/main.js/darkMode.js/urls/views) + 目录结构
**问题**: 无
**下一步**: Wave 1 三轨并行 — Track A(特效+背景) / Track B(导航+文章) / Track C(首页+关于)
```

- [ ] **Step 4: 最终提交**

```bash
git add PROGRESS.md
git commit -m "[Phase1-Wave0] 基础设施完成 — 色彩体系 + 共享桩代码"
```
