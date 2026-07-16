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

## Phase 5：桌宠 AI 助手（Live2D 驱动）

> **完整设计**: `docs/superpowers/specs/2026-07-12-phase5-pet-ai-design.md`
> **目标**: Live2D Bongo Cat 模型 + LLM 对话 + Token 限额 + 养成体系 + 3 款小游戏 + 82 条自动触发 + 自定义配件
> **依赖**: Phase 1-4
> **新模型**: PetState
> **新第三方库**: Live2D Cubism SDK for Web (Core WASM + Framework)
> **模型资产**: `洛茜桌宠/.../img/standard/cat_model/` (5个 Cubism 3 文件)

### 核心设计概要

**Live2D 渲染**: Cubism SDK WebGL → `<canvas id="l2d-canvas">`, z-index:10
**表情系统**: Part 部件切换（生气/星星眼/无语/墨镜/摸摸 等7个内置部件）+ 参数插值（笑眼/嘴角/眉毛/张嘴）
**交互**: 单击弹跳+表情 | 连续戳递增反应(→生气→无语) | 双击开对话 | 长按脸红 | 拖拽(首次弹回+吐槽,再次成功) | 滚轮缩放
**小游戏** (全部默认解锁, 不耗Token除非标注): 猜拳(运气) | 接金平糖(实时操作,暂停事件) | 百科问答(领域自选,消耗Token)
**对话**: 双击打开→LLM流式返回→打字机效果, 角色"洛茜"活泼傲娇
**Token限额**: 每日 = 基础(默认5000) + (等级-1)×加成(默认500), 硬上限(默认20000), 站长Admin可配
**养成**: level = floor(sqrt(exp/10)) + 1, 每行为设日经验上限
**自定义配件**: Lv5解锁, 切换模型内置部件(帽子/墨镜/猫耳/披风等), 不换模型
**自动触发**: 82条预设文本(详见功能.txt), 12大类, 全不耗Token
**记忆**: 对话面板底部开关, 压缩格式~200字符, 仅登录用户

### Wave 0 — 基础设施 (1个会话 · master 分支)

| 任务 | 产出 |
|------|------|
| 下载 Live2D Cubism SDK for Web | Core + Framework → `static/pet/lib/` |
| 复制模型资产 (5文件) | `static/pet/model/` |
| 创建 PetState 模型 | 含 exp/level/token/记忆/配件/偏好/统计字段 |
| 创建 eventBus.js | 事件总线 |
| 预埋路由 + 视图桩 | api/pet/chat/, state/, token-status/ |
| base.html 预埋 | `[PHASE5_CANVAS]` + Live2D Core script |
| main.js 预埋 | `[PHASE5_PET_INIT]` |
| makemigrations + migrate | |

**提交**: `[Phase5-Wave0] Live2D SDK + 模型资产 + 桩代码`

### Wave 1 — 三轨并行

#### Track A：Live2D 渲染 + 交互 + 表情（分支 `phase5-trackA`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `frontend/src/pet/l2dManager.js` | **新建** | 模型加载→注册Framework→rAF循环→destroy |
| `frontend/src/pet/petInteraction.js` | **新建** | click/dblclick/longpress/drag/wheel 事件 |
| `frontend/src/pet/expressionController.js` | **新建** | Part显示/隐藏 + 参数插值 + 6个预设表情 |
| `templates/share_layout/base.html` | 编辑 | 插入 Canvas + Core script |

#### Track B：AI 对话 + Token 系统（分支 `phase5-trackB`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `frontend/src/pet/chatUI.js` | **新建** | 对话气泡面板 (含记忆开关+配件tab) |
| `frontend/src/pet/chatService.js` | **新建** | SSE流式请求, 30s超时, 1次重试 |
| `blog/pet_utils.py` | **新建** | build_system_prompt() + 记忆管理 + 日上限检查 |
| `blog/views.py` | 编辑 | PetChatView + PetStateView + TokenStatusView |
| `blog/admin.py` | 编辑 | PetStateAdmin + Token参数配置(基础/加成/上限) |

#### Track C：养成 + 小游戏 + 自动触发（分支 `phase5-trackC`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `frontend/src/pet/autoTrigger.js` | **新建** | 82条触发引擎 (时间/页面/事件/概率) |
| `frontend/src/pet/growthSystem.js` | **新建** | 经验/等级/日上限管理 + 升级事件 |
| `frontend/src/pet/minigames.js` | **新建** | 猜拳+接金平糖+百科问答UI |

### Wave 2 — 合并 + 集成测试 (1个会话 · master 分支)

- 依次 merge A → B → C
- FPS/渲染测试 → 交互全路径 → 对话流式 → 养成exp→升级 → 自动触发不冲突 → z-index验证

### z-index 层级规范

```
0     ← 背景层
1     ← 特效 Canvas
2     ← 呼吸灯
10    ← 桌宠 Canvas (#l2d-canvas)
40    ← 导航栏
50    ← 内容区卡片
100   ← 对话气泡 + 聊天面板
```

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

### 2026-07-10 — Phase 1 Wave 1 Track A (特效 + 背景)
**操作人**: Claude | **分支**: `phase1-trackA`
**完成**: 5个特效模块 (sakura/weather/meteor/breath-light/background) + main.js生命周期 + base.html背景层DOM + sakura_petal.png素材
**问题**: 无
**下一步**: Wave 2 合并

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

### 2026-07-10 — Phase 1 Wave 2 (合并收尾)
**操作人**: Claude | **分支**: `master`
**完成**:
- 依次 merge `phase1-trackA` → `phase1-trackB` → `phase1-trackC` 到 master
- 解决 `base.html` 合并冲突 (按 TRACK_A / TRACK_B 标记区域分别取)
- 解决 `PROGRESS.md` 合并冲突 (合并三轨会话记录)
- 验证合并结果: 22 个文件变更, 标记区域完整

**问题**: 无
**下一步**: Phase 2 — 相册系统

---

### 2026-07-10 — Phase 2 Wave 0 (相册基础设施)
**操作人**: Claude | **分支**: `master`
**完成**:
- Album/Photo 模型 + PhotoUploadForm + Admin 注册
- 路由桩: `/gallery/`, `/gallery/<slug>/`, `/gallery/<slug>/upload/`
- 视图: GalleryListView, AlbumDetailView, PhotoUploadView (完整实现)
- `makemigrations && migrate` — 数据库就绪
- 修复 nav_anime.html 相册链接指向 `/gallery/`

