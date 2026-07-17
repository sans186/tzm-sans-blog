# Phase 5：桌宠 AI 助手（Live2D 驱动）— 完整设计

> **状态**: 设计已确认，待实施
> **依赖**: Phase 1-4
> **新模型**: PetState
> **新第三方库**: Live2D Cubism SDK for Web (Core WASM + Framework)

---

## 一、Live2D 渲染

### 模型来源

从 `洛茜桌宠/洛茜桌宠【请看下面的说明，使用Word打开】/img/standard/cat_model/` 复制 5 个文件到 `static/pet/model/`：

| 文件 | 说明 |
|------|------|
| `cat.moc3` | 模型网格数据 (~200KB) |
| `cat.model3.json` | 模型入口定义 |
| `cat.physics3.json` | 头发/耳朵物理模拟参数 |
| `cat.cdi3.json` | 参数中文显示名 + Parts 定义 |
| `cat.4096/texture_00.png` | 纹理贴图 (4096px, ~2.4MB) |

### 渲染方案

- Cubism SDK for Web 渲染到 `<canvas id="l2d-canvas">`
- Canvas 固定定位在 `base.html`，z-index: 10
- 不受 HTMX swap 影响
- Live2D Core 库以 `<script>` 标签在 Vite 之前加载
- SDK 自带：呼吸动画、眨眼、头部跟踪鼠标、头发/耳朵物理摆动

### z-index 层级

```
0     ← 背景层
1     ← 特效 Canvas (sakura/weather/meteor)
2     ← 呼吸灯
10    ← 桌宠 Canvas (#l2d-canvas)
40    ← 导航栏
50    ← 内容区卡片
100   ← 对话气泡 + 聊天面板
```

---

## 二、表情系统

### 部件切换（显示/隐藏）

模型内置表情和道具部件，通过设置 Part opacity 切换：

| Part ID | 名称 | 用途 |
|---------|------|------|
| Part4 | 生气 | 生气标记 |
| Part6 | 星星眼 | 开心/彩蛋特效 |
| Part5 | 无语 | 无语符号 |
| Part3 | 报纸 | 读报纸道具 |
| Part8 | 摸摸 | 摸头手势（长按反馈） |
| Part7 | 墨镜 | 墨镜装饰 |
| Part9 | 黑框 | 黑框眼镜 |

### 参数插值（连续值）

| 参数 | 效果 | 范围 |
|------|------|------|
| `ParamEyeLSmile` / `ParamEyeRSmile` | 笑眼弯度 | 0→1 |
| `ParamMouthForm` | 嘴型（微笑↔撇嘴） | -1→1 |
| `ParamMouthOpen` | 嘴开合（说话/惊讶） | 0→1 |
| `ParamBrowLY` / `ParamBrowRY` | 眉毛高度 | -1→1 |
| `ParamBrowLForm` / `ParamBrowRForm` | 眉毛变形 | 0→1 |
| `ParamEyeLOpen` / `ParamEyeROpen` | 眼睛开合 | 0→1 |
| `ParamExpressionX1` / `ParamExpressionX2` | 生气强度 | 0→1 |

### 预设表情映射

| 表情名 | 实现方式 |
|--------|---------|
| 微笑 | EyeSmile↑ + MouthForm↑ |
| 开心 | EyeSmile↑ + MouthForm↑ + Part6（星星眼） |
| 生气 | Part4 显示 + ExpressionX1↑ + BrowForm↑ |
| 委屈 | MouthForm↓ + BrowRY↓ + EyeSmile↓ |
| 惊讶 | MouthOpen↑ + EyeOpen↑ |
| 无语 | Part5 显示 |
| 害羞 | Part8 显示 + 脸颊参数（如有） |

---

## 三、交互行为

| 交互 | 触发 | 反馈 |
|------|------|------|
| 待机 | 无操作 | 呼吸 + 眨眼 + 视线跟踪鼠标 |
| 单击 (1次) | click | 弹跳 + 随机表情（微笑/眯眼/歪头） |
| 单击 (2次) | 连续 click | 弹跳 + 不同表情 |
| 单击 (3次) | 连续 click | 假装生气气泡 + Part4：「喂喂喂！不要一直戳我啦！」 |
| 单击 (4次) | 连续 click | 继续生气：「还戳！你是小孩子吗！」 |
| 单击 (5次+) | 连续 click | 无语（Part5）：「…………」 |
| 双击 | dblclick | 打开对话气泡面板，打招呼（LLM，首次免费） |
| 长按 | mousedown >1s | 脸红 + Part8：「唔…别摸那里啦！好痒…」 |
| 拖拽 (第1次) | drag | 弹回原位：「嘿！想把我挪走？我才不会离开这里呢～」 |
| 拖拽 (第2次+) | drag | 停留在新位置：「好吧好吧，这里也不错～」 |
| 滚轮 | wheel | 缩放 0.7× ~ 1.3× |

