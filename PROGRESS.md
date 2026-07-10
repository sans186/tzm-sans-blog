# 二次元博客改造 · 全阶段进度跟踪

## 总体路线图

```
Phase 1         Phase 2       Phase 3       Phase 4       Phase 5        Phase 6
视觉改造 ─────→ 相册系统 ────→ 音乐播放器 ──→ 地图打卡 ────→ 桌宠AI ─────→ 功能增强
(3周)           (2周)          (1周)          (1.5周)        (3周)          (1.5周)
    ↓               ↓              ↓              ↓             ↓              ↓
 首页可看       用户可以       音乐可播放     地图可标记    桌宠可互动     草稿/私密/彩蛋
 风格确定       上传照片       独立音乐页     打卡展示       养成体系       全部就位
```

每个 Phase 都遵循同样的并行模式：
```
Wave 0 (1个会话) → 基础设施 + 桩代码 + 接口约定
     ↓
Wave 1 (2-3个会话并行) → 各 Track 独立开发
     ↓
Wave 2 (1个会话) → 合并 + 测试 + 收尾
```

---

## Phase 1：视觉改造

> **目标**: 首页展示型布局 + 全局二次元配色 + 粒子特效  
> **依赖**: 无，从头开始  
> **预计**: Wave 0 ~1h, Wave 1 各 ~2h, Wave 2 ~1h

### Wave 0 — 基础设施 (1个会话 · master 分支)

| 任务 | 产出 |
|------|------|
| 创建 `anime-theme.css` 色彩体系 | CSS 变量全集 |
| 扩展 `tailwind.config.js` | 自定义色值映射 |
| 在 `main.css` import 新 CSS | 样式管线打通 |
| **在以下共享文件中预埋标记桩** | |
| `base.html` | 插入 `[TRACK_A]` / `[TRACK_B]` 分段注释 |
| `main.js` | 插入特效 import 桩 |
| `darkMode.js` | 插入 `theme-change` 事件桩 |
| `urls.py` | 插入 `/` 和 `/about.html` 占位路由 |
| `views.py` | 插入 `IndexDisplayView` 和 `AboutView` 占位视图 |

**提交**: `[Phase1-Wave0] 色彩体系 + 共享桩代码`

### Wave 1 — 三轨并行

#### Track A：特效 + 背景（分支 `phase1-trackA`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `frontend/src/effects/sakura.js` | **新建** | 从 myWeb 迁移樱花, ESM 导出 init/destroy |
| `frontend/src/effects/weather.js` | **新建** | 雨雪系统, ESM 导出 init/destroy |
| `frontend/src/effects/meteor.js` | **新建** | 流星(仅暗色), ESM 导出 init/destroy |
| `frontend/src/effects/breath-light.js` | **新建** | 呼吸灯, ESM 导出 init/destroy |
| `frontend/src/effects/background.js` | **新建** | 背景轮换逻辑 |
| `frontend/src/main.js` | 编辑 TRACK_A 区 | 整合特效生命周期 |
| `frontend/src/features/darkMode.js` | 编辑 TRACK_A 区 | 发射 theme-change 事件 |
| `templates/share_layout/base.html` | 编辑 TRACK_A 区 | 插入背景层 + Canvas 层 |
| `static/backgrounds/light/` | **新建目录** | 亮色背景图/视频 |
| `static/backgrounds/dark/` | **新建目录** | 暗色背景图/视频 |

#### Track B：导航 + 文章配色（分支 `phase1-trackB`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `templates/share_layout/nav_anime.html` | **新建** | 毛玻璃导航栏 |
| `templates/share_layout/base.html` | 编辑 TRACK_B 区 | 切换 nav include 到新版 |
| `templates/blog/article_index.html` | 编辑 | 配色→淡紫, 卡片毛玻璃 |
| `templates/blog/article_detail.html` | 编辑 | 配色→淡紫 |
| `templates/blog/article_archives.html` | 编辑 | 配色→淡紫 |

