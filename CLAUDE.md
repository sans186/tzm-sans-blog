# CLAUDE.md — 二次元博客改造项目

## 项目概述

Fork 自 [liangliangyy/DjangoBlog](https://github.com/liangliangyy/DjangoBlog) 的 Django 博客，正在将其前端改造为日系二次元风格。

**进度跟踪**: `PROGRESS.md`（**每个会话开始必读，结束必更新**）
**站长资源清单**: `RESOURCES.md` — 如果用户还没提供某 Phase 需要的资源，提醒查看此文件。没有资源时用占位色块或默认值。
**设计规格**: 每个 Phase 有独立 spec 文件，存放在 `docs/superpowers/specs/`，如 `2026-07-10-phase3-music-module-design.md`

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
frontend/src/
  main.js                       ← JS 入口, 特效/组件生命周期管理
  styles/
    main.css                    ← 全局样式 + CSS 变量消费
    anime-theme.css             ← 二次元色彩体系 (CSS 变量全集)
  effects/                      ← 视觉特效模块 (ESM, export init/destroy)
    sakura.js                   ← 樱花飘落
    weather.js                  ← 雨雪系统
    meteor.js                   ← 流星 (仅暗色模式)
    breath-light.js             ← 呼吸灯
    background.js               ← 背景轮换
  components/                   ← Alpine.js 组件
    galleryMasonry.js           ← 拍立得错落布局
    photoLightbox.js            ← 照片灯箱
    navigation.js               ← 导航交互
    commentSystem.js            ← 评论系统
    codeCopy.js                 ← 代码块复制
    backToTop.js                ← 回到顶部
    imageLightbox.js            ← 图片灯箱
  features/
    darkMode.js                 ← 暗色模式 (发射 theme-change 事件)
  utils/
    nprogress.js                ← 页面加载进度条

templates/
  share_layout/
    base.html                   ← 根布局 (背景层 + Canvas + 导航 + 页脚)
    nav_anime.html              ← 毛玻璃导航栏 (紫色调, Alpine 汉堡菜单)
  blog/
    index_display.html          ← 首页 (scroll-driven FLIP 位移动画)
    about.html                  ← 关于页 (头像 + 统计 + 友链)
    article_index.html          ← 文章列表 (毛玻璃卡片)
    article_detail.html         ← 文章详情 (淡紫配色)
    article_archives.html       ← 归档页 (时间线 + 毛玻璃)
    gallery_list.html           ← 相册列表 (拍立得交错布局)
    album_detail.html           ← 相册详情 (照片网格 + 灯箱)
    photo_upload.html           ← 照片上传

blog/                           ← Django 博客应用
  models.py                     ← Article/Category/Tag + Album/Photo
  views.py                      ← 所有视图
  urls.py                       ← URL 路由
  admin.py                      ← Admin 注册
```

## 编码约定

- **后端改动需明确列出** — 新功能如需新增 Model/View/URL，在对应 Phase 的 spec 或 PROGRESS.md 中写明。纯前端改动不要动后端。
- **特效用 ESM 模块** — 每个特效独立一个 JS 文件, export init/destroy 函数, 在 main.js 中统一管理生命周期
- **CSS 变量集中在 `anime-theme.css`** — 所有可调参数在 `:root` 中定义，main.css 只消费变量不重新定义
- **HTMX 兼容** — Canvas 元素必须放在 `<div id="main">` 外部, 避免 HTMX swap 清掉
- **暗色切换事件** — 使用自定义 `theme-change` 事件 (由 darkMode.js 发射) 通知特效/组件模块切换状态
- **渐进增强** — 先保证功能正确，再加动画/特效
- **Alpine 组件模式** — 每个组件注册到 `document.addEventListener('alpine:init', () => { Alpine.data('name', () => ({...})) })`, 在 main.js import
- **URL 用 `{% url %}` 标签** — 禁止硬编码 URL 路径，必须用 Django 模板的 `{% url 'namespace:name' %}` 标签
- **z-index 层级规范**:
  ```
  0     ← 背景层
  1     ← 特效 Canvas (sakura/weather/meteor)
  2     ← 呼吸灯
  10    ← 桌宠 Canvas (Phase 5)
  40    ← 导航栏 (sticky)
  50    ← 内容区卡片 + 页面内容
  100   ← 对话气泡 + 聊天面板 + 灯箱
  ```

## 开发模式

每个 Phase 遵循相同模式（详见 `PROGRESS.md`）:

```
Wave 0 (1个会话, master 分支) → 基础设施 + 桩代码 + 接口约定
     ↓
Wave 1 (2-3个会话并行, 各 Track 分支) → 独立开发
     ↓
Wave 2 (1个会话, master 分支) → 合并 + 测试 + 收尾
```

并行时通过预埋注释标记分区（如 `<!-- [TRACK_A] -->`）或操作互不重叠的文件来避免冲突。**每个 Track 只编辑分配给自己的文件，不越界。**

## 会话协议

### 每个会话开始时

1. 读 `PROGRESS.md` — 确认当前 Phase、Wave 和分配给你的 Track
2. 读对应 Phase 的 spec 文件（如有）
3. （如果是 Wave 1 并行会话）切换到对应分支
4. **确认你只编辑分配给自己的文件**

### 每个会话结束时

1. **更新 `PROGRESS.md`** — 在底部"会话记录"区域追加一条
2. **记录问题** — 任何未解决的 bug、阻塞项、技术债务
3. **写下下一步** — 如果任务未完成，下一个会话从哪继续
4. **Git commit** — 提交变更, 格式: `[PhaseN-TrackX] 简短描述`

## 注意事项

- `myWeb/` 目录是旧项目，只参考其特效 JS，不改它本身
- 现有 8 套配色方案暂时保留，但首页只用紫色调
- 暗色模式 CSS 变量定义在 `anime-theme.css` 的 `.dark` 选择器中，不要在 main.css 重复定义
- `body` 必须保持 `background: transparent` 否则背景层被遮盖
- Vite 构建后输出到 `blog/static/blog/dist/`，Django 模板通过 `{% static 'blog/dist/...' %}` 引用