# Phase 3 音乐模块 — 设计规格

**日期**: 2026-07-10
**范围**: 首页音乐卡片 + 全局播放器 + Admin 管理 + NCM API 集成
**不包含**: 独立音乐页面（暂不做）

## 1. 核心决策

| 决策项 | 选择 | 说明 |
|--------|------|------|
| 音源 | 混合模式 | NCM API 获取歌词 → 本地 Song 表缓存，后续播放直接读缓存 |
| 播放列表 | 站长预配置 | Admin 管理，访客只读 |
| 歌词显示 | 单行滚动 | 首页卡片内显示当前一句歌词 |
| 数据存储 | Django Model | Song 表，Admin 可视化管理 |
| 添加歌曲 | Admin NCM 搜索 | 输入歌名搜索，选中自动填充所有字段 |
| 跨页播放 | 是 | 播放器在 base.html 全局层，HTMX swap 不影响 |
| 独立页面 | 暂不需要 | 只做首页小卡片 |

## 2. 架构

```
NCM API (localhost:3000)
      ↑
      │ 搜索 + 获取歌词（Admin 添加歌曲时）
      ↓
  Django 后端
      │
      ├── Song model        ← 歌曲数据 + 歌词缓存（本地持久化）
      ├── music_service.py  ← NCM API 封装层
      ├── Admin (SongAdmin) ← NCM 搜索自动填充
      └── API 视图          ← GET /api/music/playlist/  GET /api/music/lyric/<id>/
      │
      ↓ 前端 fetch
      │
  frontend/src/components/musicPlayer.js  ← 全局 Alpine 组件
      │  ├── <audio> 元素（base.html 全局层）
      │  ├── 播放状态 (Alpine store: currentSong, isPlaying, currentTime)
      │  └── 歌词同步（timeupdate → 匹配 LRC 时间戳 → 单行显示）
      │
      ↓
  首页 music 卡片  ← 读取 musicPlayer store，展示封面/歌名/歌词行/进度条
```

## 3. 数据模型

### Song 模型 (`blog/models.py`)

```python
class Song(models.Model):
    name = models.CharField(max_length=200, verbose_name="歌曲名")
    artist = models.CharField(max_length=200, verbose_name="歌手")
    album = models.CharField(max_length=200, blank=True, verbose_name="专辑")
    cover_url = models.URLField(max_length=500, blank=True, verbose_name="封面图URL")
    ncm_id = models.BigIntegerField(unique=True, verbose_name="网易云歌曲ID")
    lrc_lyric = models.TextField(blank=True, verbose_name="原文歌词(LRC)")
    tlyric = models.TextField(blank=True, verbose_name="翻译歌词(LRC)")
    duration = models.PositiveIntegerField(default=0, verbose_name="时长(秒)")
    order = models.PositiveIntegerField(default=0, verbose_name="排序")
    is_active = models.BooleanField(default=True, verbose_name="启用")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['order', 'id']
```

### 播放列表 API 返回格式

```json
{
  "songs": [
    {
      "id": 1,
      "name": "secret base ～君がくれたもの～",
      "artist": "茅野愛衣 / 戸松遥 / 早見沙織",
      "album": "secret base ～君がくれたもの～",
      "cover_url": "https://...",
      "duration": 330
    }
  ]
}
```

### 歌词 API 返回格式

```
GET /api/music/lyric/1/

{
  "lrc": "[00:17.38]君と夏の終わり 将来の夢\n[00:22.47]大きな希望 忘れない\n...",
  "tlrc": "[00:17.38]与你在夏末的约定 将来的梦想\n..."
}
```

## 4. Admin 交互流

```
Admin Song 添加页面
  │
  ├── 新增字段: "网易云搜索" (文本输入框 + 搜索按钮)
  │     │
  │     └── 输入歌名 → 点击搜索 → JS fetch Django search API
  │           │
  │           └── 返回候选列表 (id, name, artist, album, cover)
  │                 │
  │                 └── 选中一首 → 自动填充所有字段 → 调 NCM lyric API
  │                       │
  │                       └── lrc_lyric + tlyric + 其他字段自动填入
  │
  └── 保存 → Song 表写入（含歌词缓存）
```

## 5. NCM 服务层 (`blog/music_service.py`)

```python
NCM_API_BASE = "http://localhost:3000"

def search_songs(keyword: str, limit: int = 10) -> list[dict]:
    """搜索网易云歌曲，返回候选列表"""

def get_song_detail(ncm_id: int) -> dict:
    """获取单首歌曲详情（歌名/歌手/专辑/封面/时长）"""

def get_lyric(ncm_id: int) -> dict:
    """获取 LRC 歌词，返回 {"lrc": str, "tlryc": str}"""
```

## 6. 前端组件

### musicPlayer.js — 全局 Alpine 组件

```
Alpine Store: musicPlayer
  ├── playlist: []           ← fetch /api/music/playlist/
  ├── currentIndex: 0
  ├── currentSong: {}        ← 计算属性 = playlist[currentIndex]
  ├── isPlaying: false
  ├── currentTime: 0
  ├── currentLrc: ""         ← 当前匹配的歌词行（单行文本）
  ├── lrcData: []            ← 已解析的 LRC [{time, text}, ...]
  │
  ├── init()                 ← 加载播放列表，初始化 <audio>
  ├── play(index)
  ├── pause()
  ├── next() / prev()
  ├── loadLrc(songId)        ← fetch /api/music/lyric/<id>/ → 解析 LRC
  └── syncLrc()              ← timeupdate 事件：二分匹配当前行
```

### 首页音乐卡片 (index_display.html PHASE3_MUSIC_CARD 区域)

```
毛玻璃卡片:
  ┌──────────────────┐
  │  [封面缩略图]     │
  │  歌名 — 歌手      │
  │  ──────────────  │  ← 进度条
  │  "歌词单行..."    │  ← 当前行滚动
  │  ◁ ▶ ❚❚         │
  └──────────────────┘
```

## 7. HTML 结构变更

### base.html 新增（全局层）

```html
<!-- [PHASE3_MUSIC] 全局音乐播放器 -->
<div id="music-player-root" x-data="musicPlayer" x-init="init()"
     class="fixed bottom-4 right-4 z-30" x-show="playlist.length > 0">
  <!-- 迷你悬浮播放器 — 展开/收起 -->
</div>
<audio id="global-audio" x-ref="audio"></audio>
<!-- [PHASE3_MUSIC_END] -->
```

## 8. API 路由

| 路由 | 方法 | 说明 |
|------|------|------|
| `/api/music/playlist/` | GET | 返回所有激活歌曲列表 |
| `/api/music/lyric/<song_id>/` | GET | 返回该歌曲的 LRC 歌词 |
| `/api/music/search/` | GET | Admin 用，搜索网易云曲库（需 staff 权限） |
| `/api/music/ncm-fetch/` | POST | Admin 用，根据 ncm_id 拉取详情+歌词（需 staff 权限） |

## 9. 部署依赖

- **NeteaseCloudMusicApi** 需在服务器上运行（`node app.js`）
- 用 PM2 保活：`pm2 start app.js --name ncm-api`
- Django 启动时检测 NCM API 是否可达，不可达时 Admin 搜索功能降级（手动填写）

## 10. 自审清单

- [x] 无 TBD/占位符
- [x] 模型字段 + API 格式一致
- [x] 跨页播放方案明确（base.html 全局层）
- [x] NCM 不可达时降级方案已说明
- [x] 不包含独立音乐页面（已明确排除）