---

## 四、小游戏

全部默认解锁，不需要等级。不考虑移动端。

### 猜拳（运气对抗）

- 3 局 2 胜，用户点石头/剪刀/布，AI 随机出
- 赢 +3 exp，输 +1 exp
- 日上限：赢 30 exp（10次），输 15 exp（15次）
- 不消耗 Token
- 回合制，不暂停事件

### 接金平糖（实时操作）

- 30 秒限时，屏幕上方掉落糖，左右移动接
- 每接1颗 +2 exp，满10颗额外 +5 exp
- 日上限：接糖 40 exp（20颗），奖励 15 exp（3次）
- 不消耗 Token
- **游戏期间暂停所有自动触发事件**

### 百科问答（LLM 出题）

- 用户选择领域（历史/地理/政治/体育等），LLM 生成选择题（4选项）
- 领域偏好持久化到 PetState
- 答对 +5 exp，答错 +1 exp
- 日上限：对 30 exp（6题），错 10 exp（10题）
- 消耗 Token（每次 ~300 token，含出题+判定）
- 回合制，不暂停事件

---

## 五、对话系统

### 打开方式

- 双击桌宠 → 打开对话气泡面板
- 对话面板在 Canvas 旁边，毛玻璃风格

### 角色人设

```
你是在「{blog_name}」博客生活的桌宠角色「洛茜」。
性别: 女 | 性格: 活泼可爱、有点傲娇、喜欢和访客聊天
回答控制在 1~3 句话，用日系语气
不知道的事情诚实说不知道，不要编造
```

### 流式返回

```
前端 fetch POST → Django PetChatView
  → 构建 System Prompt + 消息历史 + 记忆（如开启）
  → LLM API (stream: true)
  → SSE 逐 chunk 返回
  → 前端打字机效果逐字显示
```

### 记忆功能

- 对话面板底部「🧠 记住我」开关，用户自行操作
- 默认关闭
- 压缩格式（~200 字符）：`称呼:小明 | 偏好:历史 | 城市:北京 | 兴趣:二战`
- 仅登录用户可用，存入 PetState.memory (JSON)
- 关闭后保留记忆但不注入 System Prompt
- 关闭浏览器后未登录访客遗忘

### 文章推荐（自动触发用）

- 不调 LLM，前端从 `/api/articles/meta/` 随机选一篇
- 填入固定模板：「说起来…你读过《XXX》吗？」

---

## 六、Token 限额系统

### 公式

```
每日Token = 基础额度 + (等级 - 1) × 等级加成
受硬上限约束
```

### 站长可配参数（Admin）

| 参数 | 默认值 | 说明 |
|------|--------|------|
| `daily_token_base` | 5000 | Lv1 用户日额度 |
| `daily_token_per_level` | 500 | 每级加成 |
| `daily_token_cap` | 20000 | 绝对上限 |

### 实际效果（默认值）

| 等级 | 日 Token | 大概能聊 |
|------|---------|---------|
| Lv1 | 5,000 | 10~25 条 |
| Lv3 | 6,000 | 12~30 条 |
| Lv5 | 7,000 | 15~35 条 |
| Lv10 | 9,500 | 20~50 条 |
| Lv20 | 14,500 | 30~70 条 |
| Lv31+ | 20,000 (触顶) | 40~100 条 |

### Token 消耗点

| 行为 | 谁出 Token |
|------|-----------|
| 用户主动聊天 | 用户配额 |
| 百科问答（出题+判定） | 用户配额 |
| 每日首次打招呼（双击） | 站长配额（免费） |
| 所有自动触发语句 | 不消耗（预设文本） |

### 规则

- 登录用户才能做消耗 Token 的行为
- 每次 LLM 请求前检查额度，返回实际消耗量并累加
- 跨天自动重置（日期比对）
- 未登录使用 Token 功能 → 气泡提示登录