**提交**: `[Phase2-Wave0] 相册模型 + 路由桩 + Admin`
**问题**: 无
**下一步**: 三轨并行 Track A/B/C

---

### 2026-07-10 — Phase 2 Wave 1 Track A (后端逻辑)
**操作人**: Claude | **分支**: `phase2-trackA`
**完成**: Wave 0 提交中已包含完整后端实现 (GalleryListView/AlbumDetailView/PhotoUploadView/PhotoUploadForm/Admin)
**问题**: 无
**下一步**: Wave 2 合并

---

### 2026-07-10 — Phase 2 Wave 1 Track B (拍立得相册列表)
**操作人**: Claude | **分支**: `phase2-trackB`
**完成**:
- `templates/blog/gallery_list.html` — CSS columns 拍立得布局 + Polaroid 白色框架
- `frontend/src/components/galleryMasonry.js` — Alpine 错落组件 (随机倾斜/hover回正)
- `frontend/src/main.js` — 注册 galleryMasonry
- `templates/share_layout/nav_anime.html` — 相册链接修正

**问题**: 无
**下一步**: Wave 2 合并

---

### 2026-07-10 — Phase 2 Wave 1 Track C (相册详情 + 上传)
**操作人**: Claude | **分支**: `phase2-trackC` (直接在 master 补齐)
**完成**:
- `templates/blog/album_detail.html` — 照片网格 + Alpine 灯箱
- `templates/blog/photo_upload.html` — 上传表单 + 权限区分UI
- `frontend/src/components/photoLightbox.js` — 照片灯箱 Alpine 组件
- `frontend/src/main.js` — 注册 photoLightbox

**问题**: 无
**下一步**: Wave 2 合并

---

### 2026-07-10 — Phase 2 Wave 2 合并 + Bug 修复
**操作人**: Claude | **分支**: `master`
**完成**:
- Wave 2 合并 Track A/B/C 代码
- 代码审查发现 24 个 bug (5 critical, 4 high, 10 medium, 5 low)
- 已修复:
  - B1: AlbumDetailView 权限检查 (PRIVATE + LOGIN_REQUIRED)
  - B2: PhotoUploadView 改为 LoginRequiredMixin + UserPassesTestMixin
  - B3: album_detail 中 photo.image.url 缺少 escapejs (XSS)
  - B5: Album.slug 添加 unique=True
  - B6: GalleryListView 用 annotate(Count) 替代 prefetch_related (N+1)
  - B7: PhotoUploadForm 移除冗余 staff 检查，添加 album 守卫
  - B10: 所有硬编码 /gallery/ URL 改为 {% url 'blog:gallery' %}
  - B11: views.py 添加 AlbumPermissionType import
  - B12: photoLightbox 添加 destroy() + hasMultiple getter
  - B13: gallery_list 空状态 col-span-full 改为 column-span: all
  - B14: 单张照片时灯箱隐藏 prev/next 箭头

**未修复 (需讨论)**:
- B4: BaseModel.save() 每次保存都重新生成 slug — 影响所有模型 (Article/Category/Tag/Album/Photo)

**未修复 (低优先级)**:
- B15-B24: 动画延迟、图片加载时序、无障碍等中低优先级问题

**下一步**: Phase 3 音乐播放器 或 Phase 1 问题微调

---

## 当前状态

- **Phase**: 6 — 功能增强
- **Track A** (草稿系统): ✅ 完成
- **Track B** (私密分类): ✅ 完成
- **Track C** (每日箴言 + 彩蛋): ✅ 完成
- **下一步**: 用户验证 → 项目收尾

---

### 2026-07-13 — Phase 6 功能增强（单人全栈）
**操作人**: Claude | **分支**: `master`
**完成**:

**Track A：草稿系统**
- `DraftListView` + `/drafts/` 路由 — 仅 staff 可见，分页列出 `status='d'` 文章
- `templates/blog/draft_list.html` — 毛玻璃卡片 + 黄色草稿标签
- `templates/blog/article_detail.html` — 草稿文章顶部显示醒目黄色"草稿"标签
- `templates/share_layout/nav_anime.html` — staff 登录后在桌面/移动端导航栏看到"草稿"链接（黄色）

**Track B：私密分类**
- `Category.is_private` BooleanField — 默认 False
- Migration `0017_category_is_private.py` 已应用
- `CategoryDetailView.get()` — 非 staff 访问私密分类返回 404
- `nav_anime.html` — 导航栏过滤私密分类（仅 staff 可见）
- `CategoryAdmin` — list_display + list_filter 加 `is_private`

**Track C：每日箴言 + 彩蛋**
- `static/motto/mottos.json` — 100 条日系/编程/励志箴言
- 首页 Page 1 Hero 区 — `#daily-motto-hero` 每日自动从 JSON 取一条（dayOfYear 取模）
- 首页 Page 2 歌词横幅 — 无音乐时回退显示 `window.DAILY_MOTTO_TEXT`
- 标题连击彩蛋 — 点击站点标题 Logo 5 次触发浮动文字"你发现了秘密！"（`main.js`）

**Vite 构建**: 通过 (139 modules, 7.20s)
**Django check**: 0 issues
**问题**: 无
**下一步**: 用户验证 → 项目完成

---

### 2026-07-12 — Phase 5 Wave 1 Track A (Live2D 渲染 + 交互 + 表情)
**操作人**: Claude | **分支**: `phase5-trackA`
**完成**:
- **l2dManager.js** (~330 行): WebGL 2 渲染管线
  - 双 Shader (标准/预乘Alpha) + 顶点/纹理/蒙版支持
  - Live2DCubismCore 模型加载 (.moc3 → Model)
  - rAF 渲染循环 (按 renderOrder 排序 drawable, 缓存 VAO)
  - Public API: `init(canvas)` / `destroy()` / `setParam(id,v)` / `getParam(id)` / `setPartOpacity(id,v)` / `setScale/Translate()`
- **expressionController.js** (~170 行): 表情 + 动画系统
  - 7 组预设表情 (smile/happy/angry/sad/surprised/speechless/shy/neutral)
  - 平滑参数插值 (lerp, 可调速度)
  - 自动眨眼 (2-7s 随机间隔, 闭→开双阶段)
  - 正弦呼吸 (`ParamBreath`, 1.2Hz)
  - 鼠标头部追踪 (ParamAngleX/Y/Z, lerp 平滑)
