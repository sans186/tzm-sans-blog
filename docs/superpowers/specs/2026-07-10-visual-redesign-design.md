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

  /* 流星 (仅暗色, 与雨雪互斥) */
  --meteor-density: 2;
  --meteor-interval: 10;       /* 间隔(秒) */
  --meteor-speed: 4;           /* 划过时长(秒) */
  --meteor-trail-length: 280;  /* 拖尾长度(px) */
  --meteor-head-width: 16;     /* 头部宽度(px) */
  --meteor-head-height: 4;     /* 头部高度(px) */
  --meteor-angle-min: 15;      /* 角度下限(度, 从地平线) */
  --meteor-angle-max: 35;      /* 角度上限 */
  --meteor-glow-color: 180 210 255;  /* 辉光颜色 RGB */
  --meteor-session-duration: 600;    /* 单次持续(秒), 0=无限 */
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

#### 3.3.1 滚动入场动画

首页有**两个视觉状态**，通过滚动切换：

```
状态 1: 初始入站 (scrollY = 0)          状态 2: 向下滚动后
┌──────────────────────────┐        ┌──────────────────────────────┐
│                          │        │  搜索框 (pill)                │
│   背景壁纸 清晰 不虚化      │        ├─────────┬────────┬───────────┤
│   (backdrop-blur: 0)     │        │ 个人介绍 │ 音乐   │ 动画展示   │
│                          │   →    │ (头像+   │ (封面+ │ (封面+     │
│  ┌──────────────────┐    │        │  签名+   │  歌名+ │  番名+     │
│  │   个人介绍卡片     │    │        │  社交    │  进度) │  简介)     │
│  │   (居中, 单卡)    │    │        ├─────────┴────────┴───────────┤
│  │   随机彩蛋        │    │        │  歌词横幅 (通栏)               │
│  │   今日箴言        │    │        ├─────────┬────────┬───────────┤
│  │                  │    │        │ 地图打卡 │ 文章   │ 相册入口   │
│  │   ↓ 向下滚动      │    │        │ (地图+   │ (缩略图│ (封面+     │
│  │   探索更多...     │    │        │  标记)   │ +标题) │  照片数)   │
│  └──────────────────┘    │        └─────────┴────────┴───────────┘
│                          │        背景壁纸 虚化模糊 (blur 8px)
└──────────────────────────┘
```

**过渡规则**：
- 初始状态：全屏背景清晰，中央仅显示个人介绍卡，无其他卡片
- 向下滚动 > 100px：背景开始逐步模糊（`blur 0→8px`，线性映射 scrollY 0→300px）
- 其他卡片使用 IntersectionObserver + CSS transform，从下方渐显上浮进入网格位置
- 个人介绍卡从居中位置丝滑过渡到网格左上角（CSS transition）
- 全部卡片入场后布局稳定

**实现方式**：
- Alpine.js `x-data="{ scrollY: 0 }"` + `@scroll.window` 监听
- 背景模糊：`style="backdrop-filter: blur(calc(var(--bg-blur-amount) * min(1, scrollY / 300)))"`
- 卡片可见性：`x-show="scrollY > 100"` + `x-transition`

#### 3.3.2 卡片清单

共 7 张卡片 + 1 个搜索框 + 1 个歌词横幅：

| # | 卡片 | 上半部 | 下半部 | 网格位置 | 点击行为 |
|---|------|--------|--------|---------|---------|
| 1 | 个人介绍 | 头像 + 社交图标行 | 签名 + 文章数/粉丝数 + 随机彩蛋 + 今日箴言 | 左上, span 1 | — |
| 2 | 音乐播放器 | 专辑封面图 | 歌名 + 进度条 + 播放/暂停按钮 | 中上, span 1 | — |
| 3 | 动画展示 | 动画封面 | 番剧名 + 集数 + 简介 | 右上, span 1 | → `/gallery.html` |
| — | 歌词横幅 | 通栏无结构 | 当前歌词滚动 | 全宽, span 3 | — |
| 4 | 地图打卡 | 迷你 Leaflet 地图 | 去过的地方列表（小字滚动） | 左下, span 1 | → `/articles.html` |
| 5 | 文章推荐 | 文章缩略图 | 标题 + 日期 + 阅读量 | 中下, span 1 | → 文章详情 |
| 6 | 相册入口 | 相册封面 | 相册名 + 照片数量 | 右下, span 1 | → `/gallery.html` |

