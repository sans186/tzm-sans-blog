# DjangoBlog 项目学习指南

> 本文档面向大一软工学生，以本项目为实例，循序渐进讲解各技术栈的核心概念、设计思想与实际应用。

---

## 目录

1. [Django 框架基础与项目架构](#1-django-框架基础与项目架构)
2. [数据库与 ORM 进阶](#2-数据库与-orm-进阶)
3. [缓存系统的设计哲学](#3-缓存系统的设计哲学)
4. [认证系统：从登录到 OAuth](#4-认证系统从登录到-oauth)
5. [模板系统与现代前端](#5-模板系统与现代前端)
6. [Markdown 内容处理与安全](#6-markdown-内容处理与安全)
7. [搜索系统：从中文分词到倒排索引](#7-搜索系统从中文分词到倒排索引)
8. [插件系统：可扩展架构的设计](#8-插件系统可扩展架构的设计)
9. [Django 信号系统与跨模块通信](#9-django-信号系统与跨模块通信)
10. [部署、CI/CD 与 DevOps 实践](#10-部署cicd-与-devops-实践)

---

## 1. Django 框架基础与项目架构

### 1.1 先理解：什么是 Web 框架？

假设你写过一个 Flask 博客。在 Flask 中，你需要自己决定目录结构、自己选 ORM（如 Flask-SQLAlchemy）、自己拼接一切。Flask 给你最大的自由，但也意味着你需要做出每一个决定。

**Django 的哲学完全不同**——它遵循"电池已满"（batteries included）原则：框架已经为你准备好了 ORM、后台管理、认证系统、表单处理、模板引擎……你只需要按照 Django 的约定来组织代码，然后专注于业务逻辑。

打个比方：
- **Flask** 像乐高积木——给你基础零件，你想搭什么都行
- **Django** 像精装房的框架结构——承重墙、水电管道已经布好，你只需要装修房间

### 1.2 MTV 架构：Django 的核心设计模式

你可能听过 MVC（Model-View-Controller）。Django 官方称自己的模式为 **MTV**：

| 概念 | 对应 Django 中的什么 | 做什么 |
|------|---------------------|--------|
| **M**odel（模型） | `models.py` | 定义数据结构，与数据库交互 |
| **T**emplate（模板） | `templates/` 目录下的 HTML 文件 | 负责页面展示 |
| **V**iew（视图） | `views.py` | 处理请求逻辑，连接 Model 和 Template |

**一个请求的完整旅行路径：**

```
浏览器输入 URL
    → Django 路由系统 (urls.py) 匹配 URL
        → 找到对应的 View 函数/类 (views.py)
            → View 从 Model 查询数据 (models.py → 数据库)
            → View 将数据注入 Template
                → Template 渲染成 HTML
                    → 返回给浏览器
```

### 1.3 项目 vs 应用：Django 的组织哲学

Django 区分两个层次：

- **Project（项目）**：整个网站，包含全局配置。本项目中 `djangoblog/` 文件夹就是 project。
- **App（应用）**：完成单一功能的模块，可以跨项目复用。如 `blog/`、`comments/`、`accounts/` 都是 app。

**本项目共有 7 个 app，各司其职：**

| App 目录 | 职责 | 关键文件 |
|----------|------|---------|
| `djangoblog/` | **项目核心**——全局配置、URL 总路由、插件管理、信号 | `settings.py`, `urls.py`, `plugin_manage/`, `blog_signals.py` |
| `blog/` | **博客核心**——文章、分类、标签、友情链接、侧边栏 | `models.py`, `views.py`, `urls.py`, `middleware.py` |
| `accounts/` | **用户系统**——注册、登录、密码管理、自定义用户模型 | `models.py`, `user_login_backend.py` |
| `comments/` | **评论系统**——发表评论、回复、邮件通知、Emoji 反应 | `models.py`, `views.py` |
| `oauth/` | **第三方登录**——Google、GitHub、Facebook、微博、QQ | `oauthmanager.py`, `views.py` |
| `servermanager/` | **服务器管理**——命令管理、邮件日志、微信公众号机器人、ChatGPT | `models.py`, `api/` |
| `owntracks/` | **位置追踪**——接收和展示 OwnTracks GPS 数据 | `models.py`, `views.py` |

**为什么要这样拆分？** 高内聚、低耦合。假设哪天你想复用评论系统，直接把 `comments/` 目录拷贝到另一个 Django 项目就能用。

**阅读源码建议：** 沿着 URL → View → Model 链路去读：
1. 看 `djangoblog/urls.py` 第 62 行，它 include 了 `blog.urls`
2. 看 `blog/urls.py` 第 8 行，首页路由指向 `views.IndexView`
3. 看 `blog/views.py` 第 61 行，`IndexView` 继承了 `ArticleListView`
4. 看 `blog/models.py` 第 62 行，`Article` 模型定义了文章的数据结构

### 1.4 深入 settings.py：Django 的中枢神经系统

`djangoblog/settings.py` 是全项目的"总控开关"。

#### 1.4.1 INSTALLED_APPS：注册你的 app

```python
# djangoblog/settings.py 第 45-65 行
INSTALLED_APPS = [
    'django.contrib.admin',       # Django 自带后台管理
    'django.contrib.auth',        # 认证系统（登录、权限）
    'django.contrib.sessions',    # 会话管理（记住登录状态）
    'django.contrib.messages',    # 消息框架（"操作成功"提示）
    'django.contrib.staticfiles', # 静态文件管理（CSS/JS/图片）
    'django.contrib.sites',       # 多站点框架
    'django.contrib.sitemaps',    # SEO 站点地图
    'mdeditor',                   # 第三方：Markdown 编辑器
    'haystack',                   # 第三方：搜索抽象层
    'blog',                       # 自定义：博客应用
    'accounts',                   # 自定义：用户应用
    'comments',                   # 自定义：评论应用
    'oauth',                      # 自定义：第三方登录
    'servermanager',              # 自定义：服务器管理
    'owntracks',                  # 自定义：位置追踪
    'compressor',                 # 第三方：静态文件压缩
    'djangoblog'                  # 自定义：项目配置应用
]
```

#### 1.4.2 MIDDLEWARE：请求的"安检通道"

```python
# djangoblog/settings.py 第 67-82 行
MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',   # 安全防护
    'django.contrib.sessions.middleware.SessionMiddleware',  # 读写 session
    'django.middleware.locale.LocaleMiddleware',        # 国际化/多语言
    'django.middleware.gzip.GZipMiddleware',            # 响应压缩
    'django.middleware.common.CommonMiddleware',         # 通用功能
    'django.middleware.csrf.CsrfViewMiddleware',         # CSRF 防护
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
    'django.middleware.http.ConditionalGetMiddleware',
    'blog.middleware.OnlineMiddleware'  # 自定义：性能监控
]
```

**中间件是 Django 最优雅的设计之一。** 每个请求依次穿过这个列表；响应返回时逆序穿回。

```
请求进入 → [安检1] → [安检2] → [安检3] → 你的 View
                                              ↓
响应返回 ← [安检1] ← [安检2] ← [安检3] ← 返回响应
```

本项目最后的 `OnlineMiddleware`（`blog/middleware.py` 第 12-42 行）记录了渲染时间并注入到模板中——通过替换 `<!!LOAD_TIMES!!>` 占位符，这比在模板中使用 `{% now %}` 更精确，因为它计算的是后端的真实处理时间。

#### 1.4.3 环境变量策略：开发 vs 生产的优雅切换

```python
# djangoblog/settings.py 第 31-32 行
SECRET_KEY = os.environ.get('DJANGO_SECRET_KEY') or 'n9ceqv38...'

# 第 288-295 行：开发用 LocalMem，生产自动切换到 Redis
if os.environ.get("DJANGO_REDIS_URL"):
    CACHES = {'default': {
        'BACKEND': 'django.core.cache.backends.redis.RedisCache',
        'LOCATION': f'redis://{os.environ.get("DJANGO_REDIS_URL")}',
    }}
```

这背后的原则叫 **12-Factor App**——代码和配置分离，一份代码在不同环境运行而不需要修改。

### 1.5 URL 路由：把请求送到对的地方

#### 1.5.1 两级路由架构

**第一级——项目总路由**（`djangoblog/urls.py` 第 56-75 行）：使用 `include()` 将不同 URL 前缀分发给各 app。

**第二级——Blog 应用子路由**（`blog/urls.py` 第 8-62 行）：定义具体的页面路由。

#### 1.5.2 URL 类型约束

```python
path(r'article/<int:year>/<int:month>/<int:day>/<int:article_id>.html', ...)
#              ^^^^       ^^^^        ^^^^       ^^^^
#              类型转换器——自动将 URL 字符串转为 Python 类型
```

为什么分类名用 `slug` 而不用 `str`？因为 `slug` 会自动拒绝非法格式，增加一层安全性。

#### 1.5.3 命名路由与反向解析

```python
# blog/models.py 第 131-137 行
def get_absolute_url(self):
    return reverse('blog:detailbyid', kwargs={
        'article_id': self.id, 'year': ..., 'month': ..., 'day': ...
    })
```

调用 `article.get_absolute_url()` 返回 `/article/2024/07/01/1.html`。即使改了 URL 格式，也只需改 `urls.py` 一处——这就是 DRY 原则。

### 1.6 模型层（Models）

#### 1.6.1 抽象基类 BaseModel

```python
# blog/models.py 第 29-59 行
class BaseModel(models.Model):
    id = models.AutoField(primary_key=True)
    creation_time = models.DateTimeField(default=now)
    last_modify_time = models.DateTimeField(default=now)

    class Meta:
        abstract = True  # 不会创建实际的数据库表
```

`save()` 方法中有一个巧妙的判断：如果只更新浏览量（`update_fields=['views']`），则使用 `QuerySet.update()` 绕过 `last_modify_time` 的自动更新。浏览一篇文章不应该改变它的修改时间——这体现了对业务语义的精确理解。

#### 1.6.2 Article 模型中的关系字段

```python
# blog/models.py 第 62-129 行
class Article(BaseModel):
    title = models.CharField(max_length=200, unique=True)
    body = MDTextField()                          # Markdown 格式正文
    status = models.CharField(choices=[('d','Draft'), ('p','Published')], default='p')
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    category = models.ForeignKey('Category', on_delete=models.CASCADE)
    tags = models.ManyToManyField('Tag', blank=True)

    class Meta:
        ordering = ['-article_order', '-pub_time']
        indexes = [
            models.Index(fields=['type', 'status', '-pub_time']),  # 列表页优化
            models.Index(fields=['status', '-views']),             # 热门文章优化
        ]
```

**关键概念：** `ForeignKey` 是一对多；`ManyToManyField` 是多对多（Django 自动创建中间表）；`Meta.indexes` 创建数据库复合索引加速查询——这个项目为常见查询场景都加了索引。

#### 1.6.3 Category 的自引用树形结构

```python
# blog/models.py 第 191-251 行
class Category(BaseModel):
    parent_category = models.ForeignKey('self', blank=True, null=True,
                                         on_delete=models.CASCADE)
```

`ForeignKey('self')` 指向自己，构建无限层级树。配合 `get_category_tree()` 的递归向上追溯，生成面包屑导航。这是**邻接列表模型**的经典实现。

### 1.7 视图层（Views）

Django 提供两种视图：**函数视图（FBV）**——简单逻辑用，**类视图（CBV）**——标准 CRUD 操作用。

本项目核心设计模式——**Mixin 组合**：

```python
# blog/views.py 第 34-86 行
class ArticleListView(CachedListViewMixin, PageNumberMixin, ListView):
    template_name = 'blog/article_index.html'
    paginate_by = settings.PAGINATE_BY

class IndexView(OptimizedArticleQueryMixin, ArticleListView):
    def get_queryset_data(self):
        return self.get_optimized_article_queryset().filter(type='a', status='p')
```

`ArticleListView` 封装分页+缓存+模板，子类只需实现 `get_queryset_data()` 和 `get_queryset_cache_key()` 这两个方法。Mixin 不是"是什么"（继承关系），而是"能做什么"（功能组合）——你可以灵活装配视图的能力。

### 1.8 Django Admin：开箱即用的后台

```python
# djangoblog/admin_site.py 第 20-28 行
class DjangoBlogAdminSite(AdminSite):
    def has_permission(self, request):
        return request.user.is_superuser  # 仅超级用户可访问
```

Django Admin 通过**反射**（introspection）读取模型定义，自动生成列表、搜索、筛选、分页、表单验证等功能。很多公司的内部运营后台就是用它直接搭建的。

### 1.9 项目架构全景图

```
┌──────────┐    ┌──────────┐    ┌────────────────────────┐
│ 浏览器    │───→│ Nginx    │───→│     MIDDLEWARE 流水线     │
│          │←───│          │←───│ Security/Session/CSRF/  │
└──────────┘    └──────────┘    │ OnlineMiddleware(性能)    │
                                └────────────┬───────────┘
                                             │
                                ┌────────────┴───────────┐
                                │   URL 路由 (urls.py)    │
                                │   匹配 URL → 分发 View  │
                                └────────────┬───────────┘
                                             │
                    ┌────────────────────┬───┴───┬──────────────────┐
                    ↓                    ↓        ↓                  ↓
            ┌──────────┐      ┌──────────┐  ┌──────────┐   ┌──────────┐
            │   View   │      │   View   │  │   View   │   │   View   │
            │ blog     │      │ comments │  │ accounts │   │  oauth   │
            └────┬─────┘      └────┬─────┘  └────┬─────┘   └────┬─────┘
                 └────────────────┴──────┬──────┴───────────────┘
                                         ↓
                                ┌──────────────────┐
                                │   Models (ORM)    │
                                └────────┬─────────┘
                                         ↓
                                ┌──────────────────┐
                                │    数据库          │
                                │ MySQL / SQLite    │
                                └──────────────────┘
```

### 1.10 Flask vs Django 对照

| 概念 | Flask | Django（本项目） |
|------|-------|-----------------|
| 项目基础 | `app = Flask(__name__)` | project + apps 架构 |
| 路由 | `@app.route('/')` 装饰器 | `urls.py` 集中管理 |
| 数据库 | Flask-SQLAlchemy (插件) | Django ORM（内置） |
| 后台管理 | Flask-Admin (插件) | Django Admin（零代码） |
| 用户认证 | Flask-Login (插件) | Django Auth（内置） |
| 模板 | Jinja2 (灵活的语法) | DTL（安全优先） |
| 项目结构 | 自己决定 | Django 约定 |

**哲学差异：** Flask 让你选零件，Django 给你整套方案但要求你按它方式来。

---

## 2. 数据库与 ORM 进阶

### 2.1 为什么需要 ORM？

在没有 ORM 的年代，你需要手写 SQL：

```sql
SELECT * FROM blog_article WHERE status = 'p' ORDER BY pub_time DESC LIMIT 10;
```

这段 SQL 有多个问题：
- 硬编码的表名和列名，重构时需要全局搜索
- 不同数据库（MySQL / PostgreSQL / SQLite）SQL 语法有差异
- 拼接 SQL 容易引入注入漏洞
- Python 和 SQL 之间需要手动转换数据类型

ORM（Object-Relational Mapping）通过在 Python 对象和数据库表之间建立映射来解决这些问题。

### 2.2 Django ORM 的核心概念

#### 2.2.1 字段类型映射

Django 用 Python 类属性描述数据列：

```python
# blog/models.py 第 76-108 行
title = models.CharField(max_length=200, unique=True)    # → VARCHAR(200) UNIQUE
views = models.PositiveIntegerField(default=0)           # → INT UNSIGNED DEFAULT 0
category = models.ForeignKey('Category', on_delete=models.CASCADE)  # → 外键约束
tags = models.ManyToManyField('Tag')                     # → 自动中间表
```

**字段类型即文档**——看一眼 `PositiveIntegerField` 就知道 views 不会是负数，这是 SQL 无法直观表达的语义。

#### 2.2.2 on_delete：关系完整性

```python
author = models.ForeignKey(BlogUser, on_delete=models.CASCADE)
```

Django 强制你必须指定 `on_delete`，这对应 SQL 的 ON DELETE 行为：

| 选项 | 含义 |
|------|------|
| `CASCADE` | 删除作者时，文章也跟着删除 |
| `PROTECT` | 有文章时禁止删除作者 |
| `SET_NULL` | 删除作者时把文章的 author_id 设为 NULL |
| `DO_NOTHING` | 不做任何处理（数据库层面可能报错） |

这是 Django 帮你"不出差错"的典型例子——在 SQL 中，你很容易忘记定义 FOREIGN KEY ... ON DELETE CASCADE。

### 2.3 QuerySet：惰性求值与链式调用

Django 的核心查询接口是 QuerySet，它有两个关键特性：

**惰性求值（Lazy Evaluation）：** 构造 QuerySet 时不会立即查询数据库，只在真正需要数据时才执行。

```python
qs = Article.objects.filter(status='p')   # 尚未查询数据库
qs = qs.filter(type='a')                   # 仍未查询
qs = qs.order_by('-pub_time')              # 仍未查询
result = qs[:10]                           # 此时才执行 SQL
```

**链式调用（Method Chaining）：** 每次 `.filter()` 返回一个新的 QuerySet，支持无限串联。

最终执行的 SQL 可能是：
```sql
SELECT * FROM blog_article
WHERE status = 'p' AND type = 'a'
ORDER BY pub_time DESC LIMIT 10;
```

### 2.4 数据库索引：用空间换时间

本项目的 Article 模型定义了 4 个索引（`blog/models.py` 第 120-129 行）：

```python
indexes = [
    models.Index(fields=['type', 'status', '-pub_time'], name='idx_type_status_pub'),
    models.Index(fields=['status', '-views'], name='idx_status_views'),
    models.Index(fields=['author', 'status', 'type'], name='idx_author_status_type'),
    models.Index(fields=['category', 'status'], name='idx_category_status'),
]
```

**为什么需要索引？** 没有索引时，`WHERE type='a' AND status='p'` 需要扫描全表。有了 `idx_type_status_pub` 联合索引，数据库可以直接定位到匹配的行。但索引不是免费的——每次 INSERT/UPDATE 都需要维护索引，占用额外的磁盘空间。所以只为高频查询建索引。

**能够意识到"这个查询需要什么索引"是从初级开发者走向中级的关键一步。**

### 2.5 数据库切换策略

开发用 SQLite（零配置），生产用 MySQL（高性能）。本项目在 `settings.py` 中通过环境变量切换：

```python
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': BASE_DIR / 'db.sqlite3',
    }
}
# 生产环境会通过 docker-compose 或 k8s ConfigMap 注入 MySQL 配置
```

Django ORM 屏蔽了不同数据库的差异——你用同样的 `Article.objects.filter()` 代码操作 SQLite 和 MySQL，Django 会生成对应数据库的 SQL 方言。

### 2.6 模型设计的最佳实践

从本项目学到的几条原则：

1. **提取抽象基类**减少重复——`BaseModel` 让所有模型自动获得 id、创建时间、修改时间
2. **用 `choices` 约束枚举值**——`status = models.CharField(choices=[('d','Draft'), ('p','Published')])` 比存字符串安全
3. **索引覆盖查询**——数据库索引和 ORM 查询要配合设计
4. **`abstract = True`** 表示这个模型不创建表，只作为代码复用的载体

---

## 3. 缓存系统的设计哲学

### 3.1 为什么需要缓存？

每次请求都查询数据库、渲染模板，在高并发下会成为瓶颈。缓存的核心思想是：**把昂贵的计算结果存起来，下次直接用**。

### 3.2 本项目的多级缓存架构

#### 3.2.1 Django 缓存层

```python
# djangoblog/settings.py 第 281-295 行
CACHES = {
    'default': {
        'BACKEND': 'django.core.cache.backends.locmem.LocMemCache',
        'TIMEOUT': 10800,  # 3小时（秒）
    }
}
if os.environ.get("DJANGO_REDIS_URL"):
    CACHES = {'default': {
        'BACKEND': 'django.core.cache.backends.redis.RedisCache',
        'LOCATION': f'redis://{os.environ.get("DJANGO_REDIS_URL")}',
    }}
```

开发环境用本地内存缓存（进程重启就清空），生产环境用 Redis（持久化、分布式共享）。

#### 3.2.2 装饰器缓存：cache_decorator

```python
# djangoblog/utils.py 第 36-68 行
def cache_decorator(expiration=3 * 60):
    def wrapper(func):
        def news(*args, **kwargs):
            key = view.get_cache_key()          # 生成缓存键
            value = cache.get(key)               # 尝试读缓存
            if value is not None:
                return value                     # 命中缓存，直接返回
            value = func(*args, **kwargs)        # 未命中，执行原函数
            cache.set(key, value, expiration)    # 存入缓存
            return value
        return news
    return wrapper
```

这是一个通用的缓存装饰器，实现"如果缓存中有就直接返回，没有就执行函数并缓存结果"的模式。

#### 3.2.3 对象级别的缓存注解

```python
# blog/models.py 第 169-178 行
@cache_decorator(expiration=CacheTimeout.HOUR_10)
def next_article(self):
    return Article.objects.filter(id__gt=self.id, status='p').order_by('id').first()

@cache_decorator(expiration=CacheTimeout.HOUR_10)
def prev_article(self):
    return Article.objects.filter(id__lt=self.id, status='p').first()
```

前后篇文章的查询结果会缓存 10 小时。为什么这么久？因为一篇文章的前后篇关系不太可能变化，而且遍历全表是高成本操作。

#### 3.2.4 视图级别的缓存

```python
# blog/urls.py 第 44-49 行
path('archives.html', cache_page(60*60)(views.ArchivesView.as_view()), name='archives'),
```

归档页面使用 Django 内置的 `cache_page` 缓存 1 小时。归档页内容变动频率低，缓存收益很大。

#### 3.2.5 缓存失效策略

```python
# djangoblog/blog_signals.py 第 67-179 行
@receiver(post_save)
def model_post_save_callback(sender, instance, created, **kwargs):
    # 只更新浏览量——不需要清缓存
    if update_fields == {'views'}:
        return

    if isinstance(instance, Article):
        cache.delete('index_1')                           # 清理首页缓存
        cache.delete(f'article_comments_{instance.id}')   # 清理文章评论缓存
        cache.delete(f'category_list_{instance.category.name}_1')  # 清理分类缓存
        ...
    elif isinstance(instance, Comment):
        expire_view_cache(instance.article.get_absolute_url(), ...)  # 清理视图缓存
```

这是真正的生产级代码——缓存策略中最难的不是"怎么存"，而是"什么时候失效"。本项目做到了**精细化的缓存失效**：哪类对象变化，只清理相关的缓存，不搞全局清空。

### 3.3 缓存设计的核心原则

你从本章可以学到：

1. **缓存层次化**——对象级、视图级、模板片段级各有适用场景
2. **缓存键要唯一**——本项目中键名包含文章 ID、页码等维度
3. **过期时间要合理**——前后篇文章 10 小时，归档页 1 小时，首页更短
4. **缓存失效是难点**——信号机制让模型变化自动触发缓存清理
5. **开发/生产分离**——开发用本地内存（方便调试），生产用 Redis（高性能）

---

## 4. 认证系统：从登录到 OAuth

### 4.1 Django 认证体系概述

Django 内置了一个完整的认证框架，包括用户模型、权限系统、会话管理。本项目的认证系统有三层：

1. **自定义用户模型**——在 Django 默认字段上增加昵称、来源等
2. **双模式登录**——支持用户名或邮箱登录
3. **OAuth 2.0 第三方登录**——5 个平台

### 4.2 自定义用户模型

```python
# accounts/models.py 第 11-35 行
class BlogUser(AbstractUser):
    nickname = models.CharField(max_length=100, blank=True)
    source = models.CharField(max_length=100, blank=True)

    def get_absolute_url(self):
        return reverse('blog:author_detail', kwargs={'author_name': self.username})
```

继承 `AbstractUser`（而非 `AbstractBaseUser`）保留了 Django 自带的 username、email、password、groups、permissions 等字段，只增加新字段。注意 `settings.py` 第 265 行配置了 `AUTH_USER_MODEL = 'accounts.BlogUser'` 告诉 Django 使用自定义模型。

**业界建议：** 即使你现在不需要自定义字段，也尽量在项目初期就切换到自定义 User 模型——后期迁移会非常痛苦。

### 4.3 双模式登录后端

```python
# accounts/user_login_backend.py 第 5-26 行
class EmailOrUsernameModelBackend(ModelBackend):
    def authenticate(self, request, username=None, password=None, **kwargs):
        if '@' in username:
            kwargs = {'email': username}    # 含 @ 则用邮箱查找
        else:
            kwargs = {'username': username}  # 否则用用户名查找
        user = get_user_model().objects.get(**kwargs)
        if user.check_password(password):
            return user
```

关键设计：通过 `@` 符号自动判断登录方式是用户名还是邮箱。`check_password()` 不比较明文密码，而是用 PBKDF2 算法（Django 默认）对输入做哈希后和数据库中的哈希值比较。

### 4.4 OAuth 2.0 授权码流程

以 GitHub 登录为例（`oauth/oauthmanager.py` 第 248-318 行）：

```
① 用户点击"GitHub登录"
   → get_authorization_url() 构造 URL:
     https://github.com/login/oauth/authorize?client_id=xxx&redirect_uri=xxx
   → 浏览器跳转到 GitHub 授权页面

② 用户授权后 GitHub 回调你的网站，URL 上带 code 参数
   → get_access_token_by_code(code):
     POST https://github.com/login/oauth/access_token
     用 code 换取 access_token

③ 用 access_token 调用 GitHub API
   → get_oauth_userinfo():
     GET https://api.github.com/user (Header: Authorization: token xxx)
     获取用户的昵称、头像、邮箱等信息

④ 在数据库中创建/更新 OAuthUser，登录该用户
```

**OAuth 2.0 的核心概念：**

| 概念 | 说明 | 本项目中的例子 |
|------|------|--------------|
| Client ID | 你的应用在 GitHub 注册后的"身份证" | `config.appkey` |
| Client Secret | 你的应用的"密码"（绝不能泄露） | `config.appsecret` |
| Authorization Code | 用户授权后得到的一次性凭证 | URL 中的 `code` 参数 |
| Access Token | 用来调用 API 的令牌 | `self.access_token` |
| Redirect URI | 授权后的回调地址 | `config.callback_url` |

### 4.5 五平台统一管理器设计

看看这个优秀的抽象设计（`oauth/oauthmanager.py`）：

```python
class BaseOauthManager(metaclass=ABCMeta):
    AUTH_URL = None   # 授权页面 URL
    TOKEN_URL = None  # 换取 Token 的 URL
    API_URL = None    # 获取用户信息的 API URL
    ICON_NAME = None  # 平台标识

    @abstractmethod
    def get_authorization_url(self, nexturl='/'): pass
    @abstractmethod
    def get_access_token_by_code(self, code): pass
    @abstractmethod
    def get_oauth_userinfo(self): pass
```

每个平台（Google、GitHub、Facebook、微博、QQ）都继承这个基类，实现自己的 OAuth 流程。而工厂函数 `get_oauth_apps()`（第 484-492 行）通过反射自动发现所有子类：

```python
def get_oauth_apps():
    configs = OAuthConfig.objects.filter(is_enable=True).all()
    applications = BaseOauthManager.__subclasses__()  # Python 反射
    apps = [x() for x in applications if x().ICON_NAME.lower() in configtypes]
    return apps
```

**这体现了开闭原则（Open-Closed Principle）：** 增加新的 OAuth 平台只需要新增一个子类，不需要修改任何现有代码。

另外注意 `ProxyManagerMixin`——GitHub、Google、Facebook 使用了它来支持 HTTP 代理，而微博和 QQ 不需要。通过多重继承 `class GoogleOauthManager(ProxyManagerMixin, BaseOauthManager)` 灵活地装配能力。

---

## 5. 模板系统与现代前端

本章覆盖三种前端技术（Tailwind CSS、Alpine.js、HTMX）和两种构建工具（Vite、PostCSS），它们共同构成了本项目的现代前端方案。我们从 DTL 基础开始，然后逐一深入每种技术的基本语法和具体用法。

### 5.1 Django 模板语言 (DTL) 基础

#### 5.1.1 变量与过滤器

```django
<!-- 输出变量 -->
{{ article.title }}
{{ article.author.username }}        <!-- 点号访问属性 -->

<!-- 过滤器：用管道符 | 串联处理 -->
{{ article.pub_time|date:"Y年m月d日" }}   <!-- 格式化日期 -->
{{ article.body|truncatechars:200 }}       <!-- 截断到200字符 -->
{{ article.body|safe }}                    <!-- 不转义 HTML（慎用，需确保内容安全） -->
{{ value|default:"暂无内容" }}              <!-- 值为空时显示默认值 -->
```

#### 5.1.2 标签：控制流

```django
<!-- if 条件判断 -->
{% if user.is_authenticated %}
    <p>欢迎回来，{{ user.username }}</p>
{% elif article.status == 'd' %}
    <p>这篇文章是草稿</p>
{% else %}
    <p>请先登录</p>
{% endif %}

<!-- for 循环 -->
{% for article in article_list %}
    <h2><a href="{{ article.get_absolute_url }}">{{ article.title }}</a></h2>
    {% empty %}
    <p>还没有文章</p>
{% endfor %}

<!-- 循环中的计数器 -->
{{ forloop.counter }}   <!-- 1, 2, 3...（从1开始） -->
{{ forloop.first }}     <!-- 第一个元素时为 True -->
{{ forloop.last }}      <!-- 最后一个元素时为 True -->

<!-- URL 反向解析（绝不硬编码 URL） -->
<a href="{% url 'blog:detailbyid' article.id year month day %}">阅读</a>

<!-- CSRF 令牌（POST 表单必须） -->
<form method="post">
    {% csrf_token %}
</form>
```

#### 5.1.3 模板继承

```django
<!-- base.html —— 定义页面骨架 -->
<!DOCTYPE html>
<html>
<head>
    <title>{% block title %}默认标题{% endblock %}</title>
    {% block extra_head %}{% endblock %}
</head>
<body>
    {% include 'header.html' %}      <!-- 包含公共组件 -->

    <main>
        {% block content %}{% endblock %}
    </main>

    {% include 'footer.html' %}
    {% block extra_js %}{% endblock %}
</body>
</html>

<!-- article_detail.html —— 只填充差异部分 -->
{% extends 'base.html' %}
{% block title %}{{ article.title }} - 我的博客{% endblock %}
{% block content %}
    <article>
        <h1>{{ article.title }}</h1>
        {{ article.body|custom_markdown|safe }}
    </article>
{% endblock %}
```

### 5.2 Tailwind CSS：原子化 CSS 完整指南

#### 5.2.1 为什么 Tailwind 是革命性的

传统 CSS：给元素起名字 → 在 CSS 文件中写样式 → 两处维护，改 HTML 时容易留下死 CSS。

Tailwind：在 HTML 中用预定义的类名直接描述样式，HTML 删掉了样式也随之消失。

```html
<!-- 传统方式：需要维护 HTML + CSS 两个文件 -->
<!-- HTML -->
<div class="card">
    <h2 class="card-title">标题</h2>
</div>
<!-- CSS 文件 -->
<style>
.card { background: white; border-radius: 8px; padding: 24px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
.card-title { font-size: 20px; font-weight: bold; margin-bottom: 8px; }
</style>

<!-- Tailwind 方式：样式直接在 HTML 中 -->
<div class="bg-white rounded-lg p-6 shadow-md">
    <h2 class="text-xl font-bold mb-2">标题</h2>
</div>
```

#### 5.2.2 Tailwind 类名速查表

以下是最常用的类，**你不需要死记硬背**，先过一遍知道能做什么，写的时候查文档即可。

**布局（Layout）：**
| 类名 | 效果 | 等价 CSS |
|------|------|---------|
| `flex` | `display: flex` | 弹性布局 |
| `grid` | `display: grid` | 网格布局 |
| `hidden` | `display: none` | 隐藏 |
| `container` | `max-width: 容器宽度; margin: auto` | 居中容器 |
| `flex-row` / `flex-col` | `flex-direction: row/column` | 主轴方向 |
| `items-center` | `align-items: center` | 垂直居中 |
| `justify-between` | `justify-content: space-between` | 两端对齐 |
| `gap-4` | `gap: 16px` | 间距（1=4px, 4=16px） |

**尺寸（Sizing）：**
| 类名 | 等价 CSS |
|------|---------|
| `w-full` | `width: 100%` |
| `w-1/2` | `width: 50%` |
| `h-screen` | `height: 100vh` |
| `max-w-lg` | `max-width: 512px` |
| `p-4` | `padding: 16px` |
| `px-6` | `padding-left/right: 24px` |
| `py-2` | `padding-top/bottom: 8px` |
| `m-0` | `margin: 0` |
| `mx-auto` | `margin-left/right: auto`（水平居中） |
| `mb-4` | `margin-bottom: 16px` |

**文字（Typography）：**
| 类名 | 等价 CSS |
|------|---------|
| `text-sm` / `text-base` / `text-lg` / `text-xl` / `text-2xl` | 字体大小 14/16/18/20/24px |
| `font-normal` / `font-semibold` / `font-bold` | 字重 |
| `text-gray-500` / `text-gray-900` | 颜色（50到900，数字越大越深） |
| `text-center` / `text-left` / `text-right` | 对齐 |
| `leading-relaxed` | `line-height: 1.625` |
| `truncate` | 溢出省略号 |

**颜色系统（最复杂也最常用）：**
| 类名格式 | 含义 |
|---------|------|
| `bg-white` / `bg-gray-100` | 背景色 |
| `text-blue-600` | 文字色 |
| `border-gray-200` | 边框色 |
| `hover:bg-blue-700` | 鼠标悬停时的背景色 |
| `dark:bg-gray-800` | 暗色模式下的背景色 |

**效果与交互：**
| 类名 | 等价 CSS |
|------|---------|
| `rounded-lg` | `border-radius: 8px` |
| `rounded-full` | `border-radius: 9999px`（圆形） |
| `shadow-sm` / `shadow-md` / `shadow-lg` | 阴影层次 |
| `opacity-50` | `opacity: 0.5` |
| `cursor-pointer` | `cursor: pointer` |
| `transition` / `transition-colors` | 过渡动画 |
| `hover:shadow-lg` | 悬停时变大阴影 |
| `focus:ring-2` | 聚焦时的光环 |

#### 5.2.3 Tailwind 值对应的真实像素

Tailwind 用 4px 为基本单位：

```
1  = 4px    2  = 8px    3  = 12px   4  = 16px
5  = 20px   6  = 24px   8  = 32px   10 = 40px
12 = 48px   16 = 64px   20 = 80px   24 = 96px
```

所以 `p-4` = 16px padding，`gap-2` = 8px 间距，`mb-6` = 24px 下边距。

#### 5.2.4 响应式前缀（断点）

```html
<!-- 手机（默认）→ 平板（md）→ 桌面（lg）自适应 -->
<div class="
    grid grid-cols-1       <!-- 手机：1 列 -->
    md:grid-cols-2          <!-- ≥768px：2 列 -->
    lg:grid-cols-3          <!-- ≥1024px：3 列 -->
    gap-4
">
```

所有 Tailwind 类都可以加断点前缀：`sm:`(640px)、`md:`(768px)、`lg:`(1024px)、`xl:`(1280px)、`2xl:`(1536px)。

#### 5.2.5 本项目 Tailwind 配置深度解读

```javascript
// frontend/tailwind.config.js
export default {
  // content: 告诉 Tailwind "去哪些文件里找 class 名"
  content: [
    "../templates/**/*.html",         // ** 表示任意层级的子目录
    "../blog/templates/**/*.html",
    "../accounts/templates/**/*.html",
    "../comments/templates/**/*.html",
    "../oauth/templates/**/*.html",
  ],

  // darkMode: 用什么方式切换暗色模式
  // 'class' 方式：在 <html class="dark"> 时启用
  // 'selector' 方式：在 <html data-theme="dark"> 时启用（本项目使用）
  darkMode: ['selector', '[data-theme="dark"]'],

  theme: {
    extend: {
      colors: {
        // 用 CSS 变量定义主题色 —— Django 后端可以直接切换配色！
        primary: {
          50: 'rgb(var(--color-primary-50) / <alpha-value>)',
          100: 'rgb(var(--color-primary-100) / <alpha-value>)',
          // ... up to 900
        },
        // 语义化颜色 —— 这些名字比 gray-500 更有含义
        muted: {
          DEFAULT: 'rgb(var(--muted) / <alpha-value>)',
          foreground: 'rgb(var(--muted-foreground) / <alpha-value>)',
        },
      },
      // 自定义动画
      animation: {
        'fade-in': 'fadeIn 0.3s ease-in-out',   // 用 class="animate-fade-in"
        'slide-up': 'slideUp 0.3s ease-out',
      },
    },
  },

  // 插件：@tailwindcss/typography 为 Markdown 渲染的文章内容提供排版样式
  plugins: [require('@tailwindcss/typography')],
}
```

**CSS 变量实现动态主题的完整链路：**

```
1. Django BlogSettings 模型中存储 color_scheme 字段（8种配色可选）
   ↓
2. Django 视图/上下文处理器将配色方案注入模板
   ↓
3. base.html 中根据 color_scheme 输出对应的 CSS 变量值
   <style>
     [data-color-scheme="purple"] {
       --color-primary-500: 124, 58, 237;  /* 紫色 */
     }
     [data-color-scheme="blue"] {
       --color-primary-500: 59, 130, 246;  /* 蓝色 */
     }
   </style>
   ↓
4. Tailwind 的 bg-primary-500 最终渲染为
   background-color: rgb(var(--color-primary-500));
   ↓
5. 用户切换配色 → data-color-scheme 属性改变 → 所有颜色联动变化
```

### 5.3 Alpine.js：15KB 的响应式框架完整指南

Alpine.js 提供了 Vue/React 的核心能力（响应式状态、条件渲染、列表渲染、事件处理），但不需要构建工具，直接在 HTML 中通过属性使用。

#### 5.3.1 三个最核心的概念

**x-data：定义响应式状态**

```html
<!-- x-data 中的对象就是该元素的"状态"，所有子元素都能访问 -->
<div x-data="{ open: false, count: 0, message: '你好' }">
    <!-- 这里可以用 open、count、message -->
</div>

<!-- 从 Django 模板注入初始数据 -->
<div x-data="{ comments: {{ comments_json|safe }}, loading: false }">
```

**x-bind 和 @：绑定属性与事件**

```html
<!-- x-bind:属性名="表达式" → 简写 :属性名="表达式" -->
<div :class="{ 'bg-green-500': isActive, 'bg-red-500': !isActive }"></div>
<input :disabled="loading" :placeholder="loading ? '提交中...' : '输入内容'" />
<button :aria-expanded="open.toString()">切换</button>

<!-- @事件名="表达式" → 事件监听 -->
<button @click="open = !open">切换</button>
<form @submit.prevent="submitForm">       <!-- .prevent = e.preventDefault() -->
<input @keyup.escape="open = false">      <!-- 按 Esc 关闭 -->
<button @click.outside="open = false">    <!-- 点击外部关闭（需要 focus 插件） -->
```

**x-show / x-if / x-for：条件与列表**

```html
<!-- x-show：用 display:none 控制显示隐藏（不销毁 DOM） -->
<div x-show="open">始终存在于 DOM 中，只是可能被隐藏</div>

<!-- x-if：真正创建/销毁 DOM（用于初始化成本高的元素） -->
<template x-if="user">
    <div>只有 user 不为 null 时才创建这个 div</div>
</template>

<!-- x-for：遍历数组 -->
<template x-for="(item, index) in items" :key="item.id">
    <li x-text="`${index + 1}. ${item.name}`"></li>
</template>
```

#### 5.3.2 所有 Alpine.js 指令速查表

| 指令 | 语法示例 | 作用 |
|------|---------|------|
| `x-data` | `x-data="{ open: false }"` | 声明响应式状态（作用域） |
| `x-init` | `x-init="fetchData()"` | 组件初始化时执行 |
| `x-show` | `x-show="open"` | 条件显示（CSS display） |
| `x-if` | `x-if="open"` | 条件渲染（真正创建/销毁） |
| `x-for` | `x-for="item in items"` | 列表渲染 |
| `x-text` | `x-text="message"` | 设置 textContent（防 XSS） |
| `x-html` | `x-html="htmlString"` | 设置 innerHTML（慎用） |
| `x-bind` / `:` | `:class="{ active: isActive }"` | 绑定属性 |
| `x-on` / `@` | `@click="handle"` | 事件监听 |
| `x-model` | `x-model="search"` | 双向数据绑定（表单） |
| `x-effect` | `x-effect="console.log(count)"` | 依赖变化时自动执行 |
| `x-ref` | `x-ref="input"` + `$refs.input` | 获取 DOM 元素引用 |
| `x-transition` | `x-transition.duration.500ms` | 进出动画 |
| `x-cloak` | `x-cloak` | 初始时隐藏，防止闪烁 |
| `$el` | `$el.value` | 当前 DOM 元素的引用 |
| `$dispatch` | `$dispatch('custom-event')` | 向父组件发送事件 |
| `$watch` | `$watch('open', val => ...)` | 监听状态变化 |

#### 5.3.3 本项目实际用法示例

```html
<!-- 暗色模式切换按钮（项目中实际存在） -->
<div x-data="{ darkMode: localStorage.getItem('theme') === 'dark' }"
     x-init="$watch('darkMode', val => {
         localStorage.setItem('theme', val ? 'dark' : 'light');
         document.documentElement.setAttribute('data-theme', val ? 'dark' : 'light');
     })">
    <button @click="darkMode = !darkMode"
            :class="darkMode ? 'text-yellow-400' : 'text-gray-500'"
            aria-label="切换暗色模式">
        <!-- 太阳/月亮图标 -->
    </button>
</div>

<!-- 评论表单（用 Alpine.js 管理提交状态） -->
<div x-data="{ body: '', submitting: false, error: '' }">
    <form @submit.prevent="
        submitting = true;
        error = '';
        fetch('/comment/', {
            method: 'POST',
            headers: { 'X-CSRFToken': csrfToken, 'Content-Type': 'application/json' },
            body: JSON.stringify({ body: body })
        })
        .then(r => r.json())
        .then(data => { body = ''; /* 刷新评论列表 */ })
        .catch(e => { error = e.message; })
        .finally(() => { submitting = false; })
    ">
        <textarea x-model="body" :disabled="submitting"></textarea>
        <button type="submit" :disabled="submitting || !body.trim()"
                x-text="submitting ? '提交中...' : '发表评论'"></button>
        <p x-show="error" x-text="error" class="text-red-500"></p>
    </form>
</div>
```

#### 5.3.4 三个 Alpine 插件

本项目使用了 3 个 Alpine 官方插件（`frontend/package.json` 中的依赖）：

- **Collapse**（`@alpinejs/collapse`）：让 `x-show` 切换时有平滑的展开/折叠动画
- **Focus**（`@alpinejs/focus`）：提供 `x-trap`（焦点陷阱，用于模态框的 Tab 键循环）和 `@click.outside`
- **Intersect**（`@alpinejs/intersect`）：提供 `x-intersect`，元素进入/离开视口时触发（用于图片懒加载、滚动动画）

```html
<!-- Collapse 插件：平滑展开/收起 -->
<div x-show="open" x-collapse>
    内容会平滑地展开和收起
</div>

<!-- Intersect 插件：懒加载 -->
<img x-intersect:enter="src = realSrc" :src="src" alt="">

<!-- Focus 插件：焦点陷阱（模态框内按 Tab 不会跑到外面） -->
<div x-trap.noscroll="modalOpen">
    <button>按钮1</button>
    <button>按钮2</button>
</div>
```

### 5.4 HTMX：用 HTML 属性做 AJAX 完整指南

HTMX 的核心理念是：**任何 HTML 元素都可以发 HTTP 请求，响应 HTML 片段直接插入 DOM。** 你不需要写 `fetch().then().innerHTML = ...` 这种 JavaScript。

#### 5.4.1 HTMX 核心属性速查表

| 属性 | 说明 | 示例 |
|------|------|------|
| `hx-get` | 发 GET 请求 | `hx-get="/articles/?page=2"` |
| `hx-post` | 发 POST 请求 | `hx-post="/comment/"` |
| `hx-put` / `hx-patch` / `hx-delete` | RESTful 操作 | — |
| `hx-trigger` | 触发事件 | `hx-trigger="click"` / `"load"` / `"revealed"` / `"every 10s"` |
| `hx-target` | 响应插入的目标元素 | `hx-target="#comments"` / `hx-target="this"` / `hx-target="next div"` |
| `hx-swap` | 响应插入的方式 | 见下表 |
| `hx-indicator` | 请求中的加载指示器 | `hx-indicator="#spinner"` |
| `hx-confirm` | 确认对话框 | `hx-confirm="确定删除吗？"` |
| `hx-push-url` | 更新浏览器 URL | `hx-push-url="true"` |
| `hx-headers` | 附加请求头 | `hx-headers='{"X-CSRFToken": "{{ csrf_token }}"}'` |
| `hx-vals` | 附加请求参数 | `hx-vals='{"article_id": 42}'` |

#### 5.4.2 hx-swap 的 6 种插入方式

```
假设目标元素是 <div id="target">旧内容</div>
响应内容是 <span>新内容</span>

innerHTML (默认): <div id="target"><span>新内容</span></div>  ← 替换内部
outerHTML:         <span>新内容</span>                         ← 整个替换掉
beforebegin:       <span>新内容</span><div id="target">旧内容</div>
afterbegin:        <div id="target"><span>新内容</span>旧内容</div>
beforeend:         <div id="target">旧内容<span>新内容</span></div>
afterend:          <div id="target">旧内容</div><span>新内容</span>
```

#### 5.4.3 hx-trigger 的触发方式

```html
<!-- 点击触发（默认） -->
<button hx-post="/like/" hx-trigger="click">点赞</button>

<!-- 页面加载时触发 -->
<div hx-get="/latest-articles/" hx-trigger="load"></div>

<!-- 元素进入视口时触发（无限滚动） -->
<div hx-get="/articles/?page=2" hx-trigger="revealed" hx-swap="afterend">
    滚动到这里自动加载更多...
</div>

<!-- 键盘事件 -->
<input hx-post="/search/" hx-trigger="keyup changed delay:500ms"
       hx-target="#results" />

<!-- 定时轮询（每 30 秒刷新一次） -->
<div hx-get="/notifications/" hx-trigger="every 30s"></div>

<!-- 组合触发：鼠标进入 + 每 5 秒 -->
<div hx-get="/stats/" hx-trigger="mouseenter, every 5s"></div>

<!-- 修饰符：延迟、节流 -->
<input hx-get="/search/" hx-trigger="keyup changed delay:300ms" />
<!-- delay:300ms → 停止输入300ms后才发请求（防抖） -->
```

#### 5.4.4 本项目实际示例

```html
<!-- 评论分页：点击"加载更多"追加到列表后面 -->
<button hx-get="/comments/?page={{ next_page }}"
        hx-target="#comment-list"
        hx-swap="beforeend"
        hx-trigger="click"
        hx-indicator="#loading-spinner">
    加载更多评论
</button>
<div id="loading-spinner" class="htmx-indicator">加载中...</div>

<!-- 点赞按钮：POST 请求 + CSRF 保护 -->
<button hx-post="{% url 'comment:like' comment.id %}"
        hx-headers='{"X-CSRFToken": "{{ csrf_token }}"}'
        hx-target="this"
        hx-swap="outerHTML">
    👍 {{ comment.like_count }}
</button>
<!-- 后端返回新的 <button> 元素（含更新的点赞数），直接替换当前按钮 -->

<!-- 搜索建议：输入时实时搜索 -->
<input hx-get="/search/suggest/"
       hx-trigger="keyup changed delay:200ms"
       hx-target="#suggestions"
       hx-indicator="#searching"
       name="q" />
<div id="suggestions"></div>
```

#### 5.4.5 HTMX 与 Django 的 CSRF 配合

Django 要求所有 POST/PUT/DELETE 请求携带 CSRF 令牌。HTMX 中这样做：

```html
<!-- 方式1：在每个 HTMX 元素上加 hx-headers -->
<button hx-post="/action/" hx-headers='{"X-CSRFToken": "{{ csrf_token }}"}'>提交</button>

<!-- 方式2：全局配置（在 base.html 中加一次，所有 HTMX 请求自动携带） -->
<script>
    document.body.addEventListener('htmx:configRequest', (event) => {
        event.detail.headers['X-CSRFToken'] = '{{ csrf_token }}';
    });
</script>
```

### 5.5 三种技术的分工与配合

| 技术 | 负责什么 | 怎么用 |
|------|---------|--------|
| **Tailwind CSS** | 页面样式 | HTML 中加类名 `bg-white p-4 rounded-lg` |
| **HTMX** | 数据获取与提交 | HTML 中加属性 `hx-post="/api/" hx-target="#result"` |
| **Alpine.js** | 前端交互状态 | HTML 中加属性 `x-data` `@click` `x-show` |

三种技术可以**在同一元素上配合使用**：

```html
<!-- 一个完整的交互：Alpine 管理 UI 状态 + HTMX 发请求 + Tailwind 管理样式 -->
<div x-data="{ liked: false, count: {{ likes }} }">
    <button hx-post="/like/{{ article.id }}/"
            hx-headers='{"X-CSRFToken": "{{ csrf_token }}"}'
            hx-swap="none"
            @click="liked = !liked; count += liked ? 1 : -1"
            :class="liked ? 'bg-red-500 text-white' : 'bg-gray-100 text-gray-700'"
            class="px-4 py-2 rounded-lg transition-colors duration-200">
        <span x-text="liked ? '❤️' : '🤍'"></span>
        <span x-text="count"></span>
    </button>
</div>
```

**为什么要三个小库而不是一个 React？**
- 没有构建工具也能用（Alpine 和 HTMX 都可以 CDN 引入）
- 每个库只做一件事，学习成本低
- 服务端渲染天然支持（SEO 友好）
- 不需要前后端分离 API
- 但对于复杂的前端应用（如在线 Excel），React/Vue 更合适

### 5.6 Vite：前端构建工具完整入门

#### 5.6.1 Vite 解决什么问题

在没有 Vite（以及之前的 Webpack）的时代，前端开发者手动处理这些事情：
- 多个 JS 文件的加载顺序和合并
- CSS 压缩和浏览器兼容前缀
- 开发时的热更新
- 生产环境的代码压缩和 Tree-shaking

Vite 自动化了这一切。

#### 5.6.2 Vite 的两个核心模式

**开发模式（`npm run dev`）：**
```
浏览器请求 main.js
  → Vite Dev Server 拦截
    → 直接返回源文件（不打包！）
      → 浏览器通过 ES Module (<script type="module">) 按需加载

结果：启动 < 1 秒，热更新 < 100ms
```

**生产模式（`npm run build`）：**
```
Vite 构建
  → Rollup 打包所有 JS/CSS
    → Terser 压缩 JS
    → CSSNano 压缩 CSS
    → 文件名加 hash（main-a3f8e2.js）
      → 输出到 blog/static/blog/dist/
```

#### 5.6.3 frontend/ 目录结构

```
frontend/
├── package.json          # 依赖声明 + npm scripts
├── package-lock.json     # 锁定依赖版本（npm ci 时确保一致性）
├── vite.config.js        # Vite 构建配置
├── tailwind.config.js    # Tailwind 配置
├── postcss.config.js     # PostCSS 配置（自动加载 autoprefixer + tailwind）
├── node_modules/         # 安装的 npm 包（不提交到 git）
└── src/
    ├── main.js           # 入口文件：导入 Tailwind CSS 和 Alpine/HTMX
    ├── styles/
    │   └── main.css      # Tailwind 指令和自定义样式
    └── components/       # 自定义 JS 组件
        ├── backToTop.js
        ├── darkMode.js
        ├── imageLightbox.js
        └── ...
```

#### 5.6.4 入口文件与导入机制

```javascript
// frontend/src/main.js —— Vite 构建的入口

// ① 导入 Tailwind CSS（Vite 会自动处理 @tailwind 指令）
import './styles/main.css'

// ② 导入 Alpine.js 及其插件
import Alpine from 'alpinejs'
import collapse from '@alpinejs/collapse'
import focus from '@alpinejs/focus'
import intersect from '@alpinejs/intersect'

Alpine.plugin(collapse)
Alpine.plugin(focus)
Alpine.plugin(intersect)
window.Alpine = Alpine
Alpine.start()

// ③ 导入 HTMX（HTMX 是自执行的，import 即可）
import 'htmx.org'

// ④ 导入自定义组件
import { initBackToTop } from './components/backToTop.js'
import { initDarkMode } from './components/darkMode.js'
// ...
document.addEventListener('DOMContentLoaded', () => {
    initBackToTop()
    initDarkMode()
    // ...
})
```

```css
/* frontend/src/styles/main.css */
@tailwind base;       /* 基础样式重置 */
@tailwind components; /* 组件类（可以在下面自定义） */
@tailwind utilities;  /* 所有原子化工具类 */

/* 自定义组件类（用 @apply 组合多个原子类） */
@layer components {
    .btn-primary {
        @apply bg-primary-500 text-white px-4 py-2 rounded-lg
               hover:bg-primary-600 transition-colors duration-200;
    }
}
```

#### 5.6.5 Vite 配置逐行解读

```javascript
// frontend/vite.config.js
import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
  build: {
    outDir: '../blog/static/blog/dist',    // 输出到 Django 静态目录
    emptyOutDir: true,                     // 每次构建前清空输出目录
    manifest: true,                        // 生成 .vite/manifest.json
                                           // Django 用它查找带哈希的文件名
    minify: 'terser',                      // 用 terser 压缩 JS
    cssMinify: true,                       // 用 cssnano 压缩 CSS
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'src/main.js'),  // 入口文件
      },
      output: {
        entryFileNames: 'js/[name]-[hash].js',   // JS 输出命名模式
        chunkFileNames: 'js/[name]-[hash].js',
        assetFileNames: (assetInfo) => {
          if (assetInfo.name.endsWith('.css')) return 'css/[name]-[hash][extname]';
          return 'assets/[name]-[hash][extname]';
        },
      },
    },
  },
  server: {
    port: 5173,                   // 开发服务器端口
    host: true,                   // 允许局域网访问（手机测试用）
    cors: true,                   // 允许 Django 跨域请求开发服务器
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),             // import '@/' = 'src/'
      '@components': path.resolve(__dirname, 'src/components'),
    },
  },
  css: {
    postcss: './postcss.config.js',  // PostCSS 配置
  },
});
```

#### 5.6.6 npm 依赖管理：dependencies vs devDependencies

```json
// frontend/package.json
{
  "dependencies": {
    "alpinejs": "^3.15.12",              // ^3.15.12 = >=3.15.12 且 <4.0.0
    "@alpinejs/collapse": "^3.15.12",    // 运行时需要的包
    "@alpinejs/focus": "^3.15.12",
    "@alpinejs/intersect": "^3.15.12"
  },
  "devDependencies": {
    "tailwindcss": "^3.4.1",             // 只在构建时需要
    "vite": "^6.4.3",                    // 开发/构建工具
    "postcss": "^8.5.15",
    "autoprefixer": "^10.5.0",
    "terser": "^5.48.0",                 // JS 压缩
    "cssnano": "^7.1.9",                 // CSS 压缩
    "htmx.org": "^2.0.10",
    "@tailwindcss/typography": "^0.5.19" // Tailwind 排版插件
  }
}
```

**`dependencies` vs `devDependencies`：** 对于本项目这种"构建出静态文件丢给 Django 用"的模式，这个区分不太重要——因为只用到构建产物。但如果你开发的是一个 npm 包给别人用，`dependencies` 会随包一起安装，`devDependencies` 只在你本地开发时安装。

#### 5.6.7 实际操作：在本地构建前端

```bash
# 进入前端目录
cd frontend/

# 安装依赖（严格按照 package-lock.json）
npm ci

# 开发模式：启动热更新服务器（边改代码边看效果）
npm run dev

# 生产模式：构建压缩后的静态文件
npm run build

# 构建产物位置
ls blog/static/blog/dist/
# css/main-a1b2c3d.css
# js/main-e4f5g6h.js
# .vite/manifest.json
```

### 5.7 PostCSS：CSS 后处理流水线

PostCSS 是一个 CSS 处理平台，本身不做任何事情，但通过插件可以：

```
你写的 CSS → [PostCSS] → [Autoprefixer: 添加浏览器前缀] → [Tailwind CSS: 处理 @tailwind 指令] → [CSSNano: 压缩] → 最终 CSS
```

```javascript
// frontend/postcss.config.js
export default {
  plugins: {
    tailwindcss: {},       // 处理 @tailwind 指令，生成原子类
    autoprefixer: {},      // 自动添加 -webkit-, -moz- 等浏览器前缀
    ...(process.env.NODE_ENV === 'production' ? {
      cssnano: {           // 生产环境压缩 CSS
        preset: 'advanced' // 使用高级优化（合并重复规则、缩短颜色值等）
      }
    } : {})
  }
}
```

**Autoprefixer 示例：**
```css
/* 你写的 */
.card { user-select: none; }

/* Autoprefixer 输出 */
.card {
    -webkit-user-select: none;  /* Safari */
    -moz-user-select: none;     /* Firefox */
    user-select: none;          /* 标准 */
}
```

你不需要手动查"user-select 需要哪些前缀"——Autoprefixer 根据 [Can I Use](https://caniuse.com) 的数据自动决定。

---

## 6. Markdown 内容处理与安全

### 6.1 Markdown 编辑器

本项目使用 `django-mdeditor`（基于 Editor.md），为 Django Admin 和前端提供了所见即所得的 Markdown 编辑器。它的模型字段定义在 `blog/models.py` 第 77 行：

```python
body = MDTextField(_('body'))
```

`MDTextField` 是一个自定义的 Django 模型字段，在数据库中存储原始 Markdown 文本，在 Admin 中显示为富文本编辑器。

### 6.2 Markdown 到 HTML 的转换

```python
# djangoblog/utils.py 第 103-126 行
class CommonMarkdown:
    @staticmethod
    def _convert_markdown(value):
        md = markdown.Markdown(extensions=[
            'extra',       # 表格、代码块、脚注等扩展语法
            'codehilite',  # 代码语法高亮（底层用 Pygments）
            'toc',         # 自动生成目录（从标题提取）
            'tables',      # 表格支持
        ])
        body = md.convert(value)
        toc = md.toc        # 提取出来的目录结构
        return body, toc
```

**关键设计：toc 的分离。** `get_markdown_with_toc()` 同时返回正文 HTML 和目录 HTML。目录用于文章页面的侧边导航，正文用于主内容区。这是一个很好的接口设计——调用者可以根据场景选择是否需要 toc。

### 6.3 代码高亮原理

Pygments 是 Python 生态中最流行的语法高亮库。它的工作流程：

1. 识别代码语言（` ```python ` → Python）
2. 将代码拆分成 Token（关键字、字符串、注释、函数名...）
3. 为每个 Token 类型分配 CSS class
4. `codehilite` 扩展将 Token 转为带 class 的 `<span>` 标签

最终生成的 HTML 是：
```html
<div class="codehilite">
  <pre><span class="k">def</span> <span class="nf">hello</span><span class="p">():</span>
      <span class="k">print</span><span class="p">(</span><span class="s2">"hello"</span><span class="p">)</span></pre>
</div>
```

再配合 Pygments 生成的 CSS，代码就有了 IDE 般的着色效果。

### 6.4 XSS 防护：bleach 安全清洗

**Markdown 可以内嵌 HTML**，这意味着恶意用户可以在评论或文章内容中注入 `<script>alert('XSS')</script>` 这样的代码。

```python
# djangoblog/utils.py 第 229-292 行
ALLOWED_TAGS = ['a', 'abbr', 'b', 'blockquote', 'code', 'em', 'h1', 'h2', 'h3',
                'h4', 'h5', 'h6', 'p', 'img', 'table', 'pre', ...]

ALLOWED_ATTRIBUTES = {
    'a': ['href', 'title', 'rel'],
    'img': ['src', 'alt', 'title', 'width', 'height'],
    ...
}

ALLOWED_PROTOCOLS = ['http', 'https', 'mailto']    # 防止 javascript: 协议

def sanitize_html(html):
    return bleach.clean(html, tags=ALLOWED_TAGS, attributes=ALLOWED_ATTRIBUTES,
                        protocols=ALLOWED_PROTOCOLS, strip=True)
```

**白名单策略**是安全领域的黄金法则："定义什么可以，其余全部拒绝"比"定义什么不可以，其余全部放行"安全得多。`bleach` 会把所有不在白名单中的标签和属性剔除，并移除 `javascript:` 等危险协议。

本项目还额外做了一道防线——`class_filter` 函数（第 248-254 行），只允许代码高亮相关的 CSS class 通过，防止攻击者通过 class 注入恶意的 CSS 样式。

---

## 7. 搜索系统：从中文分词到倒排索引

### 7.1 全文搜索为什么不能用 LIKE？

很多初学者用 `LIKE '%关键词%'` 做搜索。这在几百条数据时能工作，但：

```sql
-- 这种写法在生产环境是灾难
SELECT * FROM blog_article WHERE body LIKE '%Django%';

-- 问题1：全表扫描。MySQL 无法使用索引，100万篇文章就要读100万行
-- 问题2："搜索 Django 教程"包含"Django"和"教程"两个词
--        LIKE 完全无法处理这种需求
-- 问题3：没有相关性排序。哪篇文章更相关？不知道
-- 问题4：不区分大小写需要额外处理
```

**举个例子帮你直观感受：**

你在图书馆找"Python web 开发"的书。LIKE 的做法是：管理员把 100 万本书一本本翻一遍，看哪本书的任意一页包含这三个词。倒排索引的做法是：管理员事先建好了索引卡片——"Python"出现在书 1/5/8，"web"出现在书 1/3/7，"开发"出现在书 1/2/8——然后用 1 秒钟取交集，告诉你书 1 最相关。

### 7.2 倒排索引：搜索引擎的心脏

**倒排索引**（Inverted Index）是全文搜索的核心数据结构：

```
【正常索引】（你数据库里存的）
文档1 → "Django是一个Python Web框架..."
文档2 → "Python基础教程..."
文档3 → "Flask和Django比较..."

【倒排索引】（搜索引擎建的）
"Django"     → [doc1, doc3]     ← 词 → 文档ID列表
"Python"     → [doc1, doc2]
"教程"       → [doc2]
"框架"       → [doc1]
"Flask"      → [doc3]

搜索 "Django Python"
  → 查 "Django" → [doc1, doc3]
  → 查 "Python" → [doc1, doc2]
  → 取交集 → [doc1]
  → doc1 得分最高（两个词都命中）
```

### 7.3 中文分词：为什么是最大的难点

英文："I love Python" → `["I", "love", "Python"]` （空格分词，简单直接）

中文："我爱北京天安门" → 应该是 `["我", "爱", "北京", "天安门"]`，但计算机怎么知道"北京"是一个词而不是"北"和"京"？

```
错误分词1: 我/爱北/京天/安门  → 搜索"北京"搜不到这篇文章
错误分词2: 我爱/北京/天安/门    → 搜索"天安门"搜不到
正确分词: 我/爱/北京/天安门
```

中文分词有两大流派：

#### 7.3.1 jieba：Python 中的中文分词利器

```bash
pip install jieba
```

```python
import jieba

# 精确模式（默认，最常用）
jieba.cut("我爱北京天安门")
# → ['我', '爱', '北京', '天安门']

# 全模式（把句子中所有可能的词都找出来）
jieba.cut("我爱北京天安门", cut_all=True)
# → ['我', '爱', '北京', '天安', '天安门']

# 搜索引擎模式（在精确模式基础上再切分长词）
jieba.cut_for_search("我爱北京天安门")
# → ['我', '爱', '北京', '天安', '天安门']

# 添加自定义词典（如果你有特定领域的词）
jieba.add_word("Django框架")
jieba.cut("Django框架很好用")
# → ['Django框架', '很', '好用']
```

**jieba 的工作原理（不需要全理解，知道即可）：**

1. 加载内置词典（包含几十万条中文词及其词频）
2. 基于**前缀词典**快速构建句子所有可能的分词路径
3. 用**动态规划**找到概率最大的分词组合
4. 对未登录词（词典中没有的词）使用 **HMM（隐马尔可夫模型）** 识别

本项目中 jieba 通过 `ChineseAnalyzer` 嵌入到 Whoosh 中：

```python
# djangoblog/whoosh_cn_backend.py 第 25 行
from jieba.analyse import ChineseAnalyzer

# 第 188-189 行：Whoosh 在索引和搜索时都用 jieba 分词
schema_fields[field_class.index_fieldname] = TEXT(
    stored=True, analyzer=ChineseAnalyzer(),
    field_boost=field_class.boost, sortable=True)
```

#### 7.3.2 IK 分析器：Elasticsearch 的中文分词方案

IK 是 Elasticsearch 生态中最流行的中文分词插件。**它不是 Python 库，而是一个 Java 插件**（因为 Elasticsearch 是 Java 写的）。

**安装 IK 插件：**

```bash
# Elasticsearch 容器中
elasticsearch-plugin install \
  https://release.infinilabs.com/analysis-ik/stable/elasticsearch-analysis-ik-8.6.1.zip
```

本项目的 CI 中正是这样安装的（`.github/workflows/django.yml` 第 139-141 行）。

**IK 的两种模式：**

```python
# blog/documents.py 第 175-176 行
body = Text(analyzer='ik_max_word', search_analyzer='ik_smart')
title = Text(analyzer='ik_max_word', search_analyzer='ik_smart')
```

```
ik_max_word（索引时用，细粒度）：
"中华人民共和国"
  → 中华人民共和国 / 中华人民 / 中华 / 华人 / 人民共和国 / 人民 / 共和国 / 共和 / 国
  → 切得越细，搜索覆盖面越广

ik_smart（搜索时用，粗粒度）：
"中华人民共和国"
  → 中华人民共和国
  → 用户搜"中华"会匹配 ik_max_word 索引的"中华"，但用 ik_smart 分"中华人民共和国"本身
```

**为什么索引和搜索用不同的分词器？**
- 索引用细粒度 → 你写"Django"时，文章中的"Django框架搭建教程"能被找到
- 搜索用粗粒度 → 用户输入"Django框架"不会拆成"Django"+"框架"再分别查，而是优先查完整匹配

### 7.4 django-haystack：给搜索加一层抽象

Haystack 的核心价值：**切换搜索引擎不需要改业务代码**。

#### 7.4.1 安装与配置

```bash
pip install django-haystack
```

```python
# settings.py 中添加
INSTALLED_APPS = [
    ...
    'haystack',
]

# 开发环境用 Whoosh
HAYSTACK_CONNECTIONS = {
    'default': {
        'ENGINE': 'djangoblog.whoosh_cn_backend.WhooshEngine',  # 自定义后端
        'PATH': os.path.join(BASE_DIR, 'whoosh_index'),          # 索引文件存放位置
    },
}

# 实时更新索引（数据变更后自动更新搜索索引）
HAYSTACK_SIGNAL_PROCESSOR = 'haystack.signals.RealtimeSignalProcessor'
```

#### 7.4.2 SearchIndex：定义哪些字段参与搜索

Haystack 的核心概念是 **SearchIndex**——它定义了"模型的哪些字段要建立搜索索引"：

```python
# 搜索时需要创建一个 search_indexes.py
from haystack import indexes
from blog.models import Article

class ArticleIndex(indexes.SearchIndex, indexes.Indexable):
    # document=True 表示这是主搜索字段（用户输入关键词匹配这个字段）
    text = indexes.CharField(document=True, use_template=True)

    # 附加字段：用于过滤和排序
    title = indexes.CharField(model_attr='title')
    author = indexes.CharField(model_attr='author')
    pub_time = indexes.DateTimeField(model_attr='pub_time')

    def get_model(self):
        return Article

    def index_queryset(self, using=None):
        """只索引已发布的文章"""
        return self.get_model().objects.filter(status='p')
```

`use_template=True` 意味着使用模板文件来指定 text 字段的内容：

```django
<!-- templates/search/indexes/blog/article_text.txt -->
{{ object.title }}
{{ object.body }}
{{ object.author.username }}
{{ object.category.name }}
{% for tag in object.tags.all %}
{{ tag.name }}
{% endfor %}
```

**这个模板会被渲染成纯文本，然后分词建索引。** 这就是为什么搜索"作者名"也能搜到文章——作者名在这个模板中被包含了。

#### 7.4.3 使用 Haystack 的 API

```python
from haystack.query import SearchQuerySet

# 基础搜索
results = SearchQuerySet().filter(content='Django 教程')

# 过滤已发布的文章
results = SearchQuerySet().filter(content='Django').filter(status='p')

# 按日期排序
results = SearchQuerySet().filter(content='Django').order_by('-pub_time')

# 高亮
results = SearchQuerySet().filter(content='Django').highlight()

# 在模板中使用
for result in results:
    print(result.object)            # 原始 Django 模型对象
    print(result.title)             # 标题
    print(result.highlighted)       # 高亮后的文本片段
```

### 7.5 深入 Whoosh 后端：本项目的自定义实现

本项目的 Whoosh 后端 `djangoblog/whoosh_cn_backend.py` 继承了 Haystack 的标准 Whoosh 后端，做了中文化改造。

#### 7.5.1 索引 Schema 的自动构建

```python
# djangoblog/whoosh_cn_backend.py 第 147-200 行
def build_schema(self, fields):
    schema_fields = {
        'id': WHOOSH_ID(stored=True, unique=True),       # 文档唯一标识
        'django_ct': WHOOSH_ID(stored=True),              # 内容类型（app.model）
        'django_id': WHOOSH_ID(stored=True),              # Django 对象 ID
    }

    for field_name, field_class in fields.items():
        if field_class.field_type in ['date', 'datetime']:
            schema_fields[field_name] = DATETIME(stored=True, sortable=True)
        elif field_class.field_type == 'integer':
            schema_fields[field_name] = NUMERIC(stored=True, numtype=int)
        elif field_class.field_type == 'boolean':
            schema_fields[field_name] = BOOLEAN(stored=True)
        else:
            # 文本字段：使用 ChineseAnalyzer（jieba 分词）
            schema_fields[field_name] = TEXT(
                stored=True,
                analyzer=ChineseAnalyzer(),   # ← 关键：中文分词
                field_boost=field_class.boost,
                sortable=True
            )

    return (content_field_name, Schema(**schema_fields))
```

**这段代码展示了"从元数据生成配置"的编程模式。** 根据 Haystack 的 field 定义自动生成 Whoosh 的 Schema，上层（Haystack API）完全不需要关心底层（Whoosh）的 Schema 格式。

#### 7.5.2 搜索结果的高亮处理

```python
# djangoblog/whoosh_cn_backend.py 第 729-792 行（_process_results 方法中）

# 标题高亮：在标题中标记搜索词
if 'title' in additional_fields and additional_fields['title']:
    for term in query_string.split():
        if len(term) >= 2:   # 忽略单字（中文单字太常见）
            title_text = re.sub(
                r'(' + re.escape(term) + r')',
                r'<mark>\1</mark>',       # 用 <mark> 标签包裹匹配词
                title_text,
                flags=re.IGNORECASE
            )

# 正文高亮：提取关键词周围的上下文
if 'body' in additional_fields and additional_fields['body']:
    match_pos = plain_text.lower().find(term.lower())
    if match_pos >= 0:
        start = max(0, match_pos - 150)          # 前150字
        end = min(len(plain_text), match_pos + 350)  # 后350字
        snippet = plain_text[start:end]           # 截取片段

        # 对片段中的关键词做高亮
        for term in query_string.split():
            if len(term) >= 2:
                snippet = re.sub(
                    r'(' + re.escape(term) + r')',
                    r'<mark>\1</mark>',
                    snippet,
                    flags=re.IGNORECASE
                )
```

**这里的关键设计：** 不返回完整文章（太长），而是返回关键词周围 500 字的上下文片段。就像 Google 搜索结果下面那段简短描述一样。

### 7.6 深入 Elasticsearch 后端

Elasticsearch 是 Java 编写的分布式搜索引擎，本项目的 ES 后端使用 `elasticsearch-dsl` Python 库。

#### 7.6.1 ElasticsearchDocument 定义

```python
# blog/documents.py 第 174-202 行
class ArticleDocument(Document):
    # 中文分词配置：索引用 ik_max_word，搜索用 ik_smart
    body = Text(analyzer='ik_max_word', search_analyzer='ik_smart')
    title = Text(analyzer='ik_max_word', search_analyzer='ik_smart')

    # 嵌套对象（author/author.nickname）
    author = Object(properties={
        'nickname': Text(analyzer='ik_max_word', search_analyzer='ik_smart'),
        'id': Integer()
    })
    category = Object(properties={
        'name': Text(analyzer='ik_max_word', search_analyzer='ik_smart'),
        'id': Integer()
    })
    # tags 是数组
    tags = Object(properties={
        'name': Text(analyzer='ik_max_word', search_analyzer='ik_smart'),
        'id': Integer()
    })

    pub_time = Date()
    status = Text()
    type = Text()

    class Index:
        name = 'blog'
        settings = {
            "number_of_shards": 1,     # 分片数（单节点用1）
            "number_of_replicas": 0    # 副本数（单节点不需要副本）
        }
```

**ES 中的 Document 对应数据库中的一行，Index 对应一张表。**

#### 7.6.2 索引数据的转换

```python
# blog/documents.py 第 221-243 行
def convert_to_doc(self, articles):
    return [
        ArticleDocument(
            meta={'id': article.id},
            body=article.body,                    # Markdown 原文
            title=article.title,
            author={'nickname': article.author.username, 'id': article.author.id},
            category={'name': article.category.name, 'id': article.category.id},
            tags=[{'name': t.name, 'id': t.id} for t in article.tags.all()],
            pub_time=article.pub_time,
            status=article.status,
            type=article.type,
            views=article.views,
            article_order=article.article_order
        )
        for article in articles
    ]
```

**Django Model 对象 → Elasticsearch Document → JSON → ES 索引。** 这就是数据从关系数据库流向搜索引擎的管道。

#### 7.6.3 Bool 查询与相关性排序

```python
# djangoblog/elasticsearch_backend.py 第 88-103 行
q = Q('bool',
      should=[
          Q('match', body=suggestion),     # 正文匹配
          Q('match', title=suggestion),    # 标题匹配
      ],
      minimum_should_match=1  # 标题或正文至少匹配一个
)

search = ArticleDocument.search() \
    .query('bool', filter=[q]) \
    .filter('term', status='p') \           # 只搜已发布的
    .filter('term', type='a') \             # 只搜文章（排除页面）
    .highlight('title', 'body',
               fragment_size=150,
               number_of_fragments=3,       # 最多返回3个高亮片段
               pre_tags=['<mark>'],
               post_tags=['</mark>'])

results = search.source(False)[start_offset:end_offset].execute()
```

**ES 的 bool 查询是搜索的灵魂：**
- `must`：必须匹配（AND）
- `should`：应该匹配（OR，可设置 minimum_should_match）
- `must_not`：必须不匹配（NOT）
- `filter`：过滤（不影响得分，但更快）

本项目用 `should` 做 OR 查询（标题或正文匹配即可），用 `filter` 做过滤（状态和类型不影响相关性得分）。

#### 7.6.4 搜索建议：你打错字了我也能找到

```python
# djangoblog/elasticsearch_backend.py 第 57-72 行
@staticmethod
def get_suggestion(query: str) -> str:
    search = ArticleDocument.search() \
        .query("match", body=query) \
        .suggest('suggest_search', query, term={'field': 'body'}) \
        .execute()

    keywords = []
    for suggest in search.suggest.suggest_search:
        if suggest["options"]:
            keywords.append(suggest["options"][0]["text"])  # ES 的建议词
        else:
            keywords.append(suggest["text"])                 # 没建议就用原词
    return ' '.join(keywords)
```

用户输入"Djagno"（打错字了），ES 的 suggest API 返回"Django"（正确拼写），然后用"Django"重新搜索。这就是"你是不是想找：Django"功能。

### 7.7 如何在开发环境中实际使用

**使用 Whoosh（最简单，推荐开发用）：**

```bash
# 1. 确认配置正确（settings.py 中未设置 ELASTICSEARCH_DSL）

# 2. 创建/更新搜索索引
python manage.py rebuild_index
# 这条命令会：
#   - 删除旧的索引文件（whoosh_index/ 目录）
#   - 遍历所有文章，分词，建立倒排索引
#   - 生成 whoosh_index/ 下的索引文件

# 3. 以后文章有更新，Haystack 会自动更新索引（因为配置了 RealtimeSignalProcessor）

# 4. 在代码中搜索
from haystack.query import SearchQuerySet
results = SearchQuerySet().filter(content='Python')
for r in results:
    print(r.title)
```

**使用 Elasticsearch（功能更强，生产推荐）：**

```bash
# 1. 启动 Elasticsearch（Docker 方式）
docker run -d --name es -p 9200:9200 \
  -e "discovery.type=single-node" \
  -e "xpack.security.enabled=false" \
  elasticsearch:8.6.1

# 2. 安装 IK 分词器
docker exec es elasticsearch-plugin install \
  https://release.infinilabs.com/analysis-ik/stable/elasticsearch-analysis-ik-8.6.1.zip
docker restart es

# 3. 确认 ES 运行正常
curl http://localhost:9200

# 4. 在 settings.py 中取消 ELASTICSEARCH_DSL 配置的注释

# 5. 重建索引
python manage.py build_index
```

### 7.8 搜索系统的设计总结

1. **倒排索引是核心数据结构**——搜索引擎不是扫描全文，而是查预先建好的"词→文档"映射表
2. **中文分词是中文搜索的最大挑战**——jieba（Python）/ IK（Java）各有所长
3. **抽象层让你灵活切换引擎**——Haystack 让上层代码不依赖具体搜索引擎
4. **高亮让搜索结果可读**——返回关键词前后的上下文片段，而非完整文章
5. **搜索建议提高容错性**——用户打错字也能找到想要的内容

---

## 8. 插件系统：从零搭建可扩展架构

### 8.1 先理解问题：没有插件的世界

假设你想为博客文章底部添加"版权声明"功能。在没有插件系统时，你需要：

1. 找到渲染文章详情的模板文件
2. 在模板中硬编码版权声明的 HTML
3. 部署新代码

如果后来又想要"阅读时间"、"相关推荐"、"SEO 优化"——每个功能都要直接修改核心代码。代码越来越臃肿，不同功能逻辑纠缠在一起。

**有插件系统后：** 每个功能是一个独立的插件文件夹，启用/禁用只需要修改一行配置。新贡献者写插件时不需要理解整个项目。

### 8.2 设计思路：Hook（钩子）模式

插件的本质是"在系统运行的特定时机，执行插件注册的代码"。这些特定时机就是 Hook。

```
系统运行流程：
  启动 → [Hook: 插件初始化] → 路由 → [Hook: 请求前] → View → [Hook: 内容渲染] → 响应
```

本项目定义了两类 Hook：

- **Action Hook**：触发一个事件，不关心返回值。像"广播通知"——文章发布后通知百度收录。
- **Filter Hook**：对数据做加工，返回处理后的值。像"流水线"——把文章内容传给插件 1 加工，再传给插件 2 加工，最后得到最终输出。

### 8.3 从零实现一个 Hook 系统

核心代码不到 50 行（`djangoblog/plugin_manage/hooks.py`）：

```python
# hooks.py —— 核心只有 3 个函数 + 1 个字典
_hooks = {}  # 全局注册表：{'hook_name': [callback1, callback2, ...]}

def register(hook_name: str, callback: callable):
    """注册一个钩子回调"""
    if hook_name not in _hooks:
        _hooks[hook_name] = []
    _hooks[hook_name].append(callback)
    logger.debug(f"Registered hook '{hook_name}' with callback '{callback.__name__}'")

def run_action(hook_name: str, *args, **kwargs):
    """执行 Action Hook——按注册顺序依次执行，忽略返回值"""
    if hook_name in _hooks:
        for callback in _hooks[hook_name]:
            try:
                callback(*args, **kwargs)
            except Exception as e:
                logger.error(f"Error in hook '{hook_name}': {e}")

def apply_filters(hook_name: str, value, *args, **kwargs):
    """执行 Filter Hook——把 value 传给每个回调，返回处理后的值"""
    if hook_name in _hooks:
        for callback in _hooks[hook_name]:
            try:
                value = callback(value, *args, **kwargs)
            except Exception as e:
                logger.error(f"Error in filter '{hook_name}': {e}")
    return value
```

**这 50 行代码是整个插件系统的基石。** 你可以这样理解：

- `register()` = 插线板（把设备插上去）
- `run_action()` = 开关（按下后所有插在上面的设备工作，不管结果）
- `apply_filters()` = 流水线（原料依次经过每台机器加工，出来是成品）

#### 使用示例：

```python
# === 插件注册 ===
def my_copyright_notice(content, **kwargs):
    return content + '<div class="copyright">转载请注明出处</div>'

hooks.register('article_content', my_copyright_notice)

# === 在视图/模板中调用 ===
# views.py 中
from djangoblog.plugin_manage import hooks

def article_detail(request, article_id):
    article = get_object_or_404(Article, pk=article_id)

    # 渲染文章内容
    content = render_markdown(article.body)

    # 应用所有注册到 'article_content' 的 filter 插件
    content = hooks.apply_filters('article_content', content, article=article)

    return render(request, 'detail.html', {'content': content})

# 最终输出 = Markdown 渲染的 HTML + 版权声明 + 阅读时间 + 推荐链接 + ...
# 而视图代码完全不需要知道有哪些插件！
```

### 8.4 本项目的 Hook 常量定义

```python
# djangoblog/plugin_manage/hook_constants.py
# 文章生命周期事件
ARTICLE_DETAIL_LOAD = 'article_detail_load'   # 文章详情页加载时
ARTICLE_CREATE = 'article_create'             # 文章创建时
ARTICLE_UPDATE = 'article_update'             # 文章更新时
ARTICLE_DELETE = 'article_delete'             # 文章删除时

# 文章内容处理（最重要的 Filter Hook）
ARTICLE_CONTENT_HOOK_NAME = "the_content"      # 文章正文渲染时

# 页面位置 Hook（7 个位置可以插入 HTML 组件）
POSITION_HOOKS = {
    'article_top': 'article_top_widgets',        # 文章顶部
    'article_bottom': 'article_bottom_widgets',   # 文章底部
    'sidebar': 'sidebar_widgets',                 # 侧边栏
    'header': 'header_widgets',                   # 页头
    'footer': 'footer_widgets',                   # 页脚
    'comment_before': 'comment_before_widgets',    # 评论区前
    'comment_after': 'comment_after_widgets',      # 评论区后
}

# 资源注入 Hook
HEAD_RESOURCES_HOOK = 'head_resources'        # 向 <head> 注入 CSS/JS
BODY_RESOURCES_HOOK = 'body_resources'        # 向 <body> 底部注入 JS
```

### 8.5 BasePlugin 基类深度解析

`djangoblog/plugin_manage/base_plugin.py` 定义了所有插件的基类，约 200 行但设计精良。

```python
class BasePlugin:
    # === 元数据——每个插件必须定义 ===
    PLUGIN_NAME = None           # 插件名称（必须定义！）
    PLUGIN_DESCRIPTION = None    # 插件描述
    PLUGIN_VERSION = None        # 版本号
    PLUGIN_AUTHOR = None         # 作者

    # === 插件配置 ===
    SUPPORTED_POSITIONS = []     # 插件支持在哪些位置显示
    DEFAULT_PRIORITY = 100       # 默认优先级（数字越小越靠前）
    POSITION_PRIORITIES = {}     # 各位置自定义优先级

    def __init__(self):
        # 验证元数据
        if not all([self.PLUGIN_NAME, self.PLUGIN_DESCRIPTION, self.PLUGIN_VERSION]):
            raise ValueError("Plugin metadata must be defined.")

        # 自动发现插件所在目录（用 inspect 获取子类文件的路径）
        self.plugin_dir = Path(inspect.getfile(self.__class__)).parent
        self.plugin_slug = self.plugin_dir.name

        # 调用子类的初始化钩子
        self.init_plugin()
        # 调用子类的注册钩子
        self.register_hooks()

    # === 核心方法——子类按需重写 ===

    def init_plugin(self):
        """初始化逻辑（如连接外部服务）"""
        logger.info(f'{self.PLUGIN_NAME} initialized.')

    def register_hooks(self):
        """注册钩子（子类在这里调用 hooks.register）"""
        pass

    # === 位置渲染系统 ===

    def render_position_widget(self, position, context, **kwargs):
        """统一的渲染入口：根据位置渲染插件组件"""
        if position not in self.SUPPORTED_POSITIONS:
            return None  # 不支持这个位置

        if not self.should_display(position, context, **kwargs):
            return None  # 条件不满足（如首页不显示）

        # 动态调用 render_{position}_widget 方法
        method_name = f'render_{position}_widget'
        if hasattr(self, method_name):
            html = getattr(self, method_name)(context, **kwargs)
            if html:
                priority = self.POSITION_PRIORITIES.get(position, self.DEFAULT_PRIORITY)
                return {
                    'html': html,
                    'priority': priority,
                    'plugin_name': self.PLUGIN_NAME
                }
        return None

    # === 7 个位置渲染方法（子类重写需要的） ===
    def render_sidebar_widget(self, context, **kwargs): return None
    def render_article_bottom_widget(self, context, **kwargs): return None
    def render_article_top_widget(self, context, **kwargs): return None
    def render_header_widget(self, context, **kwargs): return None
    def render_footer_widget(self, context, **kwargs): return None
    def render_comment_before_widget(self, context, **kwargs): return None
    def render_comment_after_widget(self, context, **kwargs): return None

    def should_display(self, position, context, **kwargs):
        """条件显示逻辑——子类可重写"""
        return True

    # === 模板系统 ===
    def render_template(self, template_name, context=None):
        """渲染插件自己的模板文件"""
        # 模板路径约定：plugins/{插件slug}/{模板名}
        template_path = f"plugins/{self.plugin_slug}/{template_name}"
        try:
            return render_to_string(template_path, context or {})
        except TemplateDoesNotExist:
            logger.warning(f"Plugin template not found: {template_path}")
            return ""

    # === 静态资源 ===
    def get_css_files(self):
        """返回该插件需要的 CSS 文件路径列表"""
        return []

    def get_js_files(self):
        """返回该插件需要的 JS 文件路径列表"""
        return []

    def get_head_html(self, context=None):
        """返回需要插入到 <head> 中的 HTML 内容"""
        return ""

    def get_body_html(self, context=None):
        """返回需要插入到 </body> 前的 HTML 内容"""
        return ""
```

### 8.6 手把手：写一个完整的插件

我们以"阅读时间"插件为例，完整走一遍开发流程。

#### Step 1：创建插件目录结构

```
plugins/
└── reading_time/
    ├── __init__.py       # 空的（Python 包标识）
    └── plugin.py         # 插件主文件
```

#### Step 2：编写 plugin.py

```python
import math
import re
from djangoblog.plugin_manage.base_plugin import BasePlugin
from djangoblog.plugin_manage import hooks
from djangoblog.plugin_manage.hook_constants import ARTICLE_CONTENT_HOOK_NAME

class ReadingTimePlugin(BasePlugin):
    # === 元数据 ===
    PLUGIN_NAME = '阅读时间预测'
    PLUGIN_DESCRIPTION = '估算文章阅读时间并显示在文章开头'
    PLUGIN_VERSION = '0.1.0'
    PLUGIN_AUTHOR = 'your_name'

    # === 注册 Hook ===
    def register_hooks(self):
        # 把自己的方法注册到 'the_content' 这个 Filter Hook 上
        hooks.register(ARTICLE_CONTENT_HOOK_NAME, self.add_reading_time)

    # === 核心逻辑 ===
    def add_reading_time(self, content, *args, **kwargs):
        """
        参数:
          content: 已渲染为 HTML 的文章正文（前面的插件可能已加工过）
          **kwargs: 可能包含 is_summary（是否为摘要模式）
        """
        # 首页/列表页只显示摘要，不显示阅读时间
        if kwargs.get('is_summary', False):
            return content

        # 去除 HTML 标签，提取纯文本
        clean_content = re.sub(r'<[^>]*>', '', content).strip()

        # 中文字符 + 英文/数字单词混合计数
        words = re.findall(r'[一-龥]|\w+', clean_content)
        word_count = len(words)

        # 平均每分钟阅读 200 字，向上取整
        reading_minutes = math.ceil(word_count / 200)
        if reading_minutes < 1:
            reading_minutes = 1

        # 生成 HTML 并插入到正文前面
        reading_time_html = (
            f'<div class="reading-time-estimate flex items-center gap-1.5 '
            f'text-sm text-muted-foreground mb-6">'
            f'<svg class="size-3.5" ...><!-- 时钟图标 --></svg>'
            f'预计阅读时间：{reading_minutes} 分钟'
            f'</div>'
        )

        # ★ 返回加工后的内容
        return reading_time_html + content

# ★ 在文件末尾实例化插件（加载器会 import 这个变量）
plugin = ReadingTimePlugin()
```

#### Step 3：注册到 settings.py

```python
# djangoblog/settings.py 第 446-455 行
ACTIVE_PLUGINS = [
    'article_copyright',
    'reading_time',          # ← 添加这一行
    'external_links',
    # ...
]
```

#### Step 4：视图层调用 Filter Hook

在文章详情视图中（`blog/views.py` 的 `ArticleDetailView` 的 `get_context_data` 方法中）：

```python
from djangoblog.plugin_manage import hooks
from djangoblog.plugin_manage.hook_constants import ARTICLE_CONTENT_HOOK_NAME

# 渲染 Markdown 为 HTML
body_html = CommonMarkdown.get_markdown(article.body)

# ★ 所有注册到 'the_content' 的 filter 插件依次处理
# 阅读时间插件：在正文前插入"预计阅读 5 分钟"
# 版权插件：在正文后插入"转载请注明出处"
# 图片懒加载插件：把 <img src> 替换为 data-src
body_html = hooks.apply_filters(
    ARTICLE_CONTENT_HOOK_NAME,
    body_html,
    article=article,
    is_summary=False  # 传递给插件的上下文
)
```

**关键理解：** 视图代码中只写了一行 `hooks.apply_filters(...)`，但实际执行了多少逻辑？取决于你启用了哪些插件。从 0 个到 100 个，这行代码都不需要改。

#### Step 5：Django 启动时自动加载

在某个 `AppConfig.ready()` 中调用 `load_plugins()`（或通过信号在 Django 初始化完成后执行）：

```python
# djangoblog/plugin_manage/loader.py 第 10-40 行
def load_plugins():
    _loaded_plugins = []
    for plugin_name in settings.ACTIVE_PLUGINS:  # ['reading_time', 'seo_optimizer', ...]
        # 动态导入：Python 的 __import__ 根据字符串导入模块
        plugin_module = __import__(
            f'plugins.{plugin_name}.plugin',  # 模块路径（字符串 → 实际模块）
            fromlist=['plugin']
        )
        # 获取模块中名为 'plugin' 的变量（即 plugin = ReadingTimePlugin() 实例）
        plugin_instance = plugin_module.plugin
        _loaded_plugins.append(plugin_instance)
    return _loaded_plugins
```

### 8.7 SEO 优化器：一个更复杂的插件示例

SEO 插件展示了如何根据**当前页面类型**生成不同的内容：

```python
# plugins/seo_optimizer/plugin.py 第 170-205 行

def dispatch_seo_generation(self, metas, context):
    """根据页面类型分发 SEO 生成逻辑"""
    request = context.get('request')
    view_name = request.resolver_match.view_name  # Django 解析出来的路由名称

    if view_name == 'blog:detailbyid':
        seo_data = self._get_article_seo_data(...)     # 文章页 SEO
    elif view_name == 'blog:category_detail':
        seo_data = self._get_category_seo_data(...)    # 分类页 SEO
    elif view_name == 'blog:tag_detail':
        seo_data = self._get_tag_seo_data(...)         # 标签页 SEO
    elif view_name == 'blog:author_detail':
        seo_data = self._get_author_seo_data(...)      # 作者页 SEO
    else:
        seo_data = self._get_default_seo_data(...)     # 首页/其他

    # 生成 JSON-LD 结构化数据
    json_ld = json.dumps(seo_data['json_ld'], ensure_ascii=False)
    return metas + f'<script type="application/ld+json">{json_ld}</script>'
```

**`resolver_match.view_name` 是 Django 的一个强大特性：** 在请求到达 View 之前，Django 已经把匹配到的路由名称存入了 `request.resolver_match.view_name`。这使得插件可以知道"当前用户在哪个页面"而不需要任何额外配置。

#### 文章页的 SEO 数据

```python
def _get_article_seo_data(self, context, request, blog_setting):
    article = context.get('article')

    # Open Graph 标签——社交媒体分享时显示的信息
    meta_tags = f'''
    <meta property="og:type" content="article"/>
    <meta property="og:title" content="{escape(article.title)}"/>
    <meta property="og:description" content="{description}"/>
    <meta property="og:url" content="{article.get_full_url()}"/>
    <meta property="article:published_time" content="{article.pub_time.isoformat()}"/>
    <meta property="article:author" content="{escape(article.author.username)}"/>
    '''

    # JSON-LD 结构化数据——搜索引擎富文本展示
    structured_data = {
        "@context": "https://schema.org",
        "@type": "Article",
        "headline": article.title,
        "description": description,
        "datePublished": article.pub_time.isoformat(),
        "author": {"@type": "Person", "name": article.author.username},
        "publisher": {"@type": "Organization", "name": blog_setting.site_name},
    }
    return {"meta_tags": meta_tags, "json_ld": structured_data}
```

#### Open Graph 标签的效果

你分享链接到微信/QQ/LinkedIn 时，会自动显示标题、描述和缩略图。这就是 Open Graph 标签的作用：

```html
<!-- SEO 插件自动注入的 meta 标签 -->
<meta property="og:title" content="Django教程：从入门到部署"/>
<meta property="og:description" content="一篇完整的Django教程..."/>
<meta property="og:image" content="https://example.com/article-image.jpg"/>
<meta property="og:url" content="https://lylinux.net/article/2024/07/01/1.html"/>
```

#### JSON-LD 的效果

```html
<!-- SEO 插件自动注入的结构化数据 -->
<script type="application/ld+json">
{
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": "Django教程：从入门到部署",
    "datePublished": "2024-07-01T12:00:00",
    "author": {"@type": "Person", "name": "admin"},
    "publisher": {"@type": "Organization", "name": "djangoblog"}
}
</script>
```

Google 会解析这个 JSON-LD，然后在搜索结果中显示文章的作者、发布日期等信息。

### 8.8 插件加载器：Python 的 __import__ 魔法

```python
# djangoblog/plugin_manage/loader.py 第 10-40 行

def load_plugins():
    _loaded_plugins = []

    for plugin_name in settings.ACTIVE_PLUGINS:
        # 检查目录是否存在
        plugin_path = os.path.join(settings.PLUGINS_DIR, plugin_name)
        if not os.path.isdir(plugin_path):
            continue

        # 检查 plugin.py 是否存在
        if not os.path.exists(os.path.join(plugin_path, 'plugin.py')):
            continue

        # ★ 核心：根据字符串动态导入模块
        # 相当于 import plugins.reading_time.plugin
        plugin_module = __import__(
            f'plugins.{plugin_name}.plugin',
            fromlist=['plugin']
        )

        # ★ 获取模块中的 plugin 变量（ReadingTimePlugin 实例）
        if hasattr(plugin_module, 'plugin'):
            plugin_instance = plugin_module.plugin
            _loaded_plugins.append(plugin_instance)
            logger.info(f"Loaded plugin: {plugin_name}")

    return _loaded_plugins
```

**`__import__` 是 Python 的内置函数，根据字符串导入模块。** 等价于：

```python
# 静态导入
import plugins.reading_time.plugin

# 动态导入（字符串变量）
module_name = f'plugins.{plugin_name}.plugin'
__import__(module_name, fromlist=['plugin'])
```

**为什么要用动态导入而不是直接 import？** 因为插件列表是配置在 `settings.py` 中的字符串列表。你可以通过修改配置来启用/禁用插件，不需要改动任何 Python 代码。这就是**配置驱动**的设计。

### 8.9 项目中需要加载插件的位置

在 Django 启动时（`AppConfig.ready()` 或类似钩子中）调用 `load_plugins()`，然后在需要的地方使用：

```python
# 1. 在模板中渲染插件组件
from djangoblog.plugin_manage.loader import get_plugins_by_position

def get_sidebar_widgets():
    """获取所有支持 sidebar 位置的插件，按优先级排序"""
    plugins = get_plugins_by_position('sidebar')
    return sorted(plugins, key=lambda p: p.DEFAULT_PRIORITY)

# 2. 在视图中调用 filter hooks
from djangoblog.plugin_manage import hooks
content = hooks.apply_filters('the_content', html_content, article=article)

# 3. 在 <head> 中注入资源
from djangoblog.plugin_manage.loader import get_loaded_plugins
for plugin in get_loaded_plugins():
    head_html = plugin.get_head_html()
    css_files = plugin.get_css_files()
    # 在模板中输出这些内容...
```

### 8.10 设计模式总结与学习价值

你在本章学到的不仅是"怎么写插件"，更是几种通用的软件设计模式：

| 模式 | 在本项目中的体现 | 你还可能在什么地方见到 |
|------|----------------|---------------------|
| **发布-订阅（观察者）** | Hook 注册/触发机制 | Vue 的 EventBus、Redis Pub/Sub、消息队列 |
| **模板方法** | `BasePlugin` 定义骨架，子类重写方法 | Django CBV、各种框架的基类 |
| **策略模式** | 不同位置的不同渲染策略 | 支付系统中 PayPal/微信/支付宝切换 |
| **责任链模式** | Filter 的流水线处理 | Servlet Filter、Express 中间件 |
| **反射** | `__import__` 动态加载 | Spring 的依赖注入、Python 的 `getattr` |

**最核心的学习价值：** 当你理解了 Hook 系统，你就理解了 Wordpress 的插件机制、VSCode 的扩展系统、Chrome 的扩展 API——它们本质上都是"暴露出钩子，让外部代码挂载"。这个思想会贯穿你的整个软件工程生涯。

---

## 9. Django 信号系统与跨模块通信

### 9.1 什么是信号？

Django 信号是**发布-订阅**（Publish-Subscribe）模式的实现。当你发布文章时，可能要做：
- 清理首页缓存
- 通知百度搜索引擎
- 清理分类列表缓存

如果在 `Article.save()` 中硬编码这些逻辑，模型就会变成"上帝类"——知道一切，做一切。**信号让你解耦**：模型只关心自己，其他模块监听信号来响应变化。

### 9.2 本项目的信号使用

```python
# djangoblog/blog_signals.py 第 67-179 行
@receiver(post_save)  # 监听所有模型的保存事件
def model_post_save_callback(sender, instance, created, ...):
    # 只更新浏览量 → 不需要清理缓存
    if update_fields == {'views'}:
        return

    # 搜索引擎通知（新文章发布时通知百度收录）
    if 'get_full_url' in dir(instance):
        SpiderNotify.baidu_notify([instance.get_full_url()])

    # 评论保存 → 清理文章视图缓存 + 发邮件通知作者
    if isinstance(instance, Comment):
        expire_view_cache(instance.article.get_absolute_url(), ...)
        cache.delete(f'article_comments_{instance.article.id}')
        _thread.start_new_thread(send_comment_email, (instance,))

    # 文章保存 → 清理首页、分类、标签、作者等多个缓存
    elif isinstance(instance, Article):
        cache.delete('index_1')
        cache.delete(f'category_list_{instance.category.name}_1')
        ...
```

**精细化清理的设计思路：**
1. 先判断对象类型
2. 只清理受影响的那几个缓存键
3. 浏览量更新不触发缓存清理（避免不必要的性能开销）
4. 评论相关的邮件发送用新线程异步执行（不阻塞 HTTP 响应）

### 9.3 自定义信号

```python
# djangoblog/blog_signals.py 第 21-23 行
send_email_signal = django.dispatch.Signal(['emailto', 'title', 'content'])

@receiver(send_email_signal)
def send_email_signal_handler(sender, **kwargs):
    msg = EmailMultiAlternatives(kwargs['title'], kwargs['content'],
                                  to=kwargs['emailto'])
    msg.send()
    EmailSendLog.objects.create(...)  # 记录邮件发送日志
```

邮件发送被封装为一个信号——任何需要发邮件的地方，只需要 `send_email_signal.send(...)` 而不需要知道 SMTP 配置。如果未来要切换到第三方邮件服务（如 SendGrid），只需要修改信号处理函数。

### 9.4 事件驱动架构的核心思想

信号系统是**事件驱动架构（Event-Driven Architecture）**的体现——系统的各个模块通过事件（信号）进行通信，而不是直接调用。这让每个模块可以独立演化。

---

## 10. Docker：从零到容器化部署

> 本章是本学习指南中篇幅最长的一章。Docker 是现代软件开发的分水岭——在它之前，部署意味着手动配置服务器环境；在它之后，部署变成了"构建一次镜像，到处运行"。本章从最基础的概念开始，用本项目的实际文件一步步带你理解容器化的全貌。

### 10.1 先理解问题：没有 Docker 的世界是什么样的？

假设你在 Windows 上开发，服务器是 Linux。部署一个 Django 项目的典型流程是：

```
① SSH 登录服务器
② 安装 Python 3.11（可能和系统自带的 Python 3.6 冲突）
③ 安装 MySQL 客户端库（apt-get install default-libmysqlclient-dev）
④ 安装 gettext 用于国际化（apt-get install gettext）
⑤ pip install -r requirements.txt（某个 C 扩展编译失败...）
⑥ 安装和配置 Nginx
⑦ 安装和配置 MySQL
⑧ 安装和配置 Redis
⑨ 配置 Gunicorn + supervisor
⑩ 配置 systemd 自启动
⑪ 收集静态文件、执行数据库迁移
⑫ 发现漏了某个环境变量，应用启动失败...
```

如果你有三台服务器，这个过程要做三遍。而且每次依赖更新或系统升级都可能导致"在我机器上明明能跑"的情况。

**Docker 的解决方案：** 把整个运行环境——操作系统库、Python 解释器、依赖包、应用代码——打包成一个**镜像**。这个镜像在任何安装了 Docker 的机器上都能以完全相同的方式运行。

打个比方：
- 没有 Docker：给你一张菜谱，让你在不同厨房里做同一道菜。每个厨房的灶台火力、锅具、调料都不同，做出来味道总有差异。
- 有 Docker：给你一个已经做好的便当，加热就能吃，到哪都一样。

### 10.2 核心概念：镜像、容器、仓库

Docker 有三个最基础的概念，必须搞清楚：

#### 镜像（Image）

镜像是**只读的模板**，类似于虚拟机的快照。它包含了运行一个应用所需的一切：操作系统文件、依赖库、应用代码、环境变量。

你可以把镜像理解成一个压缩包（但实际上是分层存储的），里面包含了一个完整的文件系统。

#### 容器（Container）

容器是镜像的**运行实例**。当你执行 `docker run <镜像名>` 时，Docker 会在镜像之上创建一个可写层，然后启动进程。

一个镜像可以启动无数个容器，每个容器互不影响——就像同一个程序可以打开多个窗口一样。

#### 仓库（Registry）

仓库是**存放镜像的地方**。类似 GitHub 存放代码，Docker Hub（hub.docker.com）存放镜像。你可以 `docker push` 上传自己的镜像，也可以 `docker pull` 下载别人的镜像。

```
┌─────────────┐     docker build      ┌──────────────┐
│  Dockerfile  │ ────────────────────→ │   镜像 Image   │
└─────────────┘                       └──────┬───────┘
                                       │         │
                                  docker run   docker push
                                       │         │
                                       ↓         ↓
                                ┌──────────┐  ┌─────────┐
                                │ 容器 Container │  │ 仓库 Registry │
                                │ (运行中的实例) │  │ (Docker Hub) │
                                └──────────┘  └─────────┘
```

### 10.3 镜像的分层结构：Docker 最聪明的设计

Docker 镜像不是一个大文件，而是由多个**只读层**叠加而成的。每一层对应 Dockerfile 中的一条指令。

以本项目的 Dockerfile 为例，它的大致分层结构如下：

```
第 7 层  COPY --from=frontend-builder ...    (前端构建产物)
第 6 层  COPY . .                            (应用代码)
第 5 层  RUN pip install -r requirements.txt (Python 依赖)
第 4 层  RUN apt-get install ...             (系统库)
第 3 层  FROM python:3.11                    (Python 基础镜像)
第 2 层  ┐
第 1 层  ├─── python:3.11 镜像的多层        (Debian + Python)
第 0 层  ┘
```

**分层的好处是什么？缓存和复用。**

假设你只改了应用代码（第 6 层以上的内容），重新构建时，Docker 会复用第 1-5 层的缓存，只重建第 6-7 层。pip install 那一步（通常最慢）不需要重新执行。

假设你有 10 个 Django 项目都 `FROM python:3.11`，那 python:3.11 的基础层在磁盘上只存一份，10 个项目共享。

**这就是为什么 Dockerfile 的写法非常讲究顺序——把最不容易变化的放在前面，把经常变化的放在后面：**

```dockerfile
# ✅ 正确的顺序——先安装系统依赖（不常变）
RUN apt-get install default-libmysqlclient-dev gettext -y

# ✅ 再安装 Python 依赖（偶尔变）
RUN pip install -r requirements.txt

# ✅ 最后复制代码（每次提交都变）
COPY . .
```

如果把 `COPY . .` 放在最前面，那每次改一行代码，后续的所有层缓存都会失效，pip install 就要重新跑一遍——浪费大量时间。

### 10.4 逐行解读本项目的 Dockerfile

现在打开 `Dockerfile`（项目根目录），我们逐行分析：

#### Stage 1：构建前端（行 1-22）

```dockerfile
# Stage 1: Build frontend assets
FROM node:20-alpine AS frontend-builder
```

`FROM` 指定基础镜像。`node:20-alpine` 是 Node.js 20 的 Alpine Linux 版本——Alpine 是一个极小的 Linux 发行版（~5MB），专门为容器设计。`AS frontend-builder` 给这个阶段起名，后续可以引用。

```dockerfile
WORKDIR /app
```

设置工作目录。如果 `/app` 不存在就自动创建。后续的 `COPY`、`RUN` 命令都在这个目录下执行。

```dockerfile
COPY frontend/package*.json ./frontend/
```

`COPY <源路径> <目标路径>` 把宿主机文件复制到镜像中。`package*.json` 是通配符，匹配 `package.json` 和 `package-lock.json`。

**为什么先只复制 package 文件，不复制所有源码？** 因为 `npm ci` 只依赖 package 文件。如果先复制所有源码，那改一行前端代码就会导致 npm ci 的缓存失效。这是一种精确的缓存策略——先复制依赖描述文件 → 安装依赖 → 再复制源码 → 构建。

```dockerfile
RUN cd frontend && \
    npm config set registry https://registry.npmjs.org/ && \
    npm ci
```

- `RUN` 在镜像内执行命令，结果会保存为一个新层
- `npm ci` 严格按 `package-lock.json` 安装（`npm install` 可能改了 lock 文件）
- `&& \` 把多个命令合并成一条 RUN——减少镜像层数
- 注意 `npm config set registry` 指定了官方源，避免使用默认源可能存在的问题

```dockerfile
COPY frontend/ ./frontend/
COPY templates/ ./templates/
```

复制源码。注意要把 `templates/` 也复制过来，因为 Tailwind CSS 需要扫描模板文件中的 class 来决定哪些样式需要保留。

```dockerfile
RUN cd frontend && npm run build
```

执行 Vite 构建。产物输出到 `blog/static/blog/dist/`（由 `vite.config.js` 中 `outDir` 配置指定）。

#### Stage 2：构建运行时（行 25-58）

```dockerfile
FROM python:3.11
```

第二个 `FROM` 标志新阶段的开始。之前的 Node.js 环境被丢弃，现在是一个全新的 Python 环境。这就是多阶段构建的核心——在第一个阶段用重型工具构建，在第二个阶段只保留轻量的运行时。

```dockerfile
ENV PYTHONUNBUFFERED=1
```

设置环境变量。`PYTHONUNBUFFERED=1` 让 Python 的输出不缓冲，日志能实时看到——对于容器化的应用非常重要，因为 Docker 的日志收集依赖 stdout。

```dockerfile
WORKDIR /code/djangoblog/
```

```dockerfile
RUN apt-get update && \
    apt-get install default-libmysqlclient-dev gettext -y && \
    rm -rf /var/lib/apt/lists/*
```

安装系统级依赖：
- `default-libmysqlclient-dev`：MySQL 客户端开发库，Python 的 `mysqlclient` 包需要它来编译 C 扩展
- `gettext`：GNU 国际化工具，Django 的 `compilemessages` 命令需要它来编译 `.po` 翻译文件
- `rm -rf /var/lib/apt/lists/*`：删除 apt 的包列表缓存，减小镜像体积（这是 Docker 最佳实践）

```dockerfile
COPY requirements.txt requirements.txt
RUN pip install --upgrade pip && \
    pip install --no-cache-dir -r requirements.txt && \
    pip install --no-cache-dir gunicorn[gevent] && \
    pip cache purge
```

- `--no-cache-dir`：不缓存下载的包（镜像不需要，只会增加体积）
- `gunicorn[gevent]`：Gunicorn 配合 gevent worker，处理并发请求
- `pip cache purge`：清理 pip 缓存，减小镜像体积

```dockerfile
COPY . .
```

复制整个项目代码到镜像中。

```dockerfile
RUN rm -rf /code/djangoblog/blog/static/blog/dist
COPY --from=frontend-builder /app/blog/static/blog/dist /code/djangoblog/blog/static/blog/dist
```

`COPY --from=frontend-builder` 是从第一个构建阶段取文件！这是多阶段构建的关键语法——你不需要在前端和 Python 之间手动传递文件，Docker 帮你完成。

先删除可能存在的旧构建产物，再从 Stage 1 复制新的过来。

```dockerfile
RUN ls -la /code/djangoblog/blog/static/blog/dist/css/ && \
    cat /code/djangoblog/blog/static/blog/dist/.vite/manifest.json
```

验证文件确实存在。如果前端构建失败（产物目录为空），构建过程会报错，不会产生一个"看起来正常但运行时报错"的镜像。这体现了 **"fail fast"** 原则。

```dockerfile
RUN chmod +x /code/djangoblog/deploy/entrypoint.sh
ENTRYPOINT ["/code/djangoblog/deploy/entrypoint.sh"]
```

- `chmod +x`：确保脚本有可执行权限
- `ENTRYPOINT`：容器启动时执行的命令。和 `CMD` 的区别是，`ENTRYPOINT` 不会被 `docker run` 后面的参数覆盖

### 10.5 启动脚本 entrypoint.sh

`deploy/entrypoint.sh` 是容器启动后执行的第一个脚本，负责初始化：

```bash
#!/usr/bin/env bash
NUM_WORKERS=1
DJANGO_WSGI_MODULE=djangoblog.wsgi

cd $DJANGODIR

# ① 数据库迁移
python manage.py makemigrations && \
  python manage.py migrate && \

# ② 收集静态文件到统一目录
  python manage.py collectstatic --noinput && \

# ③ 确认 Vite 构建产物存在
  ls -la blog/static/blog/dist/css/ && \
  ls -la blog/static/blog/dist/js/ && \

# ④ 复制 Vite manifest 到 collectedstatic
  mkdir -p collectedstatic/blog/dist/.vite && \
  cp -r blog/static/blog/dist/.vite/* collectedstatic/blog/dist/.vite/ && \

# ⑤ CSS/JS 压缩
  python manage.py compress --force && \

# ⑥ 构建搜索索引
  python manage.py build_index && \

# ⑦ 编译国际化翻译文件
  python manage.py compilemessages || exit 1

# ⑧ 启动 Gunicorn
exec gunicorn ${DJANGO_WSGI_MODULE}:application \
  --name $NAME \
  --workers $NUM_WORKERS \
  --bind 0.0.0.0:8000 \
  --worker-class gevent \
  --threads 4
```

**你可能会问：为什么不在 Dockerfile 里做这些，每次启动容器都要跑一遍？**

因为 Dockerfile 构建时没有数据库连接、没有 Redis、没有环境变量。`migrate`（数据库迁移）必须在容器运行时执行，因为它需要连接 MySQL。而 `collectstatic` 在运行时执行可以让 Nginx 拿到最新的静态文件路径。

但这里的 `NUM_WORKERS=1` 配合 `--threads 4`——用 1 个进程 4 个线程，适合中小型博客，比默认的多进程模式更省内存。

### 10.6 Docker Compose：编排多个容器

一个真实的应用不可能只有一个进程。本项目至少需要 4 个服务：Django（应用）、MySQL（数据库）、Redis（缓存）、Nginx（反向代理）。

Docker Compose 用一个 YAML 文件定义这些服务之间的关系，一条命令全部启动。

#### 10.6.1 完整解读 docker-compose.yml

```yaml
# deploy/docker-compose/docker-compose.yml
version: '3'

services:
  # ==================== 服务 1：数据库 ====================
  db:
    image: mysql:latest
    restart: always
    environment:
      - MYSQL_DATABASE=djangoblog          # 自动创建数据库
      - MYSQL_ROOT_PASSWORD=QQQQwww123!@#  # root 密码
    ports:
      - 3306:3306                          # 宿主机:容器
    volumes:
      - mysql_data:/var/lib/mysql          # 持久化数据
    container_name: db

  # ==================== 服务 2：Django 应用 ====================
  djangoblog:
    build:
      context: ../../                      # Dockerfile 所在目录
      dockerfile: Dockerfile
    restart: always
    command: bash -c 'sh /code/djangoblog/deploy/entrypoint.sh'
    ports:
      - "8000:8000"
    volumes:
      - static_files:/code/djangoblog/collectedstatic  # 和 Nginx 共享静态文件
      - ./logs:/code/djangoblog/logs
      - ./uploads:/code/djangoblog/uploads
    environment:
      - DJANGO_DEBUG=False
      - DJANGO_MYSQL_HOST=db               # ← 直接用服务名当主机名！
      - DJANGO_REDIS_URL=redis:6379        # ← 同样是服务名
    depends_on:
      - db                                 # db 先启动
    container_name: djangoblog

  # ==================== 服务 3：反向代理 ====================
  nginx:
    image: nginx:latest
    restart: always
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ../nginx.conf:/etc/nginx/nginx.conf  # 挂载配置文件
      - static_files:/code/djangoblog/collectedstatic:ro  # 只读
    container_name: nginx

  # ==================== 服务 4：缓存 ====================
  redis:
    image: redis:latest
    restart: always
    container_name: redis
    ports:
      - "6379:6379"

volumes:
  mysql_data:       # named volume——Docker 管理的持久存储
  static_files:     # 用于 Django 和 Nginx 之间共享静态文件
```

#### 10.6.2 服务间通信：Docker 的 DNS 魔法

**这是 Docker Compose 最令人惊叹的功能。** 在 `docker-compose.yml` 中定义了服务名 `db`、`redis`、`djangoblog`、`nginx` 后，Docker 自动创建一个虚拟网络，每个服务在网内以**服务名作为主机名**。

从 Django 容器内可以 ping `db`、ping `redis`——你不需要知道它们的 IP 地址，不需要手动配置 hosts 文件。

```
djangoblog 容器内部：
  DJANGO_MYSQL_HOST=db        → DNS 解析 → 172.18.0.3（MySQL 容器）
  DJANGO_REDIS_URL=redis:6379 → DNS 解析 → 172.18.0.5（Redis 容器）
```

这意味着你不需要修改一行代码，开发环境和生产环境用同一个配置格式。

**但是 `depends_on` 有一个坑：** 它只保证 db 容器**启动**了，不保证 MySQL 进程**准备好接受连接**。Django 容器可能在 MySQL 还没初始化完成时就开始执行 `migrate`，然后失败重启。entrypoint.sh 中没有等待逻辑，Gunicorn 的重启策略 `restart: always` 会在失败后重试，直到 MySQL 就绪。更严谨的做法是使用 `wait-for-it.sh` 脚本。

#### 10.6.3 Volumes：容器重启后数据不丢失

容器的文件系统是**临时的**——容器删除后，里面写的所有数据都没了。Volume 解决这个问题：

```yaml
volumes:
  mysql_data:          # Docker 管理，存在 /var/lib/docker/volumes/
  static_files:        # Django 和 Nginx 共享
```

- `mysql_data:/var/lib/mysql`：MySQL 的数据文件存在 volume 中，容器删了数据还在
- `static_files:/code/djangoblog/collectedstatic`：Django 的 `collectstatic` 写入这个 volume，Nginx 从这里读取。Django 负责写入，Nginx 负责分发。

#### 10.6.4 端口映射

```yaml
ports:
  - "3306:3306"  # 宿主机端口:容器端口
```

这让你从宿主机浏览器访问 `localhost:80` 就能到达容器内的 Nginx。如果你同时跑两个 MySQL 容器，第二个可以映射到 `3307:3306`。

### 10.7 Nginx 配置解读

`deploy/nginx.conf` 定义了请求的分发逻辑：

```nginx
server {
    root /code/djangoblog/collectedstatic/;
    listen 80;

    location /static/ {
        expires max;                               # 静态文件缓存永不过期
        alias /code/djangoblog/collectedstatic/;
    }

    location / {
        proxy_set_header X-Real-IP $remote_addr;   # 传递真实客户端 IP
        proxy_set_header Host $http_host;
        if (!-f $request_filename) {
            proxy_pass http://djangoblog:8000;     # 转发给 Django
        }
    }
}
```

**请求分发的两个路径：**

1. `/static/xxx.css` → Nginx 直接从 `/code/djangoblog/collectedstatic/` 返回文件（不经过 Django，C 语言级别效率）
2. `/article/1.html` → Nginx 代理转发到 `http://djangoblog:8000`（Django 处理）

注意 `proxy_pass http://djangoblog:8000` 中的 `djangoblog`——这就是 Docker Compose 的服务名。Nginx 容器通过 Docker 内网 DNS 找到 Django 容器。

K8s 版本的 ConfigMap 中（`deploy/k8s/configmap.yaml`），Nginx 配置还额外包含了：
- gzip 压缩（减少传输体积）
- `www.lylinux.net` → `lylinux.net` 的 301 跳转（统一域名）
- 静态资源子域名 `resource.lylinux.net`（浏览器对同一域名的并发连接数有限制，静态资源用独立域名可以增加并发）

### 10.8 GitHub Actions：用 CI/CD 自动构建和部署

本项目的 Docker 相关有 3 个 CI 工作流：

#### 10.8.1 docker.yml：自动构建并推送镜像

```yaml
# .github/workflows/docker.yml
on:
  push:
    branches: ['master', 'dev']

jobs:
  docker:
    steps:
      - name: Set up QEMU              # 模拟其他 CPU 架构
      - name: Set up Docker Buildx     # 多架构构建工具
      - name: Login to DockerHub
      - name: Login to GitHub Container Registry
      - name: Build and push
        with:
          platforms: linux/amd64,linux/arm64  # 同时构建 x86 和 ARM
          tags: |
            user/djangoblog:latest
            ghcr.io/user/djangoblog:latest
```

**多架构构建** 是一个高级特性。`linux/amd64` 用于传统 x86 服务器和大多数 PC，`linux/arm64` 用于 Apple Silicon Mac 和树莓派等 ARM 设备。同时构建两个架构可以确保 M1/M2 Mac 用户直接 pull 就能用，不需要模拟器（速度慢）。

QEMU 模拟非本机架构的 CPU 指令，Buildx 是 Docker 的多架构构建前端。

#### 10.8.2 deploy-master.yml：CI 通过后自动部署到 K8s

```yaml
# .github/workflows/deploy-master.yml
on:
  workflow_run:
    workflows: ["Django CI", "Frontend CI"]  # CI 通过后自动触发
    types: [completed]

jobs:
  deploy:
    steps:
      # ① 构建 Docker 镜像
      - name: 构建并推送Docker镜像
        with:
          push: true
          tags: registry.cn-shenzhen.aliyuncs.com/liangliangyy/djangoblog:latest

      # ② SSH 到生产服务器
      - name: 部署到生产服务器
        uses: appleboy/ssh-action@v1.2.5
        script: |
          kubectl set image deployment/djangoblog \
            djangoblog=$REGISTRY/$IMAGE_NAME:latest
          kubectl rollout restart deployment djangoblog
          kubectl rollout status deployment/djangoblog --timeout=300s
```

**这段代码是整个 DevOps 流水线的核心：** GitHub Actions 构建镜像 → 推送到阿里云私有仓库 → SSH 到 K8s 服务器 → 更新 Deployment 的镜像版本 → 滚动重启（逐步替换 Pod，不中断服务）→ 等待发布完成 → 通过 Server酱 发送部署通知。

#### 10.8.3 publish-release.yml：发版时自动构建

```yaml
# .github/workflows/publish-release.yml
on:
  release:
    types: [published]
```

在 GitHub 上发布 Release 时自动构建镜像并打上对应的版本标签（如 `v2.0.0`）。这样每个版本都有对应的可部署镜像，方便回滚。

### 10.9 Kubernetes：从单机到集群

Docker Compose 适合单机部署。Kubernetes（K8s）是 Google 开源的容器编排系统，管理多台服务器上的容器集群。

#### 10.9.1 本项目的 K8s 资源一览

本项目的 `deploy/k8s/` 目录包含了一套完整的 K8s 部署清单：

**Deployment**（`deploy/k8s/deployment.yaml`）—— 定义"运行什么"：

```yaml
spec:
  replicas: 3    # 同时运行 3 个 Django 容器
  template:
    spec:
      containers:
      - name: djangoblog
        image: liangliangyy/djangoblog:latest
        imagePullPolicy: Always  # 每次重启拉最新镜像
        readinessProbe:          # 就绪探针：Pod 准备好了吗？
          httpGet:
            path: /health/
            port: 8000
        livenessProbe:           # 存活探针：Pod 还活着吗？
          httpGet:
            path: /health/
            port: 8000
        resources:
          requests:              # 最低保证资源
            cpu: 10m
            memory: 100Mi
          limits:                # 资源上限
            cpu: "2"
            memory: 2Gi
```

**健康检查是 K8s 的核心特性：**
- `readinessProbe`（就绪探针）：K8s 定期请求 `/health/`，返回 200 才认为 Pod 就绪，才会分配流量给它。如果失败，Pod 从 Service 的负载均衡中移除。
- `livenessProbe`（存活探针）：如果失败，K8s 认为 Pod 挂了，自动杀掉并重启。

`/health/` 接口在 `djangoblog/urls.py` 第 46-54 行——返回 `{"status": "healthy"}`。非常简单，但这是 K8s 运维的关键。

**Service**（`deploy/k8s/service.yaml`）—— 定义"怎么访问"：

```yaml
spec:
  selector:
    app: djangoblog    # 选择带有 app=djangoblog 标签的 Pod
  ports:
    - port: 8000
      targetPort: 8000
  type: ClusterIP      # 集群内部 IP
```

Service 提供一个固定的 IP 和 DNS 名，不管背后的 Pod 如何创建和销毁。你访问 `djangoblog:8000` 就能到达任意一个 Django Pod。

**ConfigMap**（`deploy/k8s/configmap.yaml`）—— 配置与代码分离：

```yaml
data:
  DJANGO_MYSQL_HOST: db
  DJANGO_REDIS_URL: "redis:6379"
  DJANGO_DEBUG: "False"
```

环境变量不写在 Deployment 中，而是抽取到 ConfigMap，修改配置不需要重新构建镜像。

**PersistentVolume + PersistentVolumeClaim**（`pv.yaml`、`pvc.yaml`）—— 持久化存储：

| 资源 | 大小 | 用途 |
|------|------|------|
| `db-pvc` | 10Gi | MySQL 数据文件 |
| `djangoblog-pvc` | 5Gi | 静态文件（shared with Nginx） |
| `resource-pvc` | 5Gi | 资源文件 |
| `elasticsearch-pvc` | 5Gi | ES 索引数据 |

Pod 是临时的，重启后本地文件全部丢失。PVC 申请云存储，Pod 挂载后获得持久化能力。

### 10.10 完整部署架构图

把以上所有内容串起来，生产环境的完整架构：

```
                          ┌─────────────────────────────────────┐
                          │        Kubernetes Cluster            │
                          │                                      │
  Internet                │  ┌──────────┐    ┌───────────────┐  │
  ───────→ Ingress ──────→│  │  Nginx   │───→│  Service      │  │
                          │  │  (Pod)   │    │  (djangoblog) │  │
                          │  └──────────┘    └───┬─────┬─────┘  │
                          │                      │     │        │
                          │              ┌───────┘     └────┐   │
                          │              ↓                   ↓   │
                          │    ┌──────────┐    ┌──────────┐     │
                          │    │ Django   │    │ Django   │ ... │ 3 replicas
                          │    │ Pod 1    │    │ Pod 2    │     │
                          │    └────┬─────┘    └────┬─────┘     │
                          │         │               │           │
                          │         └───────┬───────┘           │
                          │                 ↓                   │
                          │    ┌────────────────────┐           │
                          │    │ MySQL │ Redis │ ES │ (Service)│
                          │    └───────┬────────────┘           │
                          │            │                        │
                          │    ┌───────┴────────────┐           │
                          │    │ Persistent Volumes  │          │
                          │    │ (数据不丢失)          │          │
                          │    └────────────────────┘           │
                          └─────────────────────────────────────┘

部署流水线：
代码 push → GitHub Actions
                ├── Django CI (Python 3.10 + 3.11 + MySQL + ES)
                ├── Frontend CI (Node 18 + 20)
                ├── Docker CI (构建多架构镜像 → 推送 Docker Hub + ghcr.io)
                └── Deploy (CI 通过后 → 构建镜像 → 推送阿里云 → kubectl 部署)
```

### 10.11 尝试自己运行本项目

如果你想把本项目用 Docker 在本地跑起来，以下是步骤：

```bash
# 1. 进入 docker-compose 目录
cd deploy/docker-compose

# 2. 启动所有服务（-d 表示后台运行）
docker compose up -d

# Docker 会自动：
#   - 拉取 mysql、redis、nginx 镜像
#   - 用 Dockerfile 构建 djangoblog 镜像
#   - 按 depends_on 顺序启动容器
#   - 创建网络和 volume

# 3. 查看容器状态
docker compose ps

# 4. 查看 Django 日志
docker compose logs -f djangoblog

# 5. 访问 http://localhost:80 打开博客

# 6. 停止所有容器
docker compose down

# 7. 停止并删除 volume（重置数据库）
docker compose down -v
```

### 10.12 Docker 学习要点总结

1. **镜像 = 模板，容器 = 实例，仓库 = 存放处。** 这是最核心的三个概念。
2. **分层缓存是高效构建的关键。** Dockerfile 中越不常变的放在越前面。
3. **多阶段构建**让构建环境和运行环境分离，最终镜像体积大幅减小。
4. **Docker Compose 服务间用服务名直接通信**——这是开发者体验的巨大提升。
5. **entrypoint.sh** 负责运行时的初始化（数据库迁移、静态文件收集），这些不能在 Dockerfile 阶段做。
6. **Volume** 解决容器数据持久化问题，容器删了数据还在。
7. **K8s 的健康检查**（readiness/liveness probe）是自愈系统的基础——系统能自动发现并替换故障实例。
8. **ConfigMap + 环境变量**实现配置与代码分离，同一镜像在不同环境运行。
9. **CI/CD 流水线**从代码提交到生产部署全自动化——构建 → 测试 → 推送镜像 → 滚动更新。

---

## 附录A：学习路线建议

作为大一软工学生，建议按以下顺序学习本项目：

| 阶段 | 学习内容 | 预计时间 |
|------|---------|---------|
| 第 1 周 | 第 1 章：理解 MTV 架构，追踪 3-5 个请求的完整流程 | 5-8h |
| 第 2 周 | 第 2、3 章：理解 ORM 和缓存，尝试自己添加一个模型并配置缓存 | 5-8h |
| 第 3 周 | 第 4 章：理解认证系统，亲手注册一个 GitHub OAuth App 并跑通登录 | 4-6h |
| 第 4 周 | 第 5 章：学习 Tailwind + Alpine.js + HTMX 组合，修改几个页面样式 | 6-10h |
| 第 5 周 | 第 8 章：理解插件架构，尝试写一个最简单的插件（如"显示建站天数"） | 4-6h |
| 第 6 周 | 第 10 章：用 Docker 在本机把项目跑起来，理解容器化 | 4-6h |
| 贯穿 | 第 6、7、9 章作为专题阅读：需要时深入 | — |

---

## 附录B：关键文件速查表

| 文件 | 学什么 |
|------|--------|
| `djangoblog/settings.py` | Django 配置体系、环境变量策略 |
| `djangoblog/urls.py` | 总路由设计、include 分发 |
| `djangoblog/utils.py` | 通用工具函数、缓存装饰器、安全清洗 |
| `djangoblog/blog_signals.py` | 信号系统、缓存失效策略 |
| `blog/models.py` | ORM 模型设计、BaseModel、索引策略 |
| `blog/views.py` | CBV + Mixin 组合模式 |
| `blog/middleware.py` | 中间件编写（性能监控） |
| `accounts/user_login_backend.py` | 自定义认证后端 |
| `oauth/oauthmanager.py` | OAuth 2.0 流程、抽象基类、反射 |
| `djangoblog/plugin_manage/` | 插件架构（Hook 系统、加载器） |
| `plugins/reading_time/plugin.py` | 插件实例参考 |
| `plugins/seo_optimizer/plugin.py` | 插件实例参考（较复杂） |
| `djangoblog/elasticsearch_backend.py` | Haystack 后端扩展 |
| `blog/documents.py` | Elasticsearch DSL 文档定义 |
| `Dockerfile` | 多阶段构建 |
| `.github/workflows/django.yml` | CI/CD 矩阵策略 |
| `frontend/vite.config.js` | Vite 构建配置 |
| `frontend/tailwind.config.js` | Tailwind 配置 |