#### Track C：首页 + 关于页（分支 `phase1-trackC`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `templates/blog/index_display.html` | **新建** | CSS Grid 首页 |
| `templates/blog/about.html` | **新建** | 个人介绍 + 友链 |
| `blog/views.py` | 编辑 | 替换占位→真实视图 |
| `blog/urls.py` | 编辑 | 替换占位→真实路由 |

### Wave 2 — 合并收尾 (1个会话 · master 分支)
- 依次 merge Track A → B → C
- 处理 base.html 合并冲突（按标记区域分别取）
- 全页面暗色/移动端测试
- 提交: `[Phase1] 视觉改造完成`

---

## Phase 2：相册系统

> **目标**: 拍立得风格相册 + 权限控制 + 上传功能  
> **依赖**: Phase 1 完成（需要全局样式和导航）  
> **新模型**: Album, Photo

### Wave 0 — 模型定义 (1个会话 · master 分支)

| 任务 | 产出 |
|------|------|
| 创建 Album 模型 | name, description, cover, permission_type, created_at |
| 创建 Photo 模型 | album FK, image, caption, order, uploaded_by |
| 注册 Admin | AlbumAdmin, PhotoAdmin |
| 在 `urls.py` 预埋路由桩 | `/gallery/`, `/gallery/<slug>/`, `/gallery/<slug>/upload/` |
| 在 `views.py` 预埋视图桩 | GalleryListView, AlbumDetailView, PhotoUploadView |
| 运行 `makemigrations && migrate` | 数据库就绪 |

**提交**: `[Phase2-Wave0] 相册模型 + 路由桩`

### Wave 1 — 三轨并行

#### Track A：后端逻辑（分支 `phase2-trackA`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `blog/views.py` | 编辑 | 实现 GalleryListView, AlbumDetailView |
| `blog/forms.py` | 新建或编辑 | PhotoUploadForm (含权限校验) |
| `blog/admin.py` | 编辑 | 完善 AlbumAdmin, PhotoAdmin |
| `blog/models.py` | 编辑 | 补充 Album/Photo 方法 |

#### Track B：相册列表页（分支 `phase2-trackB`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `templates/blog/gallery_list.html` | **新建** | 拍立得交错布局 |
| `frontend/src/components/galleryMasonry.js` | **新建** | Alpine 组件: 随机倾斜角度 |

#### Track C：相册详情 + 上传（分支 `phase2-trackC`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `templates/blog/album_detail.html` | **新建** | 照片网格 + 灯箱 |
| `templates/blog/photo_upload.html` | **新建** | 上传表单 |
| `frontend/src/components/photoLightbox.js` | **新建** | 照片灯箱（或复用现有） |

### Wave 2 — 合并 (1个会话)
- 依次 merge A → B → C
- 全流程测试: 创建相册 → 上传 → 列表查看
- 权限测试: 非站长能否上传

---

## Phase 3：音乐播放器

> **目标**: 独立音乐页面 + 首页播放器卡片激活  
> **依赖**: Phase 1 完成  
> **相对简单，Wave 1 只需 2 轨**

### Wave 0 — 数据约定 (1个会话 · master 分支)

| 任务 | 产出 |
|------|------|
| 约定音乐文件存放路径规范 | `static/music/` |
| 约定播放列表 JSON 格式 | `music_playlist.json` 结构 |
| 在 `urls.py` 预埋路由桩 | `/music/` |
| 在 `views.py` 预埋视图桩 | MusicView |
| 在首页模板中标记音乐卡片桩 | `<!-- PHASE3_MUSIC_CARD -->` |

**提交**: `[Phase3-Wave0] 音乐数据约定 + 路由桩`

### Wave 1 — 双轨并行

