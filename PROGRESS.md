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

> **目标**: 集成洛茜 Live2D 模型 + LLM 对话 + 养成体系 + 小游戏  
> **依赖**: Phase 1-4 完成（需要首页、文章、相册、地图数据）  
> **新模型**: PetState  
> **新第三方库**: Live2D Cubism SDK for Web (Core WASM + Framework)  
> **模型资产**: 来自 `洛茜桌宠/standard/cat_model/` 的 Cubism 3 模型 (5个文件)

### 关键设计决策

1. **只使用 standard 模型** — `keyboard/` 和 `gamepad/` 目录是桌面程序的键盘/手柄可视化叠加层，Web 版不需要。还有 `standard/` 下的 arm.png、mouse*.png、hand/*.png 等也是 Bongo Cat UI 叠加层，同样忽略。

2. **Live2D WebGL 渲染** — 用 Cubism SDK for Web 渲染到 `<canvas>`，不用 GIF/CSS sprite。SDK 自带呼吸动画、眨眼、鼠标视线跟踪、物理模拟（头发摆动）。

3. **表情和动作来源**：
   - SDK 内置：呼吸 (ParamBreath)、眨眼 (ParamEyeLOpen/R)、头部跟踪鼠标 (ParamAngleX/Y/Z)、头发物理 (.physics3.json)
   - 我们的代码操控：嘴型 (ParamMouthForm/OpenY)、眉毛 (ParamBrowLY/LForm)、身体角度 (ParamBodyAngleX/Y/Z) 实现表情切换
   - 不依赖 .motion3.json 文件 — standard 模型本身就没有，所有动态效果通过参数插值实现

4. **LLM 大脑** — Django 后端代理到 LLM API (Claude/OpenAI)，SSE 流式返回。前端通过 EventSource 接收并逐字显示到对话气泡。

5. **Canvas 在 base.html** — `<canvas id="l2d-canvas">` 固定定位，z-index 在特效层之上、导航栏之下，不受 HTMX swap 影响。Live2D Core 库以 `<script>` 标签在 Vite 之前加载。

6. **阅读模式** — 与 Phase 1 特效规则一致：文章详情页仅显示桌宠（无对话触发），保持阅读专注。

### 模型资产清单

从 `洛茜桌宠/` 复制到 `static/pet/model/`：

| 源路径 | 目标路径 | 说明 |
|--------|---------|------|
| `standard/cat_model/cat.moc3` | `cat.moc3` | 模型网格数据 (~200KB) |
| `standard/cat_model/cat.model3.json` | `cat.model3.json` | 模型入口定义，引用其他文件 |
| `standard/cat_model/cat.physics3.json` | `cat.physics3.json` | 头发/衣物物理模拟参数 |
| `standard/cat_model/cat.cdi3.json` | `cat.cdi3.json` | 参数中文显示名 |
| `standard/cat_model/cat.4096/texture_00.png` | `texture_00.png` | 纹理贴图 (2.4MB, 4096px) |

### 角色参数速查

从 `cat.cdi3.json` 提取的关键可操控参数：

| 参数 ID | 中文名 | 用途 |
|---------|--------|------|
| `ParamEyeLOpen` / `ParamEyeROpen` | 左眼/右眼 开合 | 眨眼、眯眼、惊讶瞪眼 |
| `ParamEyeBallX` / `ParamEyeBallY` | 眼球 X/Y | SDK 自动跟踪鼠标 |
| `ParamBrowLX` / `ParamBrowLY` | 左眉 角度/高度 | 疑惑、生气、委屈 |
| `ParamMouthForm` | 嘴型 | 微笑/撇嘴 |
| `ParamMouthOpenY` | 嘴开合 | 说话口型、惊讶张嘴 |
| `ParamBreath` | 身体呼吸-循环 | SDK 自动正弦波驱动 |
| `ParamAngleX/Y/Z` | 头部-X/Y/Z | SDK 自动跟踪鼠标 |
| `ParamBodyAngleX/Y/Z` | 身体-X/Y/Z | 物理模拟驱动 |
| `ParamBodyBreath` | 身体呼吸 | 身体起伏 |

### 交互模式设计

| 交互 | 触发条件 | 反馈 |
|------|---------|------|
| 待机 | 无操作 | SDK 呼吸 + 眨眼 + 视线跟踪鼠标 |
| 悬停 | 鼠标移入 Canvas | 视线锁定光标、偶尔歪头 |
| 轻点 | 单击 | 弹跳动画 (scale 1→0.95→1.05→1) + 随机表情 (微笑/眯眼) |
| 双击 | 快速双击 | 打开对话气泡 + 打招呼 |
| 拖拽 | mousedown + mousemove | 跟随光标移动，松手后弹性回原位 |
| 滚轮 | 在 Canvas 上滚轮 | 缩放 (0.7× ~ 1.3×) |
| 长按 | 按住 > 1s | 角色脸红 + "唔...别摸那里啦！" |

### LLM 对话设计

```
System Prompt 结构:
  你是在「{blog_name}」博客生活的桌宠角色「洛茜」。
  性别: 女 | 性格: 活泼可爱、有点傲娇、喜欢和访客聊天
  你的知识范围: 博客文章标题/标签/发布时间/分类
  当前时间: {now} | 当前模式: {亮色/暗色}
  访客来自: {referrer} | 停留时长: {duration}
  行为规则:
    - 首次访问 (< 30s): 打招呼自我介绍 (2-3句话)
    - 空闲 > 5min: 随机推荐一篇文章
    - 暗色模式切换: 天黑了提醒休息
    - 被连续点击 3 次: 假装生气 (但给推荐)
    - 回答控制在 1~3 句话，用日系语气
    - 不知道的事情诚实说不知道，不要编造

LLM 调用方式:
  前端 fetch → Django PetChatView → 构建消息列表 (+ system prompt)
    → Claude/OpenAI API (stream: true)
    → SSE 逐 chunk 返回 → 气泡打字机效果
```

### Wave 0 — 基础设施 (1个会话 · master 分支)

| 任务 | 产出 |
|------|------|
| 手动下载 Live2D Cubism SDK for Web | Core + Framework → `static/pet/lib/` (需到 Live2D 官网同意协议后下载) |
| 复制模型资产 | 5 个文件 → `static/pet/model/` |
| 创建 PetState 模型 | `blog/models.py`: user FK, level (默认1), exp (默认0), unlocked_abilities (JSON list), last_interaction (datetime) |
| 定义 JS 事件总线接口 | `frontend/src/pet/eventBus.js` — pet:click, pet:drag, pet:speak, pet:expression, pet:levelup, pet:chat-open, pet:chat-close |
| 定义 AI 消息协议 | 请求: `{message, history[], context{page,theme,time}}` / 响应: SSE `{type: "token"|"done"|"error", content}` |
| 在 `base.html` 预埋 | `<!-- [PHASE5_CANVAS] -->` + Live2D Core `<script>` 加载 |
| 在 `main.js` 预埋 | `// [PHASE5_PET_INIT]` — import + init 桩 |
| 在 `urls.py` 预埋 | `/api/pet/chat/`, `/api/pet/state/`, `/api/pet/state/update/` |
| 在 `views.py` 预埋 | `PetChatView`, `PetStateView`, `PetStateUpdateView` |
| `makemigrations && migrate` | PetState 表就绪 |

**提交**: `[Phase5-Wave0] Live2D SDK + 模型资产 + 桩代码`

### Wave 1 — 三轨并行

#### Track A：Live2D 渲染 + 交互层（分支 `phase5-trackA`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `frontend/src/pet/l2dManager.js` | **新建** | Live2D 生命周期管理: 加载模型→注册到 Framework→requestAnimationFrame 循环→destroy。导出 `init(options)`, `destroy()`, `setExpression(params)`, `setPosition(x,y)`, `setScale(s)` |
| `frontend/src/pet/petInteraction.js` | **新建** | 事件绑定: click→表情反馈, dblclick→打开对话, mousedown+mousemove→拖拽, wheel→缩放, longpress→害羞反应。导出 `init()`, `destroy()` |
| `frontend/src/pet/speechBubble.js` | **新建** | Alpine 数据组件: `{ visible, messages[], inputText, sendMessage(), close() }`。气泡定位在 Canvas 旁边，打字机效果逐字显示 |
| `templates/share_layout/base.html` | 编辑 `[PHASE5_CANVAS]` | 插入 `<canvas id="l2d-canvas">` + `<script src="{% static 'pet/lib/live2dcubismcore.min.js' %}">` |
| `static/pet/model/` | **已有(从Wave0)** | 5 个模型文件 |
| `static/pet/lib/` | **已有(从Wave0)** | Live2D Core + Framework 库文件 |

#### Track B：AI 对话引擎（分支 `phase5-trackB`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `frontend/src/pet/chatUI.js` | **新建** | 聊天面板 Alpine 组件: 消息列表 (用户+AI 气泡), 输入框, 发送按钮, 打字机动画。emit `pet:chat-open` / `pet:chat-close` 通知交互层暂停/恢复 |
| `frontend/src/pet/chatService.js` | **新建** | `sendMessage(msg, history)` → fetch POST → SSE ReadableStream 解析 → 逐 token 回调。超时 30s, 重试 1 次 |
| `frontend/src/pet/recommendEngine.js` | **新建** | 从 `/api/articles/meta/` 获取文章列表, 根据标签/分类匹配用户兴趣, 随机推荐 1 篇 |
| `blog/views.py` | 编辑 | `PetChatView`: 构建 system prompt (含博客信息+时间+上下文) → 调用 LLM API → SSE 流返回 |
| `blog/pet_utils.py` | **新建** | `build_system_prompt()`, `get_article_context()`, `faq_match()` — FAQ 关键词匹配快速回复 |

#### Track C：养成 + 小游戏（分支 `phase5-trackC`）

| 文件 | 操作 | 说明 |
|------|------|------|
| `frontend/src/pet/growthSystem.js` | **新建** | 经验规则: 对话+1exp/条, 游戏+5exp/局, 每日首次访问+3exp。等级公式: `level = floor(sqrt(exp/10)) + 1`。解锁: Lv3 解锁小游戏, Lv5 解锁自定义皮肤。emit `pet:levelup` |
| `frontend/src/pet/emotionalTrigger.js` | **新建** | 定时检查: (1) 停留 > 5min → 随机闲聊 (2) 暗色模式切换 → 天黑了 (3) 特定时间段 (22:00-06:00) → 深夜模式 (4) 页面从隐藏恢复 → 欢迎回来 |
| `frontend/src/pet/minigames.js` | **新建** | 猜拳游戏: 3 局 2 胜, 用户点石头/剪刀/布 → AI 随机 → 判定。赢+5exp, 输+1exp。猜数字: 1-100, AI 出题, 用户 7 次内猜中+5exp |
| `blog/views.py` | 编辑 | `PetStateView` (GET 读取养成状态), `PetStateUpdateView` (POST 更新 exp/level/unlocked) |
| `blog/models.py` | 编辑 | PetState 模型完善 (来自 Wave 0, 如有调整) |

### Wave 2 — 合并 + 集成测试 (1个会话 · master 分支)

- 依次 merge A → B → C
- 模型加载测试: Canvas 渲染是否正常、FPS 是否稳定在 60
- 交互测试: 点击/拖拽/双击/滚轮/长按全路径
- 对话测试: LLM 请求→流式返回→气泡打字机→关闭
- 养成测试: exp 累加→level up 事件→解锁触发
- 移动端测试: touch 事件替代 mouse 事件
- z-index 层级验证: 背景 < 特效 < 桌宠 < 导航 < 气泡
- 提交: `[Phase5] Live2D 桌宠 AI 助手完成`

### z-index 层级规范

```
层级  | 元素
------|--------------------
0     | 背景层 (background.js)
1     | 特效 Canvas (sakura/weather/meteor)
2     | 呼吸灯 (breath-light)
10    | 桌宠 Canvas (#l2d-canvas)   ← Phase 5 新增
40    | 导航栏 (nav)
50    | 内容区卡片 + 页面内容
100   | 对话气泡 + 聊天面板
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

- **Phase**: 3 — 音乐播放器 (Wave 2 合并完成)
- **下一步**: 用户验证 + Phase 4 地图打卡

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
