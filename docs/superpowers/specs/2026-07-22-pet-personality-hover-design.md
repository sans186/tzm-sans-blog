# 桌宠人设系统 + 悬浮触发 + 交互改造

日期: 2026-07-22
状态: approved

## 背景

桌宠目前只有单一性格（温柔邻家），所有触发语句硬编码在 `autoTrigger.js`。需要引入多人设系统，让用户可选不同性格，同时改进交互体验。

## 人设列表

| key | 名称 | 一句话特征 |
|-----|------|-----------|
| `default` | 洛茜 | 温柔邻家、元气活泼 |
| `tsundere` | 傲娇 | 口是心非、表面嫌弃实则关心 |
| `mesugaki` | 雌小鬼 | 小恶魔、喜欢捉弄挑衅 |
| `kuudere` | 三无 | 冷淡寡言、偶尔流露关心 |
| `airhead` | 天然呆 | 迷糊软萌、慢半拍 |
| `yandere` | 病娇 | 表面甜腻、暗藏执念 |

## 架构

### 新增文件

**`frontend/src/pet/personality.js`** — 人设定义 + 语句库

```js
// 结构
personalities = {
  default: {
    name: '洛茜',
    stylePrompt: '温柔邻家...', // 注入 LLM system prompt
    lines: {
      hover: ['...', '...'],
      morning: ['...'],
      // ... 覆盖全部触发场景
    }
  },
  // ...
}

// 公共 API
export function getCurrentPersonality()  // 从 localStorage 读取
export function setPersonality(key)      // 写入 localStorage + 触发更新事件
export function getLine(sceneKey)        // 取当前人设对应场景的随机一条语句
export function getStylePrompt()         // 取当前人设的 LLM stylePrompt
```

### 触发场景完整列表（82+1 条）

| 类别 | 场景 key | 数量 |
|------|----------|------|
| 时段问候 | `morning`, `noon`, `afternoon`, `evening`, `night`, `late_night` | 6 |
| 停留时长 | `idle_5m`, `idle_10m`, `idle_20m`, `idle_30m` | 4 |
| 页面可见性 | `away_short`, `away_long` | 2 |
| 主题切换 | `dark_night`, `dark_day`, `light_night`, `light_day` | 4 |
| 页面进入 | `article`, `gallery`, `archives`, `about`, `home` | 5 |
| 滚动到底 | `scrolled_bottom`, `long_article` | 2 |
| 点击 | `click_3`, `click_4`, `click_5plus` | 3 |
| 长按 | `longpress` | 1 |
| 拖拽 | `drag_first`, `drag_again` | 2 |
| 点赞/评论 | `like`, `comment` | 2 |
| 音乐 | `play`, `volume_high`, `pause`, `skip`, `end` | 5 |
| 节日 | `new_year`, `valentine`, `national_day`, `christmas` | 4 |
| 天气 | `rain`, `snow`, `meteor`, `sunny_summer`, `sunny_winter` | 5 |
| 随机闲聊 | `chatter_pool` (10条) | 10 |
| 引荐 | `referrer` | 1 |
| 窗口变化 | `resize` | 1 |
| 网络状态 | `offline`, `online` | 2 |
| Konami | `konami` | 1 |
| 等级 | `level_up`, `level_5` | 2 |
| 连续天数 | `consecutive_7days` | 1 |
| LLM错误 | `timeout`, `token_exhausted`, `not_logged_in` | 3 |
| 悬浮 | `hover` | 1 (新增) |

### 存储

- 当前人设 key: `localStorage` 键 `pet-personality`
- 切换入口：个人中心（正在开发），临时在 `petSettings.js` 右键面板加下拉选择器

### 影响面

| 文件 | 操作 | 说明 |
|------|------|------|
| `frontend/src/pet/personality.js` | 新建 | 人设定义 + 语句库 |
| `scripts/generate-personality-lines.js` | 新建 | 智谱 API 批量生成脚本（一次性） |
| `frontend/src/pet/autoTrigger.js` | 重写 | 所有 bubble() 收口到 personality |
| `frontend/src/pet/petInteraction.js` | 重写 | 删拖拽、加悬浮检测 |
| `frontend/src/pet/expressionController.js` | 修改 | 呼吸微动 + 鼠标靠近反应 |
| `frontend/src/pet/petSettings.js` | 修改 | 临时人设选择器 |
| `frontend/src/pet/l2dManager.js` | 修改 | 删除 setTranslate 导出（拖拽已移除） |
| `blog/pet_utils.py` | 修改 | system prompt 接收人设参数 |

## 交互改造

### 删除
- 拖拽移动 Canvas（pointermove 位移、savePosition、bounce-back）
- `l2dManager.setTranslate` 导出
- localStorage 键 `pet-position`

### 新增

**呼吸式微动**：
- canvas 持续微小 translate 动画
- 幅度 ±3px，周期 ~4s，正弦缓动
- 在 expressionController loop 中实现

**鼠标靠近反应**：
- 全局 mousemove 计算鼠标到 canvas 中心距离
- 距离 < 200px: canvas 偏移远离鼠标方向，最大 8px
- 距离 < 80px: 触发 hover 表情
- 鼠标在 200px 内停留 800ms: 触发 hover 气泡
- 离开范围后 0.5s 平滑恢复

**保留**: 点击/双击/长按/滚轮缩放/右键菜单

## 语句生成

用智谱 GLM API，5 个 key 轮询，批量生成 6 人设 × ~83 场景语句。
每个场景每人设需 3-5 条变体语句以避免重复。
脚本 `scripts/generate-personality-lines.js` 负责批处理，输出到 `personality.js`。