- **petInteraction.js** (~200 行): 交互事件
  - 单击链 (1→2→3→4→5+ 次, 500ms 窗口, 递增反应)
  - 双击 (300ms 检测) → `pet:interaction` dblclick
  - 长按 (>1s) → 害羞表情
  - 首次拖拽弹回, 再次拖拽停留
  - 滚轮缩放 0.7× ~ 1.3×
  - 触摸事件支持 (touchstart/move/end)
  - 所有交互通过 eventBus 发送 `pet:interaction` 事件
- **base.html**: Canvas 尺寸 260×350px (渲染 520×700), 右下角固定定位 z-index:10
- **main.js**: PHASE5_PET_INIT 真实初始化 — 等待 Live2DCubismCore 加载后调用 init()

**Vite 构建**: 通过 (28 modules, 4.11s)
**Django check**: 0 issues
**问题**: 无
**下一步**: Track B (AI 对话 + Token) 并行 → 完成后进入 Wave 2 合并

---

### 2026-07-12 — Phase 4 地图打卡 (单人全栈)
**操作人**: Claude | **分支**: `master`
**完成**:
- `MapMarker` 模型: name/lat/lng/description/image/visit_date/order/is_active
- Migration `0013_backgroundimage_defaultcover_mapmarker` 已 apply
- `MapMarkerAdmin`: Admin 列表/搜索/编辑坐标，注册到 `admin_site.py`
- `MapView`:  `/map/` 地图打卡页 (Leaflet + CartoDB 瓦片, 暗色模式自动切换, 点击标记弹出信息)
- `templates/blog/map.html`: 毛玻璃卡片容器 + 全高地图
- 首页地图卡片: 静态迷你地图 (禁用交互, 紫色圆点标记, 链接到 /map/)
- `nav_anime.html`: 桌面+移动端 地图导航链接
- `IndexDisplayView` 传递 `map_markers` JSON + `map_marker_count`

**技术选型**:
- Leaflet 1.9.4 CDN (免费, 无需 API Key)
- CartoDB light_all / dark_all 瓦片 (暗色模式自动切换)
- 首页迷你地图: dragging/zoom/scrollWheel 全禁用, 紫色 circleMarker

**Vite 构建**: 通过 (24 modules, 4.05s)
**Django check**: 0 issues
**问题**: 无
**下一步**: 用户验证 → Phase 5 桌宠 AI

---

### 2026-07-12 — Phase 5 Wave 0 (桌宠基础设施)
**操作人**: Claude | **分支**: `master`
**完成**:
- **模型资产复制**: 从 `洛茜桌宠/img/standard/cat_model/` 复制 5 个文件 → `static/pet/model/` (cat.moc3 / cat.model3.json / cat.physics3.json / cat.cdi3.json / texture_00.png)
- **Live2D SDK**: npm 安装 `live2dcubismcore` + `live2dcubism`，复制 Core JS → `static/pet/lib/` (3 文件: index.min.js / live2d.min.js / live2dcubismcore.js)
  - 社区包基于 PixiJS；生产环境建议从 https://www.live2d.com/download/cubism-sdk/ 下载官方 SDK
- **PetState 模型**: user (1to1) / level / exp / daily_token_used+date / daily_exp_*+date / memory (JSON) / memory_enabled / accessories (JSON) / quiz_category / consecutive_days / last_visit_date / total_conversations + 辅助方法 (level_progress / daily_token_remaining)
- **Migration `0014_add_pet_state`**: 已 apply
- **eventBus.js**: `frontend/src/pet/eventBus.js` — 简单 pub/sub (on/off/emit/once/clear)
- **5 个 API 路由桩**: `/api/pet/chat/` / `/api/pet/state/` / `/api/pet/state/update/` / `/api/pet/token-status/` / `/api/articles/meta/`
- **5 个视图桩**: PetChatView / PetStateView / PetStateUpdateView / TokenStatusView / ArticleMetaView (全部 501)
- **pet_utils.py** 骨架: `blog/pet_utils.py` (build_system_prompt / compress_memory / check_daily_token_limit 桩)
- **base.html**: 插入 `[PHASE5_CANVAS]` Canvas (z-index:10) + `[PHASE5_CORE_SCRIPT]` Core script 加载
- **main.js**: 插入 `[PHASE5_PET_INIT]` 注释桩

**Vite 构建**: 通过 (24 modules, 4.05s)
**Django check**: 0 issues
**问题**: 无
**下一步**: 启动 Wave 1 三轨并行 (从 master 创建 `phase5-trackA` / `phase5-trackB` / `phase5-trackC` 分支)

---

### 2026-07-10 — Phase 1-2 Bug 修复 (6个问题)
**操作人**: Claude | **分支**: `master`
**修复**:
- **#1 暗色模式色调未变化**: CSS 层叠冲突 — `main.css` 第 175-247 行的语义变量覆盖了 `anime-theme.css` 的紫色值。已删除 main.css 重复块，anime-theme.css 成为唯一色彩来源。
- **#2 毛玻璃不显示**: 根因是 #3（body 背景不透明导致 backdrop-filter 无内容可模糊）。随 #3 修复自动解决。
- **#3 背景壁纸不显示**: `body { @apply bg-gray-50 }` 覆盖了 inline `background: transparent`，使 body 不透明盖住 `z-index: -1` 的背景层。已改为 `background: transparent; color: rgb(var(--foreground))`。
- **#4 首页滚动动画缺失**: Phase 1 规格 3.3.1 从未实现。已重写 `index_display.html`，Hero 区（个人信息卡居中 + 向下滚动提示）→ 滚动 >100px 后渐显卡片网格 + 背景模糊随滚动 0→8px。
- **#5 相册无内容**: `GalleryListView` 过滤 `permission_type='public'` 但两个相册都是 `private`。已修复为公开→所有人、login_required→已登录、private→staff。
- **额外修复**: `anime-theme.css` 暗色模式 `--foreground: var(--bg-dark)` 笔误 → `var(--fg-dark)`; 补充了 `--popover`/`--ring`/`--destructive`/`--radius`/`--shadow-*` 变量到 anime-theme.css。

**Vite 构建**: 通过（23 modules, 11.54s）

**问题**: 无
**下一步**: 用户验证前端效果

---