---

## 七、养成体系

### 等级公式

```
level = floor(sqrt(exp / 10)) + 1
```

### 等级阶梯

| Lv | 需累计经验 | 大概 |
|----|----------|------|
| Lv1 | 0 | 初始 |
| Lv2 | 10 | 聊几句 |
| Lv3 | 40 | 玩几局猜拳 |
| Lv5 | 160 | 活跃 3~5 天 |
| Lv10 | 810 | 活跃 2~3 周 |
| Lv15 | 1960 | 忠实访客 |
| Lv20 | 3610 | 元老级 |
| Lv30 | 8410 | 传说级 |

### 经验获取

| 行为 | 单次 | 日上限 | 消耗 Token |
|------|------|--------|-----------|
| 猜拳 - 赢 | +3 exp | 30 (10次) | 否 |
| 猜拳 - 输 | +1 exp | 15 (15次) | 否 |
| 接金平糖 - 接糖 | +2 exp/颗 | 40 (20颗) | 否 |
| 接金平糖 - 满10奖励 | +5 exp | 15 (3次) | 否 |
| 百科问答 - 答对 | +5 exp | 30 (6题) | 是 |
| 百科问答 - 答错 | +1 exp | 10 (10题) | 是 |
| 聊天消息 | +1 exp | 20 (20条) | 是 |
| 每日首次访问 | +3 exp | 3 (1次) | 否 |

### 解锁机制

| 等级 | 解锁内容 |
|------|---------|
| Lv5 | 自定义配件搭配 |

> 注：小游戏不需要等级解锁，全部默认可用。

---

## 八、自定义配件

### 可切换部件

利用模型内置 Parts，无需新模型文件：

| Part | 名称 | 类型 |
|------|------|------|
| Part17 | 帽子 | 头饰 |
| Part18 | 帽子猫耳 | 头饰 |
| Part7 | 墨镜 | 眼镜 |
| Part9 | 黑框 | 眼镜 |
| Part16 | 头饰 | 头饰 |
| Part24 | 后头饰 | 头饰 |
| Part12 | 脖子挂饰 | 挂饰 |
| Part53 | 披风 | 服装 |

### 实现方式

- Lv5 解锁后在聊天面板中显示「配件」tab
- 用户勾选后实时切换 Part opacity（0↔1）
- 配置存入 PetState.accessories (JSON)

---

## 九、自动触发系统

### 分类

| 类别 | 条数 | 范围 |
|------|------|------|
| 时间相关 | 12 | 早中晚问候、停留时长 |
| 暗/亮色切换 | 4 | 按时间段不同语气 |
| 天气相关 | 6 | 需接入天气 API |
| 页面/内容 | 8 | 文章/相册/归档/关于页 |
| 交互行为 | 11 | 单击/双击/长按/拖拽/滚轮 |
| 音乐相关 | 5 | 播放/暂停/切歌/音量 |
| 节日/特殊日期 | 7 | 元旦/春节/中秋/国庆等 |
| 随机闲聊 | 11 | 5 分钟间隔 10% 概率触发 |
| 小游戏 | 5 | 输赢/对错反馈 |
| 特殊事件 | 5 | 外部链接/窗口变化/断网/秘籍 |
| 养成/等级 | 5 | 升级/里程碑/连续访问 |
| LLM 错误 | 3 | 超时/Token 用完/未登录 |

### 规则

- 全部为预设固定文本，不消耗 LLM Token
- 文章推荐随机从文章列表选取，不调 LLM
- 聊天面板打开时暂停所有自动触发
- 接金平糖游戏期间暂停所有自动触发
- 文章详情页不触发对话事件
- 触发条件检测间隔：5 分钟（页面切换/模式切换即时触发）
- 完整定义见 `桌宠的自动触发的功能.txt`（82 条已编号）

---

## 十、PetState 模型

