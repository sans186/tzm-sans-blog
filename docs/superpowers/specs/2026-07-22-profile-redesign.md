# 用户个人中心重设计

## 目标

重新设计用户个人中心页面（`/profile/`），移除后台管理入口，展示桌宠等级信息和用户活跃数据。

## 现状

- 视图：`accounts/views.py` - `ProfileView`，仅传递 `profile_user` 和 `article_count`
- 模板：`templates/account/profile.html`，仅显示用户名、邮箱、文章数、注册日期、后台管理链接
- 桌宠数据存在 `PetState` 模型，但与个人中心完全无关
- 无用户活跃统计 API

## 设计

### 整体布局：侧边栏 + 主内容区

```
┌──────────────────────────────────────────────────┐
│                   导航栏 (已有)                    │
├──────────┬───────────────────────────────────────┤
│          │                                       │
│  用户头像 │  ┌─────────┐ ┌─────────┐ ┌─────────┐ │
│  (首字母) │  │ 连续访问  │ │ 桌宠对话  │ │ 文章贡献  │ │
│          │  │ 12天    │ │ 42次    │ │ 8篇     │ │
│  用户名   │  │         │ │         │ │ 1.2k阅读 │ │
│  xxx@..  │  └─────────┘ └─────────┘ └─────────┘ │
│          │                                       │
│  桌宠等级  │  ┌──────────────────────────────────┐ │
│  Lv.5    │  │ 今日Token用量                      │ │
│  ████░░  │  │ ████████░░░░  3,200 / 5,500       │ │
│          │  │ 剩余: 2,300                        │ │
│          │  └──────────────────────────────────┘ │
│  退出登录  │                                       │
│          │                                       │
└──────────┴───────────────────────────────────────┘
```

- 侧边栏 ~240px 宽，主区域 flex-1
- 侧边栏 sticky 定位，top 为导航栏高度
- 延续二次元视觉风格，与 nav_anime.html 一致的柔和色彩和圆角

### 侧边栏

| 区域 | 内容 | 来源 |
|------|------|------|
| 头像 | 首字母渐变圆，直径80px，与导航栏头像逻辑一致 | `profile_user.username` / `nickname` |
| 身份信息 | 昵称（优先）或用户名 + 邮箱（小字灰色） | `profile_user.nickname` / `username` / `email` |
| 等级徽章 | 圆角矩形卡片，主题色背景，大字显示 Lv.X + 经验进度条 + 当前经验/升级所需经验 | `pet_state.level` / `pet_state.exp` |
| 退出按钮 | 退出登录按钮，红色/警告色 | Django logout URL |

等级计算（已有公式）：
- 当前等级：`level = floor(sqrt(exp / 10)) + 1`
- 升级所需经验：`(level)² * 10`，距离下一级还需 `(level)² * 10 - current_exp`

### 主区域 - 卡片网格

**第一行 — 三列等宽卡片：**

| 卡片 | 数据 | 说明 | 来源 |
|------|------|------|------|
| 连续访问天数 | 大数字 + "天" 单位 | 副标题"最近访问: YYYY-MM-DD" | `pet_state.consecutive_days` / `last_visit_date` |
| 桌宠对话 | 大数字 + "次" 单位 | 副标题"总对话轮次" | `pet_state.total_conversations` |
| 文章贡献 | 大数字 "篇" · "评" · "阅读" | 副标题"N 总阅读量" | `article_count` + `total_comments` + `total_views`（所有文章 views 之和） |

**第二行 — 宽卡片：**

| 卡片 | 数据 | 说明 | 来源 |
|------|------|------|------|
| 今日Token用量 | 进度条 + 已用/总额 | 副标题"剩余: N" | `pet_state.daily_token_used` + 额度计算 (`daily_token_base + level * daily_token_per_level`, 上限 `daily_token_cap`) |

### 数据传递

在 `ProfileView.get()` 中新增：

1. 查询 `PetState`（通过 `request.user.petstate`，如不存在则用默认值）
2. 计算 `total_views`（`Article.objects.filter(author=user).aggregate(Sum('views'))`）
3. 计算 `total_comments`（用户发表的评论数）
4. 计算 Token 上限（`daily_token_base + level * daily_token_per_level`，上限 `daily_token_cap`）
5. 计算升级所需经验

所有数据在 Django 模板中渲染，不新增 API。

### 移除内容

- 移除"进入后台管理"按钮
- 移除注册日期展示（信息价值低，由连续访问天数替代）

### 技术要点

- 不新增数据库模型
- 不新增 URL 路由（`/profile/` 已有）
- 不新增 API 端点
- 不引入新的 JS 依赖
- 纯 Django 模板渲染 + Tailwind CSS
- 响应式：移动端侧边栏收起到顶部，主区域全宽堆叠

## 涉及文件

| 文件 | 变更 |
|------|------|
| `accounts/views.py` | `ProfileView.get()` — 新增 PetState、views、comments 查询 |
| `templates/account/profile.html` | 完全重写模板 |
| `accounts/models.py` | 无需修改 |

## 不涉及

- 不添加 avatar 上传功能（保持与导航栏一致的首字母渐变圆）
- 不添加用户资料编辑功能
- 不添加游戏相关统计（已移除游戏功能）