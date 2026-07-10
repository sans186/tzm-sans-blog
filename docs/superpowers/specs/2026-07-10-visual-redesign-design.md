# 二次元风格视觉改造 · 设计规格

## 概述

将现有 Django 博客前端从通用 Tailwind 风格改造为日系二次元风格：淡紫主色调、毛玻璃卡片、动态粒子特效、展示型首页。

**技术路径**：保留 Tailwind CSS 3 + Alpine.js + HTMX + Vite 5 技术栈，在现有框架上重写样式和页面模板。

---

## 一、色彩体系

### 亮色模式

```
--bg-light: 245 242 255      底色 (淡紫白)
--fg-light: 40 30 55          正文 (深紫灰)
--primary-light: 168 130 220  主强调 (柔和淡紫)
--accent-light: 240 171 252   点缀 (暖粉)
```

### 暗色模式

```
--bg-dark: 45 31 58           底色 (暗紫灰, 有暖意不沉重)
--fg-dark: 230 220 240        正文 (淡灰紫)
--primary-dark: 180 160 220   主强调 (薰衣草)
--accent-dark: 240 171 252    点缀 (暖粉, 比亮色更跳)
```

### 毛玻璃规范

| 模式 | 卡片背景 | 模糊 | 边框 | 圆角 |
|------|---------|------|------|------|
| 亮色 | `rgba(255,255,255,0.25)` | `16px` | `rgba(255,255,255,0.5)` | `16px` |
| 暗色 | `rgba(25,18,35,0.7)` | `12px` | `rgba(120,100,150,0.3)` | `16px` |

---

## 二、可调参数 (CSS 变量)

所有视觉参数集中在一处，方便后期微调：

```css
:root {
  /* 亮色模式 */
  --bg-light: 245 242 255;
  --fg-light: 40 30 55;
  --primary-light: 168 130 220;
  --accent-light: 240 171 252;
  --card-bg-light: rgba(255,255,255,0.25);
  --card-blur-light: 16px;
  --card-radius: 16px;

  /* 暗色模式 */
  --bg-dark: 45 31 58;
  --fg-dark: 230 220 240;
  --primary-dark: 180 160 220;
  --accent-dark: 240 171 252;
  --card-bg-dark: rgba(25,18,35,0.7);
  --card-blur-dark: 12px;

  /* 背景 */
  --bg-blur-amount: 8px;
  --bg-rotate-interval: 30;  /* 秒, 0=不轮换 */

  /* 樱花 */
  --sakura-density: 2.0;
  --sakura-size-min: 8;
  --sakura-size-max: 25;
  --sakura-speed: 1.0;

  /* 雨雪 */
  --weather-probability: 0.25;
  --weather-duration-min: 10;  /* 分钟 */
  --weather-duration-max: 30;

  /* 呼吸灯 */
  --breath-color-top: 168 130 220;
  --breath-color-bottom: 240 171 252;
  --breath-duration: 4;     /* 秒 */
  --breath-opacity: 0.15;
  --breath-height: 2px;

  /* 流星 (仅暗色) */
  --meteor-density: 2;
  --meteor-interval: 10;   /* 秒 */
}
```

---

## 三、组件规格

### 3.1 全局背景

- 单张全屏大图或 MP4 视频，CSS `object-fit: cover` + `position: fixed`
- `backdrop-filter: blur(var(--bg-blur-amount))`
- 定时轮换 (JS setTimeout 控制，间隔可配)
- 图片由站长上传到 `static/backgrounds/` 目录
- 亮色和暗色各自独立的背景文件列表
- 暗色模式切入/切出时背景过渡 `transition: opacity 0.8s`

### 3.2 导航栏

- 透明毛玻璃长条，`position: sticky; top: 0; z-index: 50`
- 背景: `rgba(var(--bg-light)/0.7)` + `backdrop-blur-xl` (亮色)
- 菜单项: 首页 | 文章 | 归档 | 相册 | 音乐 | 关于
- 右侧: 搜索图标 + 暗色切换按钮
- 移动端: 汉堡菜单 → 滑入面板
- 保留现有 Alpine.js 导航组件逻辑

### 3.3 首页布局

```
┌──────────────────────────────────────────────┐
│  搜索框 (居中, 圆角 pill)                      │
├────────────┬──────────┬──────────────────────┤
│ 个人介绍卡  │ 音乐播放器│                      │
│ (头像+签名  │ (封面+歌名│                      │
│  +社交图标) │ +进度条)  │   文章推荐卡片        │
│ span 1     │ span 1   │   span 1             │
├────────────┴──────────┴──────────────────────┤
│  歌词横幅 (通栏毛玻璃卡片)                     │
├──────────────────────┬───────────────────────┤
│  地图打卡卡片         │  文章推荐卡片          │
│  (小卡片式, 缩略图    │                       │
│   +日期标签)         │                       │
└──────────────────────┴───────────────────────┘
```

- CSS Grid: `grid-template-columns: repeat(3, 1fr)` + `col-span` / `row-span` 实现非对称
- 地图卡片点击跳转至文章列表 (`/articles.html` 或指定分类)
- 音乐播放器数据在模板中硬编码或从配置读取 (后端功能后续实现)