**卡片通用样式**：
- 上半部插图区占卡片高度 60%，图片 `object-fit: cover`
- 下半部信息区 40%，毛玻璃底色 + 文字内容
- 圆角 16px，毛玻璃边框，柔和阴影
- Hover：`scale(1.02)` + 阴影加深
- 非对称布局：第 1 行等高，第 2 行卡片高度略低

**搜索框**：
- 状态 2 时出现在卡片网格上方，居中，圆角 pill
- 状态 1 时不显示

#### 3.3.3 网格布局

```css
/* 状态 2 的稳定网格 */
.cards-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1.5rem;
  /* 歌词横幅占满整行 */
  /* 通过 col-span 控制非对称 */
}
```

- CSS Grid: `grid-template-columns: repeat(3, 1fr)` + `col-span` / `row-span`
- 地图卡片使用 Leaflet 轻量地图库（仅加载缩略图模式，不初始化完整地图）
- 音乐播放器数据在模板中硬编码或从配置读取（后端功能后续实现）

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

### 3.9 特效触发规则

特效不是始终运行的，由页面类型和模式共同决定：

| 规则 | 说明 |
|------|------|
| **阅读模式禁止所有特效** | 文章详情页（`article_detail.html`）不显示任何粒子效果（樱花/雨雪/流星），保证阅读专注 |
| **樱花** | 亮色/暗色模式下始终显示在所有非阅读页面。下雨/下雪时隐藏 |
| **雨雪** | 亮色/暗色均可触发，触发时机：(1) 首次进入网站 (2) 亮暗色切换时。概率 25%。站点内页面跳转不重新触发，状态 sessionStorage 持久化 10-30 分钟。开始淡入 5-10 秒（密度 0→正常），结束淡出 5-10 秒（稀疏至消失），樱花同步淡出/淡入。无任何 UI 提示 |
| **流星** | 仅暗色模式。触发规则同雨雪（概率触发，页面跳转保持状态）。流星本身不连续的，无需淡入淡出，触发后按固定间隔出现，持续到周期结束。**流星与雨雪互斥**：如果已有雨雪在运行，流星不触发；如果流星在运行，雨雪不触发。无 UI 提示 |
| **呼吸灯** | 亮色/暗色始终显示，不受页面类型影响 |
| **背景模糊** | 首页随滚动变化（scrollY 0→8px），其他页面固定 8px |

### 3.10 特效状态矩阵

| 特效 | 首页(亮) | 首页(暗) | 文章列表(亮) | 文章列表(暗) | 文章详情 | 关于/其他 |
|------|---------|---------|-------------|-------------|---------|----------|
| 樱花 | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ |
| 雨雪 | 概率 | 概率 | 概率 | 概率 | ❌ | 概率 |
| 流星 | ❌ | 概率 | ❌ | 概率 | ❌ | ❌(亮)/概率(暗) |
| 呼吸灯 | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| 背景模糊 | 随滚动 | 随滚动 | ✅ | ✅ | ✅ | ✅ |

---

## 四、UX 体验规范

### 4.1 加载状态

**脉冲圆点** — 页面内容加载时，中央显示 3 个淡紫色小圆点依次亮暗：

```
  ●  ○  ○      ○  ●  ○      ○  ○  ●
 紫色 灰 灰     灰 紫色 灰     灰 灰 紫色
```

- 圆点直径 8px，间距 6px
- 颜色 `rgb(var(--primary))`
- CSS animation，周期 1.2s，`ease-in-out`
- 加载完成后 fadeOut 300ms

### 4.2 卡片入场动画

**交错入场 (Staggered Reveal)**：
- 每张卡片延迟 120ms 依次出现
- 动画：`opacity 0→1` + `translateY(30px→0)` + `scale(0.95→1)`
- 使用 spring 缓动（overshoot 后回稳）：`cubic-bezier(0.34, 1.56, 0.64, 1)`
- 入场顺序：第 1 排左→中→右 → 歌词横幅 → 第 2 排左→中→右

### 4.3 卡片悬浮态

- Hover 时：`translateY(-3px)` + 阴影加深 + 边框淡紫光晕 `box-shadow: 0 0 15px rgba(168,130,220,0.3)`
- 点击时：jelly 回弹 200ms（scale 1→0.97→1.02→1）
- 不做 idle float 浮动动画（保持克制）

### 4.4 页面切换过渡 (HTMX)

HTMX 页面内导航时，内容区淡入淡出：