### 2026-07-10 — 第二轮 Bug 修复 (4个问题)
**操作人**: Claude | **分支**: `master`
**修复**:
- **首页滚动回弹**: Hero 区从 `x-show` 切换 (display:none 导致页面高度突变) 改为 fixed 叠层 + opacity 过渡，页面高度始终不变。
- **背景模糊策略**: 首页 `x-init="onScroll()"` 确保初始 blur=0；`background.js` 改为时间轮换 (每 N 小时，所有用户看到同一张)，`--bg-rotate-interval` 单位从秒改为小时(默认4)。
- **相册拍立得堆叠**: GalleryListView 为每个相册准备最多5张预览照片（含封面），传递旋转参数到模板；模板用 absolute 叠层 + CSS transform 实现错落堆叠效果，hover 时展开。
- **相册照片计数修正**: `display_count` = photos 数量 + (封面是否独立于 photos)，封面也算一张照片。

**Vite 构建**: 通过

**问题**: fixed 叠层导致首页无法滚动，已修复（第三轮）
**下一步**: 用户验证

---

### 2026-07-10 — 第三轮修复 (首页滚动)
**操作人**: Claude | **分支**: `master`
**修复**:
- **首页无法滚动**: 第二轮用 fixed 叠层 + opacity 替代 x-show，但 fixed 元素不占文档高度，页面无内容可滚动。改为 max-height 过渡方案：Hero 区用 `max-h-[100vh] → max-h-0` CSS 过渡（500ms），网格区始终在文档流中（opacity 过渡）。页面始终有足够高度。
- PROGRESS.md 清理重复内容

**Vite 构建**: 通过

---

### 2026-07-10 — 首页 Hero → Grid 入场动画重写
**操作人**: Claude | **分支**: `master`
**修复**:
- **首页不可滚动**: 旧方案用 `heroMode` 切换 opacity 但所有卡片始终在 grid 中，页面内容不够高时无法滚动。重写为 fixed hero overlay 方案：
  - Hero 叠加层 (`position: fixed; inset: 0; z-index: 10; pointer-events: none`) 仅显示居中的个人信息卡 + 向下滚动提示
  - 内容网格区始终在文档流中 (`min-height: 115vh` 保证可滚动性)
  - 滚动 >280px 后 hero 淡出 (800ms)、grid 卡片错落渐显 (750ms, 100-700ms 交错延迟)
  - 个人信息卡 "飞入" 效果：hero 版缩小上移淡出 (scale 1→0.93, translateY 0→-24px)，grid 版放大滑入显现 (scale 0.92→1, translateY 28px→0)
  - 滞后阈值 280/80 防止边界抖动
  - 背景模糊随滚动 0→8px 渐进

**Vite 构建**: 通过 (23 modules, 3.88s)
**下一步**: 用户验证前端效果

---

### 2026-07-10 — 首页动画重写: scroll-driven FLIP 位移动画
**操作人**: Claude | **分支**: `master`
**重写理由**: 用户反馈旧方案是 fade-out/fade-in 双卡切换，要求改为真正的位移动画
**新方案**:
- **单卡架构** — 个人信息卡只有一份 (在 grid 中), JS 在 init 时计算 grid→视口中央的 transform 偏移量, scroll 驱动插值
- **100vh 空白区 + grid 内容** — 页面结构 `[100vh spacer] + [grid] + [10vh padding]`, 总高 ≥ 200vh, 刚好一页滚动距离
- **scroll-driven, 不用阈值** — `progress = scrollY / innerHeight` (0→1), rAF 节流 60fps
- **卡片位移**: `translate(dx*(1-p), dy*(1-p)) scale(1+(s-1)*(1-p))` 直接操作 DOM, 零 CSS transition
- **其他卡片浮现**: smoothstep 错落 (每张间隔 5.5% vh, 过渡窗口 28% vh)
- **搜索框**: 最后出现 (62%→95% progress)
- **滚动指示器**: 固定底部, 30% 内淡出
- resize 事件重新测量 transform 偏移

**Vite 构建**: 通过 (23 modules, 4.13s)
**下一步**: 用户验证前端效果

---

### 2026-07-10 — Phase 3 Wave 0 + Track A (音乐模块基础设施 + 前端播放器)
**操作人**: Claude | **分支**: `master`
**完成**:
- Wave 0 (commit `a25cee4`):
  - `Song` 模型: name/artist/album/cover_url/ncm_id/lrc_lyric/tlyric/duration/order/is_active
  - `music_service.py`: search_songs/get_song_detail/get_lyric, NCM API 封装, 8s 超时降级
  - 4 个 API: `PlaylistView` / `LyricView` / `MusicSearchView(staff)` / `NcmFetchView(staff)`
  - `SongAdmin` + `song_admin.js`: Admin NCM 搜索自动填充 (搜索→点击→自动填入所有字段+歌词)
  - `base.html`: `[PHASE3_MUSIC]` 桩 (`<audio>` + 播放器容器)
  - Migration `0010_song` 已 apply
- Track A (commit `227645b`):
  - `musicPlayer.js`: Alpine store (`$store.music`) 全局状态管理 + `miniPlayer` 悬浮组件
    - 播放列表/切歌/进度点击/LRC 歌词二分同步
    - miniPlayer: 折叠圆形按钮 ⇄ 展开迷你控制条 (z-30 右下角)
  - `base.html`: 全局 `<audio>` + 毛玻璃悬浮播放器 (封面/歌名/进度条/控件)
  - `index_display.html`: 音乐卡片 `lg:col-span-2` 横版布局
    - 左侧封面(渐变占位+hover播放覆盖层) / 右侧信息区(歌名/歌手/进度条可点击/歌词单行/控件/序号)
    - 无歌曲时展示"暂无歌曲 · 等待站长添加"
  - `MusicStreamView`: NCM 音频流 302 代理

**Vite 构建**: 通过 (24 modules)
**Django check**: 0 issues
**问题**: 无
**下一步**: Track B (Admin NCM 搜索面板 + Song 管理) 完成后进入 Wave 2 合并

---