#### Track A：播放器组件（分支 `phase3-trackA`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `frontend/src/components/musicPlayer.js` | **新建** | Alpine 音乐播放器 |
| `templates/blog/music.html` | **新建** | 独立音乐页面 |
| `templates/blog/index_display.html` | 编辑 PHASE3 标记区 | 激活首页音乐卡片 |
| `blog/views.py` | 编辑 | 实现 MusicView |

#### Track B：播放列表管理（分支 `phase3-trackB`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `static/music/playlist.json` | **新建** | 播放列表数据 |
| `blog/admin.py` | 编辑 | 如需要可新建 MusicAdmin |
| 样本音乐文件 | 放入 `static/music/` | 占位用 |

### Wave 2 — 合并 (1个会话)
- Merge A → B
- 播放流程测试
- 首页音乐卡片联动测试

---

## Phase 4：地图打卡

> **目标**: 小卡片式地图展示 + 站长标记去过的地方  
> **依赖**: Phase 1 完成  
> **新模型**: MapMarker

### Wave 0 — 模型定义 (1个会话 · master 分支)

| 任务 | 产出 |
|------|------|
| 创建 MapMarker 模型 | name, lat, lng, description, image, visit_date |
| 注册 Admin | MapMarkerAdmin |
| 在 `urls.py` 预埋路由桩 | `/map/` |
| 在 `views.py` 预埋视图桩 | MapView |
| `makemigrations && migrate` | 数据库就绪 |

**提交**: `[Phase4-Wave0] 地图模型 + 路由桩`

### Wave 1 — 三轨并行

#### Track A：后端 + Admin（分支 `phase4-trackA`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `blog/views.py` | 编辑 | 实现 MapView (返回 marker JSON) |
| `blog/admin.py` | 编辑 | MapMarkerAdmin (地图选点) |

#### Track B：地图页面（分支 `phase4-trackB`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `templates/blog/map.html` | **新建** | 地图展示页面 |
| `frontend/src/components/mapView.js` | **新建** | Leaflet 地图组件 |

#### Track C：首页地图卡片（分支 `phase4-trackC`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `templates/blog/index_display.html` | 编辑 | 替换地图占位→真实数据 |
| `frontend/src/components/mapCard.js` | **新建** | 首页迷你地图卡片组件 |

### Wave 2 — 合并 (1个会话)
- Merge A → B → C
- 地图页面测试 + 首页卡片联动

---

## Phase 5：桌宠 AI 助手

> **目标**: 可交互桌宠 + AI 对话 + 养成体系 + 小游戏  
> **依赖**: Phase 1-4 完成（需要首页、文章、相册、地图数据）  
> **新模型**: PetState  
> **最复杂的 Phase，Wave 0 需要仔细设计接口**

### Wave 0 — 接口约定 (1个会话 · master 分支)

| 任务 | 产出 |
|------|------|
| 定义 JS 事件总线接口 | `frontend/src/pet/eventBus.js` — 所有模块通过事件通信 |
| 创建 PetState 模型 | user FK, level, exp, unlocked_abilities |
| 定义 AI 消息协议 | 请求/响应 JSON 格式 |
| 在 `base.html` 预埋桌宠容器桩 | `[TRACK_A_PET]` 渲染层 |
| 在 `main.js` 预埋桌宠启动桩 | `[TRACK_PET_INIT]` |
| 在 `urls.py` 预埋 API 路由桩 | `/api/pet/chat/`, `/api/pet/state/` |
| 在 `views.py` 预埋 API 视图桩 | PetChatView, PetStateView |

**提交**: `[Phase5-Wave0] 桌宠接口约定 + 桩代码`

### Wave 1 — 三轨并行

#### Track A：桌宠渲染层（分支 `phase5-trackA`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `frontend/src/pet/petRenderer.js` | **新建** | 角色渲染 (GIF/CSS sprite) |
| `frontend/src/pet/petMovement.js` | **新建** | 随机移动/待机动画 |
| `frontend/src/pet/speechBubble.js` | **新建** | 对话气泡组件 |
| `templates/share_layout/base.html` | 编辑 TRACK_A_PET 区 | 插入桌宠 DOM 容器 |
| `static/pet/` | **新建目录** | 桌宠图片/动画资源 |

