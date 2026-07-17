# 桌宠去除游戏 + 升级方案重构

日期: 2026-07-15
状态: approved

## 背景

桌宠的三个小游戏（猜拳、接金平糖、百科问答）bug 太多，决定去除。需要重新设计升级方案，补偿经验缺口。

## 删除清单

### 文件
- `frontend/src/pet/minigames.js` — 整文件删除（~650行）
- `frontend/src/main.js` — 移除 `initMinigames()` 调用和 `pet:launch-game` 事件桥接

### DOM（`templates/share_layout/base.html`）
- 猜拳模态框 `[x-data="petRPS"]`（~50行）
- 接金平糖模态框 `[x-data="petCandyCatch"]`（~50行）
- 百科问答模态框 `[x-data="petQuiz"]`（~70行）

### 聊天面板
- 移除「游戏」标签页按钮
- `chatUI.js` 移除 `launchGame()` 方法和相关事件发射
- `activeTab` 只保留 `'chat'` 和 `'accessories'`

### 自动触发引擎（`frontend/src/pet/autoTrigger.js`）
- 移除游戏相关触发规则（`pet:game-active` 等）
- 移除游戏结果相关的气泡文本

### 成长系统（`frontend/src/pet/growthSystem.js`）
- 移除 `DAILY_CAPS` 中游戏相关上限（rps_win, rps_lose, candy, candy_bonus, quiz_correct, quiz_wrong）
- 移除 Lv.3/Lv.10 特殊消息

## 经验值重新设计

| 来源 | 原值 | 新值 | 日上限 |
|------|------|------|--------|
| 聊天 | +1/条 | +5/条 | 50/天 |
| 每日登录 | +3/次 | +20/次 | 一次性 |

日合计上限：约 70 exp（原 ~23 + 游戏部分）

## 升级公式（不变）

`level = floor(sqrt(exp / 10)) + 1`

## 升级节奏

| 等级 | 所需经验 | 预计天数 |
|------|----------|----------|
| Lv.2 | 10 | 1天 |
| Lv.3 | 40 | 1天 |
| Lv.5 | 160 | ~3天 |
| Lv.10 | 810 | ~12天 |
| Lv.15 | 1960 | ~28天 |
| Lv.20 | 3610 | ~52天 |

## Token配额（不变）

由 `BlogSettings` 管理：
- `daily_token_base` = 5000
- `daily_token_per_level` = 500
- `daily_token_cap` = 20000
- 公式: `min(base + (level - 1) * per_level, cap)`

| 等级 | 日Token | 等效对话数（~125 token/条） |
|------|---------|---------------------------|
| Lv.1 | 5,000 | ~40条 |
| Lv.5 | 7,000 | ~56条 |
| Lv.10 | 9,500 | ~76条 |
| Lv.20 | 14,500 | ~116条 |

## 升级事件

- Lv.5 → 解锁配件标签页（保留）
- 每级 → 通用升级气泡：「升级啦！Lv.X」（保留）
- 移除 Lv.3/Lv.10 特殊消息

## 数据库

`PetState` 模型中游戏相关字段保留不删（`daily_exp_rock_paper_scissors` 等），避免迁移复杂性。代码中不再写入这些字段。

## 涉及文件

| 操作 | 文件 |
|------|------|
| 删除 | `frontend/src/pet/minigames.js` |
| 编辑 | `frontend/src/main.js` |
| 编辑 | `frontend/src/pet/chatUI.js` |
| 编辑 | `frontend/src/pet/growthSystem.js` |
| 编辑 | `frontend/src/pet/autoTrigger.js` |
| 编辑 | `templates/share_layout/base.html` |