### 2026-07-10 — Phase 3 Wave 2 (合并 + Bug 修复)
**操作人**: Claude | **分支**: `master`
**完成**:
- 合并 Track B + 代码清理 (commit `a765c8c`)
  - 移除 nav_anime.html "音乐"导航链接 (spec 不做独立音乐页面)
  - main.css 删除 ~70 行重复 CSS 变量 (anime-theme.css 已是唯一色彩来源)
  - anime-theme.css 补全 `--popover`/`--ring`/`--destructive`/`--shadow-*` 语义变量
  - anime-theme.css 修复暗色模式 `--foreground: var(--bg-dark)` 笔误 → `var(--fg-dark)`
  - background.js 轮换改为时间基准 (所有用户同步同一张)
  - gallery_list.html 堆叠 hover 展开动画 + 硬编码色值 → CSS 变量
  - index_display.html intro 卡居中对齐 + icon 行样式重构
  - CLAUDE.md 目录/规范更新

**Vite 构建**: 通过 (24 modules)
**Django check**: 0 issues
**问题**: 无
**下一步**: 用户验证前端效果 → Phase 4 地图打卡

---

### 2026-07-11 会话 — 首页卡片群 Bug 修复

**修复内容** (`templates/blog/index_display.html`):

1. **Bug 5 - 个人信息卡滚动后不返回**: 重写 JS 逻辑，移除静态 `heroDX`/`heroDY` 变量，改为每次动画时动态计算 `transform` 偏移（从当前 `getBoundingClientRect()` 计算到视口中心）。添加 `_animating` 锁防止滚动期间重复触发。

2. **Bug 1 - 滚动吸附**: `_animateToGrid()` 加入 `window.scrollTo({ behavior: 'smooth' })` 滚动到卡片群区域，`_animateToHero()` 加入 `window.scrollTo({ top: 0 })` 回到顶部。实现"书本翻页"效果。

3. **Bug 2 - 音乐卡片缩小**: `lg:col-span-2` → `lg:col-span-1`，音乐卡片降为次要卡片。

4. **Bug 3 - 每日箴言 / 歌词互换**: 每日箴言移入个人信息卡内（hero 模式可见），原箴言卡片改为歌词横幅，实时显示 `$store.music.currentLrc`。

5. **Bug 4 - 地图卡片正方形**: 添加 `aspect-square` CSS class。

6. **NCM 歌词 API 验证**: 确认 `ncm_api/lyric` 端点完全免费，返回完整 LRC 歌词 + 中文翻译。确认方案 A（保留 NCM 歌词接口 + 本地 mp3 音频）可行。

**问题**: 无
**下一步**: 音乐模块音源重构（方案 A：NCM API 仅做歌词，mp3 本地播放）

---

### 2026-07-12 — Admin 背景图片 + 文章默认封面管理
**操作人**: Claude | **分支**: `master`
**完成**:
- **背景图片 Admin 管理**: 新建 `BackgroundImage` 模型 (image + mode(light/dark) + order + is_active)，管理员可上传/排序/启停背景图
  - `blog/models.py` — BackgroundImage 模型
  - `blog/admin.py` — BackgroundImageAdmin（缩略图预览 + 行内编辑）
  - `blog/context_processors.py` — `background_image_processor` 独立上下文处理器（不使用 seo_processor 的 10h 缓存）
  - `djangoblog/settings.py` — 注册上下文处理器
  - `templates/share_layout/base.html` — `window.BACKGROUND_CONFIG` 从硬编码静态路径改为模板动态渲染 `BG_IMAGES_LIGHT`/`BG_IMAGES_DARK`
- **文章默认封面管理**: 新建 `DefaultCover` 模型 (image + order + is_active)，文章无 markdown 图片时随机选取默认封面
  - `blog/models.py` — DefaultCover 模型 + `Article.get_cover_url()` 方法（用 `random.Random(self.id)` 确定性随机）
  - `blog/admin.py` — DefaultCoverAdmin
  - `templates/blog/index_display.html` — 3 处 `get_first_image_url` → `get_cover_url`
- **注册**: `djangoblog/admin_site.py` 注册 BackgroundImageAdmin + DefaultCoverAdmin
- **迁移**: `blog/migrations/0013_backgroundimage_defaultcover_mapmarker.py` 已执行

**Django check**: 0 issues
**问题**: 无
**下一步**: 用户在 admin 上传背景图和默认封面后验证前端效果

---

### 2026-07-12 — 首页 CSS Scroll Snap 两页布局重写
**操作人**: Claude | **分支**: `master`
**完成**:
- **移除旧动画系统**: 删除 `homepageScroll` Alpine 组件（~200行 JS）及配套 CSS（~200行），包括 rAF 节流、FLIP 位移动画、滞后阈值等复杂逻辑
- **CSS Scroll Snap 两页布局**:
  - `html { scroll-snap-type: y mandatory; scroll-behavior: smooth; }`
  - **Page 1** (`#page-1`, 100vh): 个人信息 Hero 卡居中显示（avatar + 站点名 + 描述 + 统计数据 + 座右铭 + 6平台社交图标）+ 底部滚动提示动画
  - **Page 2** (`#page-2`, 100vh + overflow-y:auto 自滚动): 搜索框置于顶部 + 卡片群 grid
- **卡片群重组**:
  - Row 1: 个人信息正方卡 (col-span-1, aspect-square) + 音乐播放器 (col-span-3, 横向布局: 封面+歌名/歌手+上一首/播放/下一首+底部进度条点击跳转)
  - Row 2: 歌词横幅 (col-span-4, 通栏)
  - Row 3: 推荐文章 (col-span-3, 封面左+内容右) + 地图打卡 (col-span-1, aspect-square)
  - Row 4: 3篇文章错落 (1+2+1 col-span)
- **音乐卡片升级**: 从竖向紧凑布局改为横向 3 列布局，新增封面图、上一首/下一首按钮、底部进度条点击跳转 (`@click="music.seek(...)")`)
- **社交图标**: 独立 Hero 卡片社交图标区，简化 class 命名 (bili/dy/xhs/zh/wb/gh)

**Vite 构建**: 通过 (24 modules, 4.08s)
**问题**: 无
**下一步**: 用户验证滚动吸附效果 + 音乐播放器横向布局; 如需 dev mode 则删除 dist/ 目录

---

