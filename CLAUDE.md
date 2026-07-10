# CLAUDE.md — 二次元博客改造项目

## 项目概述

Fork 自 [liangliangyy/DjangoBlog](https://github.com/liangliangyy/DjangoBlog) 的 Django 博客，正在将其前端改造为日系二次元风格。

**当前阶段**: Phase 1 — 视觉改造（色彩 + 背景 + 特效 + 首页 + 导航）

**详细设计规格**: `docs/superpowers/specs/2026-07-10-visual-redesign-design.md`

**进度跟踪**: `PROGRESS.md`（**每个会话开始必读，结束必更新**）

**站长资源清单**: `RESOURCES.md` — 如果用户还没提供资源（背景图、头像等），提醒他们查看此文件。没有资源时用占位色块或默认值。

## 技术栈

| 层 | 技术 |
|----|------|
| 后端 | Django 5.2.14, Python 3.11, SQLite(dev)/MySQL(prod) |
| 前端框架 | Alpine.js 3 + HTMX |
| CSS | Tailwind CSS 3 + postcss |
| 构建 | Vite 5 → `blog/static/blog/dist/` |
| JS 入口 | `frontend/src/main.js` |
| CSS 入口 | `frontend/src/styles/main.css` |
| 生产压缩 | Django Compressor |
| 模板 | Django Templates, `templates/` 目录 |

## 关键目录

```
frontend/src/           ← 前端源码 (主要工作区)
  main.js               ← JS 入口, 特效生命周期管理
  styles/main.css       ← 全局样式 + CSS 变量
  styles/anime-theme.css ← 二次元色彩体系 (新建)
  effects/              ← 特效模块 (新建)
    sakura.js
    weather.js
    meteor.js
    breath-light.js
  components/           ← Alpine 组件 (评论/导航/灯箱等)
  features/darkMode.js  ← 暗色模式 (已有, 需扩展 theme-change 事件)

templates/              ← Django 模板
  share_layout/
    base.html           ← 根布局 (需加背景层+Canvas+呼吸灯)
    nav.html            ← 现有导航 (将被替换或修改)
  blog/
    article_index.html  ← 文章列表
    article_detail.html ← 文章详情
    index_display.html  ← 首页展示 (新建)
    about.html          ← 关于页 (新建)

blog/                   ← Django 博客应用 (后端不动)
  urls.py               ← 需新增首页/关于路由
  views.py              ← 需新增首页视图
```

## 编码约定

- **不改后端逻辑** — 本次改造纯前端，Django models/views/admin 一律不动（除非需新增路由或视图返回新模板）
- **特效用 ESM 模块** — 每个特效独立一个 JS 文件, export init/destroy 函数
- **CSS 变量集中管理** — 所有可调参数在 `frontend/src/styles/anime-theme.css` 的 `:root` 中
- **HTMX 兼容** — Canvas 元素必须放在 `<div id="main">` 外部, 避免 HTMX swap 清掉
- **暗色切换事件** — 使用自定义 `theme-change` 事件通知特效模块切换状态
- **渐进增强** — 先保证功能正确，再加动画/特效

## 并行工作架构

Phase 1 分两波执行。详见 `PROGRESS.md` 的完整任务清单。

```
Wave 0: 1个会话 → 色彩体系 + 共享桩代码 (master 分支)
         ↓
Wave 1: 3个会话并行 → Track A/B/C (各自独立分支)
         ↓
Wave 2: 1个会话 → 合并 + 收尾
```

### 并行时如何避免冲突

每个 Track 操作的文件互不重叠。唯一共享文件 `base.html` 由 Wave 0 预先插入注释标记分区：

```html
<!-- [TRACK_A] 背景层 + Canvas -->    ← 只有 Track A 编辑这里
<!-- [TRACK_A_END] -->
<!-- [TRACK_B] 导航栏 -->              ← 只有 Track B 编辑这里
<!-- [TRACK_B_END] -->
```

**绝对不要编辑别人的标记区域。**

### 并行分支命名

- `phase1-trackA` — 特效 + 背景
- `phase1-trackB` — 导航 + 文章配色
- `phase1-trackC` — 首页 + 关于页

## 会话协议

### 每个会话开始时

1. 读 `PROGRESS.md` — 确认当前 Wave 和分配给你的 Track
2. 读 `docs/superpowers/specs/2026-07-10-visual-redesign-design.md` — 了解设计规格
3. （如果是 Wave 1 并行会话）切换到对应分支: `git checkout phase1-trackX`
4. **确认你只编辑分配给自己的文件** — 不要越界

### 每个会话结束时必须

1. **更新 `PROGRESS.md`** — 在底部"会话记录"区域追加一条
2. **记录问题** — 任何未解决的 bug、阻塞项、技术债务
3. **写下下一步** — 如果任务未完成，下一个会话从哪继续
4. **Git commit** — 提交变更, 格式: `[Phase1-TrackX] 简短描述`

## 特别注意

- myWeb/ 目录是旧项目，只参考其特效 JS，不改它本身
- 现有 8 套配色方案 (purple/blue/green/orange/pink/red/indigo/teal) 暂时保留，但首页只用紫色调
- 相册、音乐播放器、地图打卡、桌宠等功能不在 Phase 1 范围内，不要实现
- 文章列表页和详情页只做配色调整，不要大改布局
