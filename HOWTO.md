# 二次元博客改造 · 站长使用手册

## 快速启动（最常用）

### 单任务模式

在项目目录下打开终端，对 Claude 说：

```
读一下 PROGRESS.md，从"下一步"开始继续工作
```

Claude 会自动读取进度文件、理解上下文、接续工作。

### 三轨并行模式（Wave 1 / 主要开发阶段）

需要 3 个终端窗口。第一个窗口设置工作树：

```bash
# 终端 1 — Track A
cd /mnt/c/Users/29488/Desktop/github/某blog
git worktree add ../某blog-trackA phase1-trackA
cd ../某blog-trackA
claude
# 对Claude说: 你在phase1-trackA分支上，参考PROGRESS.md的Track A任务清单，开始工作

# 终端 2 — Track B
cd /mnt/c/Users/29488/Desktop/github/某blog
git worktree add ../某blog-trackB phase1-trackB
cd ../某blog-trackB
claude
# 对Claude说: 你在phase1-trackB分支上，参考PROGRESS.md的Track B任务清单，开始工作

# 终端 3 — Track C
cd /mnt/c/Users/29488/Desktop/github/某blog
git worktree add ../某blog-trackC phase1-trackC
cd ../某blog-trackC
claude
# 对Claude说: 你在phase1-trackC分支上，参考PROGRESS.md的Track C任务清单，开始工作
```

## 每个 Phase 的标准流程

```
你 ──→ claude 说: "开始 Phase X Wave 0"
           │
    Claude 做基础设施 + 提交
           │
你 ──→ 创建 3 个分支:
    git branch phaseX-trackA
    git branch phaseX-trackB
    git branch phaseX-trackC
           │
你 ──→ 开 3 个终端, 各启动一个 claude
    "你在 phaseX-trackA, 做 Track A"
    "你在 phaseX-trackB, 做 Track B"
    "你在 phaseX-trackC, 做 Track C"
           │
    3 个 Claude 各自工作 + 提交
           │
你 ──→ claude 说: "合并 phaseX-trackA/B/C 回 master, 做 Wave 2 收尾"
           │
    进入下一个 Phase
```

## 常用话术

| 场景 | 对 Claude 说什么 |
|------|-----------------|
| 继续上次工作 | "读 PROGRESS.md，从下一步继续" |
| 开始新 Phase | "开始 Phase 2 Wave 0，读 PROGRESS.md" |
| 检查进度 | "读 PROGRESS.md，汇报当前进度" |
| 合并分支 | "把 phase1-trackA 合并到 master，处理冲突" |
| 只做一件事 | "只做 PROGRESS.md 的 1.3 节，不要碰其他文件" |
| 汇报工作 | "总结你这次做了什么，更新 PROGRESS.md" |
| 遇到问题 | "记录这个问题到 PROGRESS.md，然后跳过，做下一个任务" |

## 分支命名规范

```
master
  ├── phase1-trackA    (特效+背景)
  ├── phase1-trackB    (导航+文章)
  ├── phase1-trackC    (首页+关于)
  ├── phase2-trackA    (相册后端)
  ├── phase2-trackB    (相册列表)
  ├── phase2-trackC    (相册详情+上传)
  └── ...
```

## 合并顺序

每个 Phase 的 Wave 2 按 A → B → C 顺序合并：

```bash
git checkout master
git merge phaseX-trackA
git merge phaseX-trackB   # 如有冲突只处理base.html标记区域
git merge phaseX-trackC
```

## 注意事项

1. **Wave 0 必须先做完** — 基础设施就绪后才能开并行 Track
2. **并行时不要手动编辑文件** — 让 Claude 在工作树里改，避免冲突
3. **每个 Track 结束后检查** — 用 `git diff master...phaseX-trackA` 看改了什么
4. **Claude 不会主动 git push** — 需要时明确说 "push 到远程"
5. **如果两个 Claude 同时改了同一个文件** — 按标记区域 `[TRACK_X]` 手动取舍

## 单 Phase 预计用时

| 阶段 | 你的操作 | Claude 工作时间 |
|------|---------|----------------|
| Wave 0 | 打开终端, 说一句话 | ~30分钟 |
| Wave 1 并行 | 开3个终端, 各说一句话 | ~1-2小时 (三个同时跑) |
| Wave 2 收尾 | 在终端里说一句话 | ~30分钟 |
| **合计** | **~5分钟人工** | **~2-3小时自动** |