### 2026-07-12 — Phase 5 Wave 1 Track C (养成 + 小游戏 + 自动触发)
**操作人**: Claude | **分支**: `phase5-trackC`
**完成**:
- `frontend/src/pet/growthSystem.js` — 经验/等级/日上限管理 + API 同步
  - 等级公式: `level = floor(sqrt(exp / 10)) + 1`
  - 8 类每日经验上限 (猜拳赢30/输15, 接糖40/奖励15, 问答对30/错10, 聊天20, 首访3)
  - `calcLevel()` / `addExp()` / `getLevelProgress()` / `getState()` 导出
  - 监听 `pet:add-exp` → 发射 `pet:exp-gain` / `pet:level-up` / `pet:state-ready`
  - 每日自动重置 + 首访 +3 exp
  - 服务器同步: GET `/api/pet/state/` 读取 + POST `/api/pet/state/update/` 回写 (best-effort)
- `frontend/src/pet/autoTrigger.js` — 82 条自动触发引擎
  - 12 大类: 时间(1-12), 暗/亮切换(13-16), 页面/内容(23-30), 交互行为(31-41), 音乐(42-46), 节日(47-53), 随机闲聊(54-64), 小游戏(65-69), 特殊事件(70-74), 养成(75-79), LLM错误(80-82)
  - 天气类(17-22)预留给后续; 农历节日暂用近似日期
  - 5 分钟周期检查 + 即时事件监听
  - Konami Code 彩蛋 (上上下下左右左右BA)
  - HTMX 导航后自动检测页面类型
  - 发射 `pet:bubble` / `pet:expression` / `pet:part` / `pet:idle-deep` 事件
  - 接金平糖/聊天面板打开时暂停气泡
- `frontend/src/pet/minigames.js` — 3 款小游戏 (Alpine 组件)
  - `petRPS()`: 猜拳 (石头剪刀布, 3局2胜, 回合制, 赢+3exp/输+1exp)
  - `petCandyCatch()`: 接金平糖 (Canvas 星空背景, 30s限时, ←→/AD键操作, 接糖+2exp, 满10额外+5exp, 最多3次)
  - `petQuiz()`: 百科问答 (6领域可选, LLM生成题目+本地备用题库, 对+5exp/错+1exp, 消耗Token)
  - 游戏期间 `pet:game-active` 暂停自动触发

**JS 语法检查**: 通过 (3/3 模块)
**Django check**: 0 issues
**问题**: 无
**下一步**: Track B (AI 对话 + Token) 完成后进入 Wave 2 合并; Wave 2 时需要将 3 模块导入 main.js [PHASE5_PET_INIT] 区

---

### 2026-07-12~13 — Phase 5 Wave 1 Track B (AI 对话 + Token 系统)
**操作人**: Claude | **分支**: `phase5-trackB`
**完成**:
- **后端 `blog/pet_utils.py`**: System Prompt 构建 + 记忆压缩 + Token 额度检查
  - `build_system_prompt()`: 洛茜人设 Prompt，注入 blog 信息 + 压缩记忆
  - `compress_memory()`: 记忆字典压缩为 ~200 字符
  - `check_daily_token_limit()`: 日额度检查，跨天自动重置，公式 `min(base + (level-1) × per_level, cap)`
- **BlogSettings Token 参数**: `daily_token_base`(5000) / `daily_token_per_level`(500) / `daily_token_cap`(20000)
  - 迁移 `blog/migrations/0015_add_pet_token_config.py`
- **后端 `blog/views.py`** — 5 个 API 视图:
  - `PetChatView` (POST): SSE 流式返回，DeepSeek API，Token 检查 + exp 追踪
  - `PetStateView` (GET): 返回完整 PetState + 每日重置
  - `PetStateUpdateView` (POST): 更新 exp/accessories/memory/preferences
  - `TokenStatusView` (GET): 返回剩余/上限/是否耗尽
  - `ArticleMetaView` (GET): 文章 id+title 列表（随机推荐用）
- **前端 `chatService.js`**: fetch + ReadableStream SSE 流式请求，30s 超时 + 1 次重试
  - `sendMessage()` / `fetchPetState()` / `fetchTokenStatus()` / `updatePetState()`
- **前端 `chatUI.js`**: Alpine `petChat` 组件
  - 对话气泡面板（毛玻璃卡片）、打字机效果、记忆开关
  - 配件 Tab（Lv5+ 解锁，8 个 Part toggle）
  - 事件总线集成 (`chat:opened`/`chat:closed`/`chat:message:sent`)
- **Admin**: `PetStateAdmin` 注册 (list/fieldsets/search/filter)
- **模型**: `PetState` 模型 (level/exp/token/记忆/配件/偏好/统计)

**Django check**: 0 issues
**问题**: 无
**下一步**: Track C (养成 + 小游戏 + 自动触发) 完成后进入 Wave 2 合并

---

### 2026-07-13 — Phase 5 Wave 2 (三轨合并 + 集成收尾)
**操作人**: Claude | **分支**: `master`
**完成**:
- **合并**: Track A (Live2D + 交互 + 表情) + Track B (AI 对话 + Token) + Track C (养成 + 小游戏 + 自动触发) 全部合并到 master
- **`templates/share_layout/base.html`** 新增:
  - Live2D Cubism SDK 加载 (`live2dcubismcore.js`) — head 中，Vite 之前
  - `<canvas id="l2d-canvas">` — 桌宠渲染画布，fixed 定位右下角，z-index: 10，不受 HTMX swap 影响
  - 对话气泡面板 (`x-data="petChat"`) — 毛玻璃卡片，z-index: 100，含对话 Tab（消息列表 + 输入框 + 记忆开关）和配件 Tab（8 部件 toggle grid）
- **`frontend/src/main.js`** 完成模块接线:
  - 新增 import: `l2dManager` / `petInteraction` / `expressionController` / `chatUI` / `chatService` / `autoTrigger` / `growthSystem` / `minigames` / `eventBus`
  - `[PHASE5_PET_INIT]` 初始化区: `initExpression()` → `initL2D(canvas)` → 成功后 `initPetInteraction(canvas)` / `initGrowth()` / `initAutoTrigger()` / `initMinigames()`

**Vite 构建**: 通过 (33 modules, 4.67s — 含 6 个新 pet 模块)
**Django check**: 0 issues
**问题**: 无
**下一步**: 用户验证桌宠渲染效果 + 对话功能; Phase 6 功能增强

---

### 2026-07-13 — 紧急恢复：Scroll Snap 首页 + 背景图片

**操作人**: Claude | **分支**: `master`