#### Track B：AI 对话引擎（分支 `phase5-trackB`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `frontend/src/pet/chatUI.js` | **新建** | 聊天界面 |
| `frontend/src/pet/aiService.js` | **新建** | OpenAI API 调用 + 流式输出 |
| `frontend/src/pet/recommendEngine.js` | **新建** | 文章推荐(基于标签/分类) |
| `blog/views.py` | 编辑 | PetChatView API 实现 |
| `blog/pet_utils.py` | **新建** | 文章搜索/FAQ 匹配后端逻辑 |

#### Track C：养成 + 小游戏（分支 `phase5-trackC`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `frontend/src/pet/growthSystem.js` | **新建** | 经验/等级/解锁逻辑 |
| `frontend/src/pet/minigames.js` | **新建** | 石头剪刀布等小游戏 |
| `frontend/src/pet/emotionalTrigger.js` | **新建** | 时间/天气/用户行为触发 |
| `blog/views.py` | 编辑 | PetStateView API 实现 |

### Wave 2 — 合并 (1个会话)
- 依次 merge A → B → C
- 事件总线集成测试
- 全流程: 加载桌宠 → 对话 → 成长 → 解锁

---

## Phase 6：功能增强

> **目标**: 文章草稿 + 私密分类 + 每日箴言 + 随机彩蛋  
> **依赖**: Phase 1-5  
> **特点**: 四个独立小功能，天然并行**

### Wave 0 — 共享约定 (1个会话)

| 任务 | 产出 |
|------|------|
| 扩展 Article 模型 (草稿相关) | 可能只需确保现有 draft 状态可用 |
| 约定私密分类权限逻辑 | 描述设计文档 |
| 约定箴言数据格式 | JSON 结构 |
| 约定彩蛋触发机制 | JS 事件接口 |

### Wave 1 — 三轨并行

#### Track A：草稿系统
- 文章详情页草稿状态标记
- 草稿列表 (仅作者可见)
- 发布/撤回操作

#### Track B：私密分类
- Category 模型扩展 (新增 is_private 字段)
- 权限校验中间件或视图装饰器
- 导航栏过滤私密分类

#### Track C：每日箴言 + 彩蛋
- 箴言 JSON 数据文件
- 首页/页脚随机展示组件
- 彩蛋触发器 (Konami code / 特定点击序列)
- 彩蛋效果 (浮动文字/隐藏页面/小动画)

### Wave 2 — 合并收尾 (1个会话)
- Merge A → B → C
- 全站回归测试
- **项目完成**

---

## 会话记录

> 每个会话结束后追加一条

### 2026-07-10 — Phase 1 Wave 0 (基础设施)
**操作人**: Claude
**完成**:
- 创建 `frontend/src/styles/anime-theme.css` — 完整 CSS 变量体系 (亮色/暗色/毛玻璃/特效参数)
- 扩展 `frontend/tailwind.config.js` — 新增 `anime` 色值映射
- `main.css` 导入 `anime-theme.css` — 样式管线打通
- `templates/share_layout/base.html` — 插入 `[TRACK_A]` / `[TRACK_B]` 分区注释
- `frontend/src/main.js` — 插入特效导入桩 + 生命周期桩 (`[TRACK_A]`)
- `frontend/src/features/darkMode.js` — 插入 `theme-change` 事件发射桩 (`[TRACK_A]`)
- `blog/urls.py` — 插入 `/` 和 `/about.html` 占位路由 (`[TRACK_C]`)
- `blog/views.py` — 插入 `IndexDisplayView` / `AboutView` 占位视图 (`[TRACK_C]`)
- `templates/blog/index_display.html` — 最小化占位模板
- `templates/blog/about.html` — 最小化占位模板
- `blog/static/backgrounds/light/` + `dark/` — 背景目录创建
- `frontend/src/effects/` — 特效目录创建