### 3.4 文章列表页

- 保留现有文章卡片结构
- 卡片改为毛玻璃样式 (同上规范)
- 字体、配色统一到淡紫系
- 标题用 `--primary`，正文用 `--foreground`
- 不做过度装饰，保证可读性

### 3.5 文章详情页

- 内容区白/浅紫底毛玻璃大卡片
- 保留 TOC 折叠目录
- 保留评论区 (现有 Alpine 评论系统)
- 代码块保留深色主题
- 字号、行距不做改动

### 3.6 关于页

- 替换现有 myWeb 关于页
- 内容: 头像 + 个人介绍 + 社交图标链接
- 下方: 友情链接列表 (毛玻璃卡片网格)

### 3.7 呼吸灯

- 顶部: 固定 `position: fixed; top: 0`，`height: var(--breath-height)`
- 底部: 固定 `position: fixed; bottom: 0`，`height: var(--breath-height)`
- CSS animation: `@keyframes breath` opacity 0 → var(--breath-opacity) → 0
- 极度低调，用户不仔细注意不到
- 顶部和底部可以使用不同颜色 (当前: 上紫下粉)
- 暗色/亮色下颜色自动跟随主题

### 3.8 樱花粒子

- 从 myWeb `main.js` 迁移樱花系统到 `frontend/src/effects/sakura.js`
- ESM 模块导出 `initSakura()` / `destroySakura()` 函数
- 初始化和销毁由 `main.js` 统一调度
- Canvas 元素放在 `#page` 外部 (不受 HTMX swap 影响)
- 所有参数可配 (见第二节)

### 3.9 雨雪天气

- 从 myWeb `main.js` 迁移到 `frontend/src/effects/weather.js`
- Canvas 层，`pointer-events: none`
- 概率触发 + sessionStorage 持久化
- 亮色和暗色均可触发 (25% 概率)

### 3.10 流星 (仅暗色)

- 从 myWeb `main.js` 迁移到 `frontend/src/effects/meteor.js`
- 暗色模式激活时启动，切换到亮色时销毁
- Web Animations API，每 10 秒一颗
- 从左上区域斜向射出，蓝白辉光

---

## 四、特效状态矩阵

| 特效 | 亮色模式 | 暗色模式 |
|------|---------|---------|
| 樱花 | ✅ 持续 | ✅ 持续 |
| 雨雪 | ✅ 概率触发 | ✅ 概率触发 |
| 流星 | ❌ 不出 | ✅ 持续 |
| 呼吸灯 | ✅ 顶部+底部 | ✅ 顶部+底部 |
| 背景模糊 | ✅ | ✅ |

---

## 五、导航路由规划

| 菜单 | 路径 | 说明 |
|------|------|------|
| 首页 | `/` | 展示型首页 (新模板) |
| 文章 | `/articles.html` | 文章列表 (入口从首页卡片跳转) |
| 归档 | `/archives.html` | 现有归档页, 只改配色 |
| 相册 | `/gallery.html` | 占位, 后续实现 |
| 音乐 | `/music.html` | 占位, 后续实现 |
| 关于 | `/about.html` | 个人介绍 + 友链 |

---

## 六、文件变更范围

### 新建

```
frontend/src/styles/anime-theme.css     ← 色彩体系 + CSS 变量
frontend/src/effects/sakura.js          ← 樱花粒子
frontend/src/effects/weather.js         ← 雨雪系统
frontend/src/effects/meteor.js          ← 流星系统
frontend/src/effects/breath-light.js    ← 呼吸灯
templates/blog/index_display.html       ← 首页展示模板
templates/blog/about.html               ← 关于页模板
templates/share_layout/nav_anime.html   ← 新版导航栏
static/backgrounds/                     ← 背景图/视频目录
static/backgrounds/light/               ← 亮色背景
static/backgrounds/dark/                ← 暗色背景
```

### 修改

```
frontend/src/main.js                    ← 引入特效模块
frontend/src/styles/main.css           ← 扩展 Tailwind 主题
frontend/tailwind.config.js            ← 自定义色值
templates/share_layout/base.html       ← 背景层 + Canvas 层 + 呼吸灯
templates/blog/article_index.html      ← 配色调整
templates/blog/article_detail.html     ← 配色调整
templates/share_layout/nav.html        ← (可能替换或修改)
blog/urls.py                           ← 新增首页/关于路由
```

### 不动

```
全部 Django 后端代码 (models, views, admin 等)
comments 模板和 JS 组件
search 模板
pagination 模板
HTMX 配置
Alpine 评论系统
```

---

## 七、特效生命周期管理

```js
// main.js 伪代码
import { initSakura, destroySakura } from './effects/sakura.js';
import { initWeather, destroyWeather } from './effects/weather.js';
import { initMeteor, destroyMeteor } from './effects/meteor.js';
import { initBreathLight } from './effects/breath-light.js';

// 始终运行
initSakura();
initBreathLight();
initWeather();  // 内部自行判断是否触发

// 暗色模式变化时
window.addEventListener('theme-change', (e) => {
  if (e.detail.theme === 'dark') {
    initMeteor();
  } else {
    destroyMeteor();
  }
});
```