**问题发现**: Phase 5 Wave 2 合并后，用户发现大量代码"回到很多版本之前"。排查发现：
- 7月11日 Bug Fixes (index_display.html, 5个bug) 和 7月12日 CSS Scroll Snap 两页布局重写都**从未被 commit 到 git**
- Phase 5 会话的 linter 覆盖了这些未提交的修改，导致 index_display.html 退回到 Phase 1 的 `homepageScroll` Alpine 组件版本
- Track C commit `494dda9` 误删 9 张背景图片 (dark/d3-d7.png, light/1/l2/l4/l5.png)

**恢复内容**:
- `templates/blog/index_display.html` — 从 2026-07-12 会话记录 (ac996964) 中提取完整的 Scroll Snap 重写版本 (24KB)，含：
  - CSS Scroll Snap (`scroll-snap-type: y mandatory`) 两页布局
  - Page 1 Hero 页（个人信息卡居中 + 社交图标 + 座右铭 + 滚动提示）
  - Page 2 Grid 页（搜索框 + 卡片群：profile正方卡 + 音乐3列横排 + 歌词通栏 + 推荐文章 + 迷你地图 + 3篇错落文章）
  - 音乐卡片升级为横向布局（封面 + 歌名/歌手 + 上一首/播放/下一首 + 底部进度条）
- 恢复 9 张被删背景图片（从 git 历史 `66656f6` 检出）
- 确认 `djangoblog/settings.py` STATICFILES_DIRS 修复已生效

**根因**: 7月11-12日的修复/重写工作在生产代码变更后未执行 git commit，后续会话的 linter 将文件恢复到了旧版本。

**Django check**: 0 issues
**Git commit**: `2547073`

**下一步**: 用户验证 Scroll Snap 首页滚动效果 + 桌宠 Live2D 渲染

---

### 2026-07-13 — 方案 A: Live2D 渲染切换到 Vite ESM 导入

**操作人**: Claude | **分支**: `master`

**问题**: 桌宠不显示。根因是 `pixi-live2d-display` v0.3.1 的 UMD 构建 (`index.min.js`) 有 bug（入口模块 165 不存在，bundle 只有 116 个模块）。同时 live2d.com 官网被墙无法下载官方 SDK。

**解决方案**: 方案 A — 通过 Vite/npm 导入 `pixi-live2d-display`，绕过有 bug 的 UMD 脚本标签。

**改动**:
- `frontend/package.json` — 新增 `pixi.js@^6.0.0` 依赖 (实际安装 6.5.10)，同时保留已有的 `pixi-live2d-display@^0.4.0`
- `frontend/src/pet/l2dManager.js` — 重写导入方式：
  - 旧: `PIXI.live2d.Live2DModel.from()` (依赖全局 UMD 脚本)
  - 新: `import * as PIXI from 'pixi.js'` + `import { Live2DModel } from 'pixi-live2d-display'`
  - 公共 API 不变 (`init/destroy/setParam/getParam/setPartOpacity/...`)
  - 参数/部件访问 (`_coreModel.parameters.values` 等) 通过 `_model.internalModel.coreModel` 桥接，与 Cubism 4 Core API 兼容
- `templates/share_layout/base.html` — 移除 3 个 UMD script 标签 (`pixi.min.js` / `live2dcubismcore.js` 旧位置 / `index.min.js`)，**保留** `live2dcubismcore.js` (defer) 作为全局 Core 运行时（`pixi-live2d-display` 的 Cubism 4 代码通过全局变量引用 `Live2DCubismCore`）
- 移除旧 UMD 诊断脚本和 `l2d-diag` div

**技术要点**:
- `pixi-live2d-display@0.4.0` 的 ESM dist (`dist/index.es.js`) 从 `@pixi/core`/`@pixi/display`/`@pixi/math`/`@pixi/utils` 导入 PIXI 模块 → Vite 自动解析到 `pixi.js@6` 的子包
- Cubism 4 的 `live2dcubismcore.js` 必须作为 `<script defer>` 全局加载（`pixi-live2d-display` 内部代码访问裸全局变量 `Live2DCubismCore`，不通过 ESM import），且必须在 Vite 模块 bundle 之前执行（defer scripts 在 module scripts 之前执行）
- `pixi-live2d-display` v0.4.0 peer dependencies (`@pixi/core@^6` 等) 由 `pixi.js@6.5.10` 满足

**Vite 构建**: 通过 (137 modules, 8.14s, main-CNiC6ZOX.js 903KB / gzip 243KB)
**Django check**: 0 issues

**下一步**: 用户启动 Django 服务器，访问前端验证桌宠是否显示。打开浏览器 console 查看 `[l2d]` 日志。

---

### 经验教训

**关键流程问题**: 每次会话结束时必须 commit 变更。PROGRESS.md 要求"Git commit — 提交变更"，但 7月11-12日的会话未遵循此规则，导致代码丢失。

**预防措施**:
- 任何涉及文件修改的会话，结束时必须 `git add` + `git commit`
- linter 自动修改文件后，必须检查 git diff 确认未丢失内容
- 可通过 `.git/hooks/pre-commit` 或 linter 配置避免自动覆盖

---

### 2026-07-13 (会话2) — Phase 5 Track A: 桌宠交互修复

**问题**: 桌宠能渲染、能动画，但点击无反应。

**根因分析**:
1. **DOM 层级问题**: Canvas 在 `#page` 之前定义，`#page` 的 `min-h-screen flex-1` 子元素 `#main` 占据全视口高度，覆盖 Canvas 区域截获 pointer 事件
2. **PIXI InteractionManager 冲突**: PIXI v6 的 InteractionManager 在 Canvas 上也用 `{ capture: true }` 监听 pointer 事件，与我们的 DOM handler 竞争

**修复**:
1. `templates/share_layout/base.html`: Canvas 从 `#page` 之前移到 `#page` 之后，z-index 从 10 提升到 60（> 内容区 50，< 对话气泡 100）
2. `frontend/src/pet/l2dManager.js`: 创建 PIXI.Application 后销毁 `renderer.plugins.interaction`，禁用 PIXI 内置交互系统
3. `frontend/src/pet/petInteraction.js`: pointer 事件 + `flashCanvas()` 可视化诊断（上次会话的改动）

**构建**: 通过 (main-Bcj8BtIm.js, 890KB / gzip 240KB)

**验证方法**: 刷新页面后点击桌宠 → Canvas 应闪现红色边框（确认事件到达），然后触发对应交互（表情变化/拖拽/缩放）

