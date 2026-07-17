# 且听风吟 (Tazume Sans) - 个人博客系统

基于 Django 5.2 的个人博客/作品集系统，集成了文章、相册、音乐、动漫收藏、电影收藏、人物收藏、艺术画收藏、地图打卡、Steam 游戏展示、Live2D 桌宠 AI 等功能。

在线站点: [tazume-sans.cn](https://tazume-sans.cn)

## 功能特性

- **博客文章**: Markdown 编辑、分类/标签、RSS、Sitemap、全文搜索
- **相册系统**: 权限控制（公开/私有/登录可见）、拍立得堆叠效果
- **音乐模块**: 网易云音乐导入、LRC 歌词、在线流媒体播放
- **动漫收藏**: 角色声优信息、ZIP 批量导入
- **电影收藏**: TMDB API 搜索导入、海报展示
- **人物/艺术画收藏**: 智谱 AI 自动生成传记和背景描述
- **地图打卡**: Leaflet 地图、GPS 追踪（OwnTracks 集成）
- **Live2D 桌宠 AI**: 智谱 AI 驱动、经验值系统、猜拳/接金平糖小游戏、每日 Token 配额
- **Steam 游戏展示**: Steam Web API 获取游戏列表和游戏时长
- **评论系统**: 嵌套评论、Emoji 反应（点赞/爱心等 8 种）
- **OAuth 登录**: 微博/Google/GitHub/Facebook/QQ 第三方登录
- **邮箱注册**: QQ 邮箱 SMTP、验证码流程、「记住我」功能
- **微信机器人**: WeRoBot 集成微信公众号
- **插件系统**: 版权声明、阅读时间、SEO 优化、图片懒加载、文章推荐、Cloudflare 缓存
- **i18n**: 支持英文/简体中文/繁体中文

## 技术栈

| 类别 | 技术 |
|------|------|
| 后端框架 | Django 5.2 |
| 数据库 | SQLite3（默认）/ MySQL |
| 搜索引擎 | Whoosh（默认）/ Elasticsearch |
| 缓存 | 本地内存缓存 / Redis（可选） |
| 前端构建 | Vite 6 + Tailwind CSS 3 + Alpine.js 3 |
| 实时交互 | HTMX |
| Live2D | pixi.js + pixi-live2d-display |
| AI | 智谱 API (glm-4-flash) / OpenAI SDK |
| Markdown | django-mdeditor + Pygments 代码高亮 |
| 部署 | Docker / Docker Compose / Kubernetes + Gunicorn + Gevent |

## 快速开始

### 环境要求

- Python 3.11+
- Node.js 18+
- （可选）Redis、Elasticsearch、MySQL

### 1. 克隆项目

```bash
git clone https://gitee.com/xsy_uiu/tzm-sans-blog.git
cd 某blog
```

### 2. 安装 Python 依赖

```bash
pip install -r requirements.txt
```

### 3. 安装 Node 依赖并构建前端

```bash
cd frontend
npm install
npm run build
cd ..
```

### 4. 配置环境变量

复制 `.env.example` 为 `.env`（如没有则手动创建），按需填入以下配置：

```env
# Django 必需
DJANGO_SECRET_KEY=your-secret-key-here
DJANGO_DEBUG=True

# 智谱 AI API（桌宠 AI）
ZHIPU_API_KEY_1=your-zhipu-api-key
# 可配置最多 5 个 key 轮询: ZHIPU_API_KEY_2 ~ ZHIPU_API_KEY_5

# SMTP 邮箱（注册验证码、密码找回）
DJANGO_EMAIL_HOST=smtp.qq.com
DJANGO_EMAIL_PORT=465
DJANGO_EMAIL_SSL=True
DJANGO_EMAIL_USER=your-email@qq.com
DJANGO_EMAIL_PASSWORD=your-smtp-password
DEFAULT_FROM_EMAIL=your-email@qq.com

# TMDB API（电影收藏）
TMDB_API_KEY=your-tmdb-api-key
TMDB_PROXY=http://127.0.0.1:7890    # 代理地址，不需要可留空

# Steam API（游戏展示）
STEAM_API_KEY=your-steam-api-key
STEAM_ID=your-steam-id

# 可选：Redis 缓存
# DJANGO_REDIS_URL=127.0.0.1:6379

# 可选：Elasticsearch 搜索引擎
# DJANGO_ELASTICSEARCH_HOST=http://127.0.0.1:9200
# ELASTICSEARCH_USERNAME=elastic
# ELASTICSEARCH_PASSWORD=your-password

# 部署时需要
# DJANGO_DEBUG=False
# COMPRESS_OFFLINE=True
```

> **注意**: 如果没有智谱 API Key，可以跳过 AI 相关功能（桌宠聊天、人物/艺术画自动生成）。如果没有 TMDB/Steam API Key，对应模块将无法导入数据。

### 5. 初始化数据库

```bash
python manage.py makemigrations
python manage.py migrate
```

### 6. 构建搜索索引

```bash
python manage.py rebuild_index
```

### 7. 创建超级用户

```bash
python manage.py createsuperuser
```

### 8. 启动开发服务器

```bash
python manage.py runserver
```

访问 [http://127.0.0.1:8000](http://127.0.0.1:8000)

### 9. 开发模式下的前端

如需修改前端代码并实时预览（Vite HMR），在另一个终端启动前端开发服务器：

```bash
cd frontend
npm run dev
```

Vite 开发服务器运行在 `http://localhost:5173`，Django 模板在 `DEBUG=True` 时自动引用开发服务器资源。

## 项目结构

```
├── blog/                   # 核心博客应用（模型/视图/模板/API）
├── accounts/               # 自定义用户模型、认证后端
├── comments/               # 评论系统 + Emoji 反应
├── oauth/                  # 第三方 OAuth 登录
├── owntracks/              # OwnTracks GPS 追踪
├── servermanager/          # 微信机器人、管理命令
├── djangoblog/             # Django 项目配置、插件加载器、信号
├── plugins/                # 插件目录
├── templates/              # Django 模板（60+）
├── frontend/               # Vite + Tailwind + Alpine.js 前端源码
├── static/                 # 静态文件
├── uploads/                # 用户上传文件（媒体）
├── locale/                 # i18n 翻译文件
├── deploy/                 # Docker/K8s/Nginx 部署配置
├── requirements.txt        # Python 依赖
├── manage.py               # Django 管理入口
└── .env                    # 环境变量（需自行创建，不要提交到 git）
```

## 可选服务

| 服务 | 用途 | 环境变量 |
|------|------|----------|
| Redis | 缓存后端 | `DJANGO_REDIS_URL` |
| Elasticsearch | 搜索引擎 | `DJANGO_ELASTICSEARCH_HOST` 等 |
| 智谱 AI | 桌宠对话、人物/艺术画生成 | `ZHIPU_API_KEY_1` ~ `ZHIPU_API_KEY_5` |
| TMDB | 电影数据导入 | `TMDB_API_KEY` |
| Steam | 游戏列表展示 | `STEAM_API_KEY` + `STEAM_ID` |
| QQ 邮箱 SMTP | 注册验证码/密码找回 | `DJANGO_EMAIL_*` |

每个服务独立可插拔，未配置对应环境变量时该功能模块自动跳过（不会导致错误）。

## 部署

### Docker 部署

```bash
# 构建镜像
docker build -t djangoblog .

# 运行
docker run -d -p 8000:8000 --env-file .env djangoblog
```

### Docker Compose 部署

```bash
cd deploy/docker-compose
docker compose up -d
```

详细配置见 `deploy/` 目录下的 Nginx 配置、K8s 清单等。

## API 接口

| 端点 | 说明 |
|------|------|
| `/api/music/playlist/` | 音乐播放列表 |
| `/api/music/lyric/<id>/` | 歌曲歌词 |
| `/api/music/stream/<id>/` | 歌曲流媒体 |
| `/api/pet/chat/` | 桌宠 AI 聊天 |
| `/api/pet/state/` | 桌宠状态 |
| `/api/pet/weather/` | 天气信息 |
| `/feed/` 或 `/rss/` | RSS Feed |
| `/sitemap.xml` | 站点地图 |
| `/robot/` | 微信机器人 Webhook |

## 鸣谢

本项目基于 [DjangoBlog](https://github.com/lylinux/DjangoBlog) 进行了大量定制和扩展。

## License

MIT