**问题**: 无
**下一步**: 三个并行会话分别从 master 创建 `phase1-trackA` / `phase1-trackB` / `phase1-trackC` 分支，执行各 Track 任务

---

### 2026-07-10 — Phase 1 Wave 1 Track B (导航 + 文章配色)
**操作人**: Claude
**分支**: `phase1-trackB`
**完成**:
- 新建 `templates/share_layout/nav_anime.html` — 毛玻璃导航栏
  - 透明玻璃质感 (`backdrop-blur-xl` + `bg-[rgb(var(--bg-light)/0.7)]`)
  - 紫色调活跃态指示、悬停态
  - 菜单项: 首页 | 文章 | 分类(动态) | 归档 | 相册(占位) | 音乐(占位) | 关于 | 工具站
  - 桌面端搜索框 + 毛玻璃下拉菜单 + 暗色切换
  - 移动端汉堡菜单 → 滑入面板 (保留 Alpine.js 逻辑)
- 编辑 `templates/share_layout/base.html` TRACK_B 区 — 切换 nav include 为 `nav_anime.html`
- 编辑 `templates/blog/tags/article_info.html` — 文章卡片改为 `glass-card` 毛玻璃 + 紫色调边框/标签/悬停
- 编辑 `templates/blog/article_detail.html` — 全文页配色统一淡紫系 (卡片/目录/标签/上下篇/评论区)
- 编辑 `templates/blog/article_index.html` — 列表页标题/侧边栏配色统一
- 编辑 `templates/blog/article_archives.html` — 归档页时间线卡片毛玻璃 + 紫色时间轴

**问题**: 无
**下一步**: 等待 Track A 和 Track C 完成后进入 Wave 2 合并

---

### 2026-07-10 — Phase 1 Wave 1 Track C (首页 + 关于页)
**操作人**: Claude
**分支**: `phase1-trackC`
**完成**:
- 编辑 `blog/views.py` — IndexDisplayView 增强 + AboutView 增强
- 编辑 `blog/urls.py` — 新增文章列表路由
- 新建 `templates/blog/index_display.html` — CSS Grid 二次元首页
- 新建 `templates/blog/about.html` — 关于页 (头像 + 统计 + 友链)
**问题**: 无
**下一步**: 等待 Track A 完成后进入 Wave 2 合并

---

### 2026-07-10 — Phase 1 Wave 1 Track A (特效 + 背景)
**操作人**: Claude
**分支**: `phase1-trackA`
**完成**:
- 新建 `frontend/src/effects/sakura.js` — 樱花飘落 (Canvas, CSS变量驱动, 天气联动)
- 新建 `frontend/src/effects/weather.js` — 雨雪系统 (Canvas, 25%概率, sessionStorage持久化, 淡入淡出)
- 新建 `frontend/src/effects/meteor.js` — 流星 (DOM+Web Animations, 仅暗色, 与天气互斥)
- 新建 `frontend/src/effects/breath-light.js` — 呼吸灯 (查找预置DOM, CSS animation)
- 新建 `frontend/src/effects/background.js` — 背景层管理 (图片/视频轮换, 主题切换)
- 编辑 `templates/share_layout/base.html` TRACK_A区 — 背景层+模糊叠加层+呼吸灯DOM
- 编辑 `frontend/src/main.js` TRACK_A区 — 特效导入+生命周期管理
- 复制 `blog/static/blog/images/sakura_petal.png` — 花瓣素材
**问题**: 无
**下一步**: 进入 Wave 2 合并

---

## 当前状态

- **Phase**: 1
- **Wave**: 1 完成
- **Track A**: 已完成 (特效 + 背景)
- **Track B**: 已完成 (导航 + 文章配色)
- **Track C**: 已完成 (首页 + 关于页)
- **下一步**: Wave 2 合并收尾