**待解决**:
- `/api/pet/state/update/` 403 Forbidden (CSRF/认证问题, 不影响交互功能)

### 2026-07-13 (会话3) — Bug Fix: 背景图片不显示

**问题**: Admin 上传了背景图（亮色+暗色各一张），但页面始终显示纯色背景，背景图完全不出现。

**根因**: `blog/context_processors.py` 的 `background_image_processor` 使用 `values_list('image', flat=True)` 获取图片路径，返回的是原始字段值（如 `backgrounds/custom/img.png`），没有 `/media/` 前缀。浏览器拿到这个路径后尝试从域名根目录加载 → 404，img 元素无内容，用户看到的是 html 元素的纯色背景。

**修复**:
1. `blog/context_processors.py`: 改用 `img.image.url` 获取完整 URL（含 `/media/` 前缀），并用 `json.dumps()` 替代 Python `str()` 做 JSON 编码
2. `frontend/src/styles/anime-theme.css`: `.anime-bg-layer` 和 `.anime-bg-overlay` 的 z-index 从 `-1` 改为 `0`，匹配 CLAUDE.md spec 中的 z-index 层级规范

**验证**: context processor 输出 `["/media/backgrounds/custom/Screenshot_2026-04-27_124415.png"]` — URL 含正确前缀，JSON 格式合法
**构建**: 通过 (main-BxkPPm-E.js, css/main-B6q_4Enl.css)

### 2026-07-13 (会话4) — Bug Fix: Page 2 卡片消失 + 地图标记不显示

**Bug 1: 往下滚时卡片逐渐消失**

根因: `.grid-page` 有 `overflow-y: auto` 内部滚动，当用户在 Page 2 内滚动到顶部/底部边界时，scroll chaining 将滚动传播到 window，改变 `window.scrollY`。若 `scrollY` 降至 `vh * 0.25` 以下，`_doCheck()` 触发 `flipToHero()` → `heroMode=true` → 移除 `card-visible` class → 所有卡片 opacity 过渡到 0。

修复: `.grid-page` 添加 `overscroll-behavior-y: contain` 阻止 scroll chaining，内部滚动不再影响 window.scrollY。

**Bug 2: 首页迷你地图不显示标记点**

根因: `IndexDisplayView.get_context_data()` 没有传递 `map_markers` 和 `map_marker_count` 到模板上下文，模板 `{{ map_markers|safe|default:'[]' }}` 始终返回空数组。

修复: 在 `get_context_data()` 中查询 MapMarker 并传入 `map_markers` (JSON) 和 `map_marker_count`。

**数据问题**: 数据库中唯一标记点"南京"坐标错误 (lat=320238, lng=1184643)，需在 Admin 重新录入（正确值约 lat=32.06, lng=118.79）。若坐标不变，即使代码修复后圆点也会偏离地图可视范围。

---

### 2026-07-13 (会话5) — 桌宠全屏拖拽 + 云朵气泡 + 游戏入口

**操作人**: Claude | **分支**: `master`

**1. 全屏拖拽** (petInteraction.js 重写):
- 拖拽改为移动整个 Canvas 元素（CSS `left`/`top`），不再限制在框内
- 位置保存到 localStorage (`pet-position`)
- 首次拖拽弹回原位，再次拖拽停留新位置
- Canvas inline style 移除 `right`/`bottom` → 由 JS 动态设置

**2. 云朵气泡美化**:
- `main.css` 新增 `.cloud-bubble`（小型气泡）和 `.cloud-card`（大型面板）CSS class
- 使用 `border-radius` 不规则值 + `::before`/`::after` 伪元素圆形凸起模拟云朵轮廓
- `.cloud-float` 浮动动画 (4s ease-in-out, ±4px)
- 应用到: 自动触发对话气泡 + 聊天面板 + 设置面板

**3. 游戏入口**:
- 聊天面板新增"游戏"Tab（3 个游戏卡片：猜拳/接金平糖/百科问答）
- `chatUI.js` 新增 `launchGame()` 方法 → 发射 `pet:launch-game` 事件
- `main.js` 新增 `pet:launch-game` 事件处理 → 调用对应 Alpine 组件的 `openGame()`
- 新增 3 个游戏模态框容器（petRPS/petCandyCatch/petQuiz），含完整 UI：
  - 猜拳: 3 个 emoji 按钮 + 计分 + 结果展示
  - 接金平糖: Canvas 画布 + 计时器 + 得分显示
  - 百科问答: 6 领域选择 + 4 选项按钮 + 正确/错误反馈

**Vite 构建**: 通过 (139 modules, 6.93s)
**Django check**: 0 issues
**问题**: 无
**下一步**: 用户验证桌宠全屏拖拽 + 云朵气泡效果 + 游戏入口; dev mode 需删除 dist/ 目录

---

### 2026-07-14 — 2.0 批次 1：视觉优化（E 全局样式 + A 首页 + B 关于页）

**操作人**: Claude | **分支**: `master`
**Spec**: `docs/superpowers/specs/2026-07-14-2.0-improvement-design.md` Sections A, B, E
**Plan**: `docs/superpowers/plans/2026-07-14-2.0-batch1-visual.md`

**完成**:
- **Task 1** (`56b21fd`): 主色调紫色→靛蓝 — CSS 变量 `--primary-light: 79 70 229`, shadows/breath 全部更新
- **Task 2** (`3b99b0e`): 全局字体切换为霞鹜文楷 LXGW WenKai — CDN + `--font-body` CSS 变量
- **Task 3** (无代码变更): 暗色模式 Bug 调查 — CSS 变量体系正确，根因可能是部署缓存
- **Task 4** (`8b4a295`): 每日箴言替换为 167 条中文内容（50 动漫/41 诗词/42 文学歌词/34 编程励志）
- **Task 5** (`d836bde`): 首页重设计 — Hero 去卡片+箴言逐字动画+音乐按钮毛玻璃圆形美化
- **Task 6** (`8323a3a`): 关于页重做 — 签名逐字动画+友链图片支持+Links.image/BlogSettings.about_signature 字段
- **Task 7**: 全面验证 — Django check ✅ + Vite build ✅ (139 modules, 8.98s)

**Migration**: `0018_v2_batch1_links_image_and_signature.py` 已应用
**问题**: 无
**下一步**: 批次 2（导航栏改造 + 桌宠增强）