```python
class PetState(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE)
    level = models.IntegerField(default=1)
    exp = models.IntegerField(default=0)
    
    # Token 配额
    daily_token_used = models.IntegerField(default=0)
    daily_token_date = models.DateField(null=True)
    
    # 游戏每日经验
    daily_exp_rock_paper_scissors = models.IntegerField(default=0)
    daily_exp_candy_catch = models.IntegerField(default=0)
    daily_exp_quiz = models.IntegerField(default=0)
    daily_exp_chat = models.IntegerField(default=0)
    daily_exp_date = models.DateField(null=True)
    
    # 记忆
    memory = models.JSONField(default=dict)  # {name, preferences, facts, topics}
    memory_enabled = models.BooleanField(default=False)
    
    # 配件
    accessories = models.JSONField(default=dict)  # {Part17: true, Part7: false, ...}
    
    # 偏好
    quiz_category = models.CharField(max_length=50, default='history')  # 百科问答领域
    
    # 统计
    consecutive_days = models.IntegerField(default=0)
    last_visit_date = models.DateField(null=True)
    total_conversations = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
```

---

## 十一、API 端点

| 端点 | 方法 | 说明 |
|------|------|------|
| `/api/pet/chat/` | POST | LLM 对话，SSE 流返回 |
| `/api/pet/state/` | GET | 读取当前用户 PetState |
| `/api/pet/state/update/` | POST | 更新 exp/level/配件/记忆/偏好 |
| `/api/pet/token-status/` | GET | 查询今日剩余 Token |
| `/api/articles/meta/` | GET | 文章列表（标题+标签，用于随机推荐） |

---

## 十二、文件分配

```
frontend/src/pet/
  l2dManager.js          ← [Track A] Live2D 模型加载+渲染循环
  petInteraction.js       ← [Track A] 交互事件（click/drag/wheel）
  expressionController.js ← [Track A] 表情系统（Part切换+参数插值）
  chatUI.js              ← [Track B] 对话气泡面板 (Alpine)
  chatService.js         ← [Track B] SSE 流式请求
  autoTrigger.js         ← [Track C] 自动触发引擎（时间/事件/概率）
  growthSystem.js        ← [Track C] 经验/等级/日上限管理
  minigames.js           ← [Track C] 猜拳+接金平糖+百科问答UI
  eventBus.js            ← [Wave 0] 事件总线

blog/
  pet_utils.py           ← [Track B] System Prompt 构建+记忆管理
  views.py               ← [Wave 0 + Track B] API 视图
  urls.py                ← [Wave 0] 路由
  models.py              ← [Wave 0] PetState 模型
  admin.py               ← [Track B] PetStateAdmin + Token 参数配置

templates/share_layout/
  base.html              ← [Wave 0] Canvas + Live2D Core script 桩

static/pet/
  model/                 ← [Wave 0] 5个模型文件
  lib/                   ← [Wave 0] Live2D Cubism SDK
```

---

## 十三、三轨并行分工

### Wave 0 — 基础设施 (1个会话 · master 分支)

- 下载 Live2D Cubism SDK → `static/pet/lib/`
- 复制模型资产 5 文件 → `static/pet/model/`
- 创建 PetState 模型 + makemigrations + migrate
- 预埋路由/视图桩
- 创建 eventBus.js
- base.html 插入 Canvas + Core script 桩
- main.js 插入 PHASE5_PET_INIT 桩

### Track A：Live2D 渲染 + 交互 + 表情（分支 `phase5-trackA`）

- l2dManager.js — 模型加载/渲染循环/destroy
- petInteraction.js — 点击/双击/长按/拖拽/滚轮
- expressionController.js — Part 切换 + 参数插值 + 预设表情
- 编辑 base.html PHASE5_CANVAS 区

### Track B：AI 对话 + Token 系统（分支 `phase5-trackB`）

- chatUI.js — 对话气泡面板（含记忆开关、配件 tab）
- chatService.js — SSE 流式请求
- pet_utils.py — System Prompt 构建 + 记忆管理
- views.py — PetChatView + PetStateView + TokenStatusView
- admin.py — PetStateAdmin + Token 参数配置
- 不编辑 Track A/C 的文件

### Track C：养成 + 小游戏 + 自动触发（分支 `phase5-trackC`）

- autoTrigger.js — 82 条自动触发引擎
- growthSystem.js — 经验/等级/日上限
- minigames.js — 猜拳 + 接金平糖 + 百科问答 UI
- 不编辑 Track A/B 的文件

### Wave 2 — 合并 + 集成测试 (1个会话 · master 分支)

- 依次 merge A → B → C
- 模型加载：Canvas 渲染/FPS
- 交互全路径测试
- 对话流式测试
- 养成 exp→level up 测试
- 自动触发不冲突测试
- z-index 层级验证