```
旧内容: opacity 1→0 + translateY(0→-5px)  (150ms)
新内容: opacity 0→1 + translateY(5px→0)  (150ms)
```

两者直接叠加，无空白帧，总过渡 300ms。

### 4.5 微交互

| 交互 | 反馈 |
|------|------|
| 按钮点击 | `scale(0.97)` 压下感，80ms 回弹 |
| 链接 hover | 文字下方淡紫底线从左滑入 |
| 搜索框 focus | 边框 glow 淡紫光环，宽度 0→2px |
| 暗色切换 | 500ms CSS transition 渐变，不瞬间跳变 |
| 回到顶部 | 按钮 fadeIn + scale 出现，点击 smooth scroll |

### 4.6 空状态 & 错误状态

| 场景 | 展示 |
|------|------|
| 文章列表为空 | 居中插画 + "还没有文章，主人正在努力写..." |
| 搜索无结果 | "没有找到相关内容 >_<" + 建议搜索词 |
| 404 | 漂浮角色 + "迷路了...这里什么都没有..." |
| 评论为空 | "还没有评论，来说点什么吧~" |

所有状态页用毛玻璃卡片居中，配色统一。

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

// 页面类型判断
const isReadingPage = document.location.pathname.match(/\/article\//);

// 呼吸灯始终运行
initBreathLight();

if (!isReadingPage) {
  // 非阅读页面：樱花始终启动
  initSakura();
  
  // 天气：概率触发，sessionStorage 持久化
  initWeather();
}

// 亮/暗切换时触发天气和流星重评估
document.addEventListener('theme-change', (e) => {
  if (!isReadingPage) {
    if (e.detail.theme === 'dark') {
      // 暗色：概率触发流星
      initMeteor();
      // 重新评估天气
      initWeather();
    } else {
      destroyMeteor();
      initWeather(); // 亮色也重新评估天气
    }
  }
});

// HTMX 页面切换：不重新触发天气（sessionStorage 保护）
document.body.addEventListener('htmx:afterSwap', () => {
  // 仅更新 isReadingPage 判断
  // 天气状态不受影响
});
```

---

## 八、Phase 5 桌宠功能预设计

> 本节为非 Phase 1 内容，已确认的功能在此记录，防止遗忘。Phase 5 时再详细设计。

### 8.1 黑化/隐藏人格

- **触发**：用户 3 分钟内连续点击桌宠 7 次，或输入特定关键词（如"我要投诉你"）
- **效果**：桌宠从温顺模式切换为"傲娇/吐槽"模式，System Prompt 切换
- **示例**：原本"今天天气真好！" → 黑化后"你戳我这么多下，键盘没坏我都要坏了！哼！"
- **持续**：1 分钟后自动恢复（或用户说"原谅你了"提前恢复）

### 8.2 今日运势抽签

- **触发**：用户说"抽个签" / "今日运势"
- **效果**：AI 生成日系运势结果（大吉/中吉/小吉/末吉/凶/大凶）
- **动作联动**：大吉 → 宠物开心跳起；大凶 → 宠物缩成一团
- **示例**："大吉：今晚打游戏必赢！" / "小凶：出门左转可能会踩到水坑"

### 8.3 心情状态联动

桌宠心情与博客数据自动联动：

| 事件 | 宠物反应 |
|------|---------|
| 站长发新文章 | 开心："主人更新啦！快去看！" |
| 有新评论 | 紧张："有人在评论区说话了，快去回复！" |
| 文章收到赞 | 骄傲："我主人的文章有人喜欢！" |
| 一周未更新 | 低落："主人好久没写字了..." |

实现：定时轮询后端状态 API（每 5 分钟），触发对应动画和对话。

### 8.4 深夜模式

- **时段**：凌晨 0:00-6:00
- **行为**：宠物缩成一团睡觉，偶尔翻身（CSS 动画）
- **交互**：点击它会迷迷糊糊回复："都这么晚了...还不睡吗..."
- **恢复**：6:00 后自动切回正常模式

### 8.5 随机小纸条

- **效果**：屏幕上轻轻飘落一张小纸条，停留几秒后消失
- **CSS animation**：从右上角飘落 + 轻微摇摆
- **内容示例**：
  - "今天是你第 30 次来这个博客了"
  - "外面好像下雨了，记得带伞"（天气 API）
  - "偷偷告诉你，站长最爱的颜色是紫色"
- **触发**：随机（平均每 15-30 分钟一次），不打扰阅读
- **不显示于**：文章详情页（阅读模式）
});
```
