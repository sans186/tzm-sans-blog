# 首页重构实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将首页第2页从4列Grid布局改为3列博客布局（中列文章、两侧功能卡片）

**Architecture:** Django ListView + 单一模板 index_display.html 重写第2页HTML/CSS。左列sticky放个人简介/音乐/歌词/地图/日历/天气，中列放全部文章列表，右列sticky放推荐/标签云/分类/友链/最近文章。第1页Hero区保持不变。新增日历（纯前端JS）和天气（Open-Meteo + ipapi.co免费API）。

**Tech Stack:** Django模板 + Tailwind CSS v3 + Alpine.js + Leaflet.js + Open-Meteo天气API + ipapi.co地理定位

## 全局约束

- 第1页Hero区完全不动
- 第2页scroll-snap结构保持不变（`.snap-page.grid-page`）
- 左右列 `position: sticky`，`top` 偏移导航栏高度(~64px实际测试确定)
- 所有卡片复用 `glass-card` 样式
- 移动端不做重点适配
- 去掉导航栏「文章」链接，保留归档
- 头像填充卡片上部分宽度，上左右不留空

---

## 文件结构

| 操作 | 文件 | 职责 |
|------|------|------|
| 修改 | `blog/views.py` (IndexDisplayView) | 增加全部文章、推荐文章、最近文章查询 |
| 重写 | `templates/blog/index_display.html` | 第2页三列布局HTML+CSS+JS（日历/天气） |
| 修改 | `templates/share_layout/nav_anime.html` | 去掉桌面端和移动端「文章」链接 |

---

### Task 1: 更新 IndexDisplayView 数据

**Files:**
- Modify: `blog/views.py:43-77`

**Produces:** 模板变量 `all_articles`, `recommended_articles`, `recent_articles`

- [ ] **Step 1: 修改 get_queryset 和 get_context_data**

将 `get_queryset` 只保留返回全部文章（中间列用），不再限制6篇。在 `get_context_data` 中补充推荐文章（取最新3篇）和最近文章（取最新5篇）。

```python
# blog/views.py — 替换 IndexDisplayView 类

class IndexDisplayView(ListView):
    """二次元展示型首页 — 三列博客布局"""
    template_name = 'blog/index_display.html'
    context_object_name = 'article_list'
    paginate_by = 20  # 中间列分页，每页20篇

    def get_queryset(self):
        return Article.objects.filter(type='a', status='p')\
            .select_related('author', 'category')\
            .prefetch_related('tags')\
            .order_by('-pub_time')

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        blog_setting = get_blog_setting()
        context['seo_title'] = f"{blog_setting.site_name} | {blog_setting.site_description}"
        context['seo_description'] = blog_setting.site_seo_description
        context['seo_keywords'] = blog_setting.site_keywords
        context['index_links'] = Links.objects.filter(
            is_enable=True, show_type__in=[LinkShowType.I, LinkShowType.A]
        ).order_by('sequence')
        context['all_categories'] = Category.objects.all()
        context['all_tags'] = Tag.objects.all()
        context['articles_count'] = Article.objects.filter(
            type='a', status='p'
        ).count()
        # 推荐文章：取最新3篇作为推荐
        context['recommended_articles'] = Article.objects.filter(
            type='a', status='p'
        ).select_related('author', 'category').order_by('-pub_time')[:3]
        # 最近文章：取最新5篇标题链接
        context['recent_articles'] = Article.objects.filter(
            type='a', status='p'
        ).order_by('-pub_time')[:5]
        # 地图标记点
        from blog.models import MapMarker
        markers = MapMarker.objects.filter(is_active=True).order_by('order')
        context['map_markers'] = json.dumps(
            [{'name': m.name, 'lat': m.lat, 'lng': m.lng,
              'note': m.note, 'type': m.marker_type} for m in markers],
            ensure_ascii=False
        )
        context['map_marker_count'] = len(markers)
        return context
```

- [ ] **Step 2: 验证视图运行**

启动Django开发服务器，访问首页确认无报错。

Run: `python manage.py runserver`
Expected: 首页正常加载，无500错误

- [ ] **Step 3: Commit**

```bash
git add blog/views.py
git commit -m "feat: IndexDisplayView 增加全部文章分页、推荐、最近文章查询"
```

---

### Task 2: 重写 index_display.html — CSS和布局骨架

**Files:**
- Modify: `templates/blog/index_display.html` (全部重写第2页部分)

**Consumes:** `article_list` (分页), `recommended_articles`, `recent_articles`, `all_categories`, `all_tags`, `index_links`, `map_markers`, `map_marker_count`, `articles_count`

- [ ] **Step 1: 替换 `<style>` 块中的网格布局CSS**

删除旧的Grid卡片CSS（`.intro-grid-card`, `.music-horiz`, `.lyric-banner`, `.featured-article`, `.mini-map-card` 等），替换为三列布局CSS。

```css
/* ==================== Page 2: 三列布局 ==================== */
.grid-page {
  height: 100vh;
  overflow-y: auto;
  overscroll-behavior-y: contain;
}

.grid-page-inner {
  display: flex;
  gap: 1.25rem;
  max-width: 1280px;
  margin: 0 auto;
  padding: 1.25rem 1rem 3rem;
}

/* 列 */
.col-left {
  width: 280px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.col-mid {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.col-right {
  width: 280px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

/* sticky: top 需实测导航栏高度，先用 5rem */
.col-left, .col-right {
  position: sticky;
  top: 5rem;
  align-self: flex-start;
  max-height: calc(100vh - 6rem);
  overflow-y: auto;
}

/* ==================== 卡片通用 ==================== */
.side-card {
  overflow: hidden;
}

/* ==================== 个人简介卡片 ==================== */
.profile-card {
  display: flex;
  flex-direction: column;
}
.profile-card .avatar-section {
  aspect-ratio: 1 / 1;
  overflow: hidden;
}
.profile-card .avatar-section img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.profile-card .info-section {
  padding: 0.75rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
}
.profile-card .info-name {
  font-size: 1rem;
  font-weight: 700;
}
.profile-card .info-bio {
  font-size: 0.75rem;
  text-align: center;
  line-height: 1.4;
}
.profile-card .info-stats {
  display: flex;
  gap: 1rem;
  margin-top: 0.25rem;
}
.profile-card .info-stat {
  display: flex;
  flex-direction: column;
  align-items: center;
  line-height: 1.2;
}
.profile-card .info-stat-num { font-weight: 700; font-size: 0.85rem; }
.profile-card .info-stat-label { font-size: 0.65rem; }

/* ==================== 音乐正方形卡片 ==================== */
.music-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1 / 1;
  padding: 0.75rem;
  gap: 0.5rem;
}
.music-card .cover-img {
  width: 5rem;
  height: 5rem;
  border-radius: 0.75rem;
  object-fit: cover;
  background: rgb(var(--primary) / 0.12);
}
.music-card .song-name {
  font-size: 0.85rem;
  font-weight: 600;
  text-align: center;
  line-clamp: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
.music-card .song-artist {
  font-size: 0.7rem;
  text-align: center;
}
.music-card .music-controls {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}
.music-card .music-btn {
  width: 2rem;
  height: 2rem;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s ease;
  border: 1px solid rgb(var(--primary) / 0.2);
  background: rgb(var(--primary) / 0.08);
}
.music-card .music-btn:hover {
  background: rgb(var(--primary) / 0.18);
  box-shadow: 0 0 12px rgb(var(--primary) / 0.25);
  transform: scale(1.08);
}
.music-card .music-btn-play {
  background: rgb(var(--primary)) !important;
  color: #fff !important;
  border: none;
  width: 2.5rem;
  height: 2.5rem;
}
.music-card .music-btn-play:hover {
  box-shadow: 0 0 16px rgb(var(--primary) / 0.45);
}
.music-card .music-progress {
  width: 80%;
  height: 4px;
  border-radius: 999px;
  cursor: pointer;
  background: rgb(var(--foreground) / 0.1);
}

/* ==================== 歌词扁矩形 ==================== */
.lyric-card {
  padding: 0.65rem 1rem;
  text-align: center;
  min-height: 3rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

/* ==================== 地图正方形卡片 ==================== */
.map-card {
  aspect-ratio: 1 / 1;
  position: relative;
}
.map-card #mini-map {
  width: 100%;
  height: 100%;
}
.map-card .map-overlay {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  padding: 0.4rem;
  text-align: center;
  background: linear-gradient(transparent, rgb(var(--bg-light) / 0.9));
}

/* ==================== 日历正方形卡片 ==================== */
.calendar-card {
  aspect-ratio: 1 / 1;
  padding: 0.5rem;
  display: flex;
  flex-direction: column;
}
.calendar-card .cal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.35rem;
}
.calendar-card .cal-title {
  font-weight: 700;
  font-size: 0.85rem;
}
.calendar-card .cal-nav {
  display: flex;
  gap: 0.15rem;
}
.calendar-card .cal-nav button {
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.7rem;
  cursor: pointer;
  transition: all 0.15s ease;
  background: transparent;
  border: none;
  color: inherit;
}
.calendar-card .cal-nav button:hover {
  background: rgb(var(--primary) / 0.12);
}
.calendar-card .cal-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  font-size: 0.6rem;
  font-weight: 600;
  margin-bottom: 0.2rem;
}
.calendar-card .cal-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  gap: 1px;
  flex: 1;
}
.calendar-card .cal-day {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.7rem;
  border-radius: 50%;
  cursor: default;
}
.calendar-card .cal-day.today {
  background: rgb(var(--primary));
  color: #fff;
  font-weight: 700;
}
.calendar-card .cal-day.other-month {
  opacity: 0.3;
}

/* ==================== 天气正方形卡片 ==================== */
.weather-card {
  aspect-ratio: 1 / 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
}
.weather-card .weather-icon {
  font-size: 2.5rem;
  line-height: 1;
}
.weather-card .weather-temp {
  font-size: 1.8rem;
  font-weight: 700;
  line-height: 1;
}
.weather-card .weather-desc {
  font-size: 0.75rem;
}
.weather-card .weather-city {
  font-size: 0.65rem;
}

/* ==================== 中间文章卡片 ==================== */
.article-card {
  display: flex;
  gap: 1rem;
  overflow: hidden;
}
.article-card .art-cover {
  width: 200px;
  flex-shrink: 0;
  min-height: 130px;
  overflow: hidden;
}
.article-card .art-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.article-card .art-body {
  flex: 1;
  min-width: 0;
  padding: 0.75rem 0.75rem 0.75rem 0;
  display: flex;
  flex-direction: column;
}
.article-card .art-meta {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.4rem;
}
.article-card .art-cat {
  font-size: 0.7rem;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
}
.article-card .art-date {
  font-size: 0.7rem;
}
.article-card .art-title {
  font-size: 1.1rem;
  font-weight: 700;
  margin-bottom: 0.35rem;
  line-height: 1.35;
}
.article-card .art-title a {
  text-decoration: none;
}
.article-card .art-title a:hover {
  text-decoration: underline;
}
.article-card .art-excerpt {
  font-size: 0.8rem;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  flex: 1;
}
.article-card .art-read-more {
  font-size: 0.75rem;
  font-weight: 500;
  margin-top: 0.4rem;
}

/* ==================== 右列卡片 ==================== */
.side-section-title {
  font-size: 0.8rem;
  font-weight: 700;
  padding: 0.7rem 0.9rem 0;
  margin-bottom: -0.25rem;
}
.tag-cloud {
  padding: 0.5rem 0.75rem 0.75rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}
.tag-cloud a {
  font-size: 0.7rem;
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  transition: all 0.2s ease;
  text-decoration: none;
}
.tag-cloud a:hover {
  background: rgb(var(--primary) / 0.18);
}
.cat-list {
  padding: 0.25rem 0;
}
.cat-list a {
  display: flex;
  justify-content: space-between;
  padding: 0.4rem 0.9rem;
  font-size: 0.78rem;
  transition: all 0.15s ease;
  text-decoration: none;
}
.cat-list a:hover {
  background: rgb(var(--primary) / 0.08);
}
.cat-list .cat-count {
  font-size: 0.65rem;
  opacity: 0.6;
}
.link-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.35rem 0.9rem;
  font-size: 0.78rem;
}

.simple-list {
  padding: 0.25rem 0;
}
.simple-list a {
  display: block;
  padding: 0.35rem 0.9rem;
  font-size: 0.78rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: all 0.15s ease;
  text-decoration: none;
}
.simple-list a:hover {
  background: rgb(var(--primary) / 0.08);
}

/* ==================== 搜索框 ==================== */
.home-search {
  opacity: 0;
  transition: opacity 0.5s ease-out 0.1s;
}
.home-search.search-visible {
  opacity: 1;
}

/* ==================== 分页 ==================== */
.pagination {
  display: flex;
  justify-content: center;
  gap: 0.35rem;
  padding: 0.5rem 0;
}
.pagination a, .pagination span {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 2.25rem;
  height: 2.25rem;
  border-radius: 0.5rem;
  font-size: 0.8rem;
  font-weight: 500;
  text-decoration: none;
}
.pagination .page-current {
  background: rgb(var(--primary));
  color: #fff;
}
.pagination a:hover {
  background: rgb(var(--primary) / 0.12);
}
```

- [ ] **Step 2: 验证页面加载**

刷新首页确认CSS无错、布局正确渲染。

---

### Task 3: 重写 index_display.html — HTML结构

**Files:**
- Modify: `templates/blog/index_display.html` (第2页HTML部分，行415-680)

- [ ] **Step 1: 替换第2页HTML（搜索框 + 三列布局）**

删除旧的 `<div class="grid grid-cols-1...">` 及所有卡片HTML（行415-680），替换为以下三列结构：

```html
<!-- ========================= Page 2: 三列布局 ========================= -->
<section class="snap-page grid-page" id="page-2" x-data="{ get music() { return $store.music } }">

  {# 搜索框 #}
  <div class="flex justify-center pt-16 pb-2 home-search"
       :class="{ 'search-visible': !heroMode }">
    <form action="{% url 'search' %}" method="get" class="w-full max-w-xl px-4">
      <div class="glass-card flex items-center px-5 py-2.5 rounded-full
                  transition-shadow duration-300 hover:shadow-lg">
        <svg class="w-4 h-4 flex-shrink-0" style="color: rgb(var(--muted-foreground))"
             fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
        </svg>
        <input type="search" name="q"
               class="flex-1 ml-2.5 bg-transparent border-none outline-none text-sm"
               style="color: rgb(var(--foreground))" aria-label="搜索">
      </div>
    </form>
  </div>

  <div class="grid-page-inner">

    {# ==================== 左列 ==================== #}
    <aside class="col-left">

      {# 个人简介 #}
      <div class="glass-card side-card profile-card">
        <div class="avatar-section">
          <img src="{% static 'blog/img/avatar.png' %}" alt="{{ SITE_NAME }}">
        </div>
        <div class="info-section">
          <span class="info-name" style="color: rgb(var(--foreground))">{{ SITE_NAME }}</span>
          <span class="info-bio" style="color: rgb(var(--muted-foreground))">{{ SITE_DESCRIPTION }}</span>
          <div class="info-stats">
            <div class="info-stat">
              <span class="info-stat-num" style="color: rgb(var(--primary))">{{ articles_count }}</span>
              <span class="info-stat-label" style="color: rgb(var(--muted-foreground))">文章</span>
            </div>
            <div class="info-stat">
              <span class="info-stat-num" style="color: rgb(var(--primary))">{{ all_categories|length }}</span>
              <span class="info-stat-label" style="color: rgb(var(--muted-foreground))">分类</span>
            </div>
            <div class="info-stat">
              <span class="info-stat-num" style="color: rgb(var(--primary))">{{ all_tags|length }}</span>
              <span class="info-stat-label" style="color: rgb(var(--muted-foreground))">标签</span>
            </div>
          </div>
          {# 社交链接 #}
          <div class="hero-socials" style="margin-top: 0.5rem;">
            <a href="https://space.bilibili.com/1095999316" target="_blank" rel="noopener noreferrer"
               class="soc-link bili" title="B站">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.5 3.5c.8 0 1.5.7 1.5 1.5v5.5c0 2.5-2 5-5.5 5S9 13 9 10.5V5c0-.8.7-1.5 1.5-1.5h8zM8 10c-1.7 0-3 1.3-3 3s1.3 3 3 3V10zm-3 3c0-2.2 1.3-4 3.2-4.7.3 2.7 1.5 5.2 3.3 7-.7.3-1.5.5-2.3.6-2.7.3-4.2-.7-4.2-2.9z"/></svg>
            </a>
            <a href="https://www.douyin.com/user/self" target="_blank" rel="noopener noreferrer"
               class="soc-link dy" title="抖音">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.6 6.1c-1.5-.3-2.7-1.2-3.4-2.4C15.4 2.3 15 1 15 0h-3.6v15.8c0 1.2-.9 2.2-2.1 2.4-1.5.2-2.8-1-2.8-2.4 0-1.3 1.1-2.4 2.4-2.4.3 0 .5 0 .8.1V10c-.3 0-.5-.1-.8-.1-3.1 0-5.6 2.5-5.6 5.6 0 2.8 2 5.1 4.7 5.5 3 .5 5.6-1.7 5.6-4.6V8c1.1.7 2.4 1.2 3.8 1.2V6.1h-.1z"/></svg>
            </a>
            <a href="https://www.xiaohongshu.com/user/profile/63fb5a34000000001400f921" target="_blank" rel="noopener noreferrer"
               class="soc-link xhs" title="小红书">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm3.5 6.5c.8 0 1.5.7 1.5 1.5v4c0 .8-.7 1.5-1.5 1.5h-7c-.8 0-1.5-.7-1.5-1.5v-4c0-.8.7-1.5 1.5-1.5h7zM9 14l3-4 3 4H9z"/></svg>
            </a>
            <a href="https://www.zhihu.com/people/sans-51-55" target="_blank" rel="noopener noreferrer"
               class="soc-link zh" title="知乎">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M13.3 5.2c1.4 0 2.5 1.1 2.5 2.5v3.5l-2.5 3-2.5-3V7.7c0-1.4 1.1-2.5 2.5-2.5zm-3.5 7.5h7v1.5h-7v-1.5zm7 3h-7V17h7v-1.3zM5.5 6.5h4V8h-4V6.5zm4 3h-4v1.5h4V9.5z"/></svg>
            </a>
            <a href="https://weibo.com/u/7091908544" target="_blank" rel="noopener noreferrer"
               class="soc-link wb" title="微博">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M10.1 14.5c-2.5-.4-4.8.6-5.2 2.2-.4 1.6 1.3 3.2 3.8 3.6 2.5.4 4.8-.6 5.2-2.2.4-1.6-1.3-3.2-3.8-3.6zm6.2-2.8c-.9-.3-1.9.1-2.2.9-.3.8.1 1.6.9 2 .9.3 1.9-.1 2.2-.9.3-.9-.1-1.7-.9-2zm2.9-1.2c-1.9-1.2-4.3-1.4-6.2-.8-.5.1-.8.7-.7 1.2.2.5.7.8 1.2.7 1.5-.5 3.3-.4 4.8.6 1.5 1 2.2 2.6 1.9 4.3-.1.5.3 1 .8 1.1.5.1 1-.2 1.1-.8.3-2.2-.5-4.3-2.1-5.9l-.8-.4z"/></svg>
            </a>
            <a href="https://github.com" target="_blank" rel="noopener noreferrer"
               class="soc-link gh" title="GitHub">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg>
            </a>
          </div>
        </div>
      </div>

      {# 音乐 #}
      <div class="glass-card side-card music-card">
        <template x-if="music.playlist.length">
          <img class="cover-img" :src="music.currentSong?.cover_url || ''" :alt="music.currentSong?.name || ''"
               @error="$el.style.display='none'">
        </template>
        <template x-if="!music.playlist.length">
          <svg class="w-12 h-12" style="color: rgb(var(--primary))" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/>
          </svg>
        </template>
        <span class="song-name" style="color: rgb(var(--foreground))"
              x-text="music.currentSong?.name || '音乐'"></span>
        <span class="song-artist" style="color: rgb(var(--muted-foreground))"
              x-text="music.currentSong?.artist || ''" x-show="music.playlist.length"></span>
        <div class="music-controls" x-show="music.playlist.length">
          <button @click="music.prev()" class="music-btn" style="color: rgb(var(--primary))" :disabled="!music.hasPrev">
            <svg class="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/>
            </svg>
          </button>
          <button @click="music.toggle()" class="music-btn music-btn-play">
            <svg x-show="!music.isPlaying" class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <path d="M8 5v14l11-7z"/>
            </svg>
            <svg x-show="music.isPlaying" class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/>
            </svg>
          </button>
          <button @click="music.next()" class="music-btn" style="color: rgb(var(--primary))" :disabled="!music.hasNext">
            <svg class="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/>
            </svg>
          </button>
        </div>
        <div class="music-progress" x-show="music.playlist.length"
             @click="music.seek(($event.offsetX / $event.target.offsetWidth))">
          <div class="h-full rounded-full transition-all duration-300"
               style="background: rgb(var(--primary));"
               :style="{ width: (music.progress * 100).toFixed(1) + '%' }"></div>
        </div>
      </div>

      {# 歌词 #}
      <div class="glass-card side-card lyric-card">
        <p class="text-sm italic" style="color: rgb(var(--muted-foreground))"
           x-text="music.currentSong ? (music.currentLrc || '♫ 暂无歌词') : (window.DAILY_MOTTO_TEXT || '长风破浪会有时，直挂云帆济沧海。')"></p>
        <p class="text-xs mt-0.5" style="color: rgb(var(--primary))"
           x-show="music.currentSong"
           x-text="'♫ ' + (music.currentSong?.name || '') + ' — ' + (music.currentSong?.artist || '')"></p>
      </div>

      {# 地图 #}
      <div class="glass-card side-card map-card">
        <a href="{% url 'blog:map' %}" class="block w-full h-full relative">
          <div id="mini-map" style="width:100%;height:100%;"></div>
          <div class="map-overlay">
            <p class="font-semibold text-sm" style="color: rgb(var(--foreground))">地图打卡</p>
            <p class="text-xs" style="color: rgb(var(--muted-foreground))">{{ map_marker_count }} 个足迹</p>
          </div>
        </a>
      </div>

      {# 日历 #}
      <div class="glass-card side-card calendar-card" x-data="calendarWidget">
        <div class="cal-header">
          <span class="cal-title" style="color: rgb(var(--foreground))" x-text="title"></span>
          <div class="cal-nav">
            <button @click="prevMonth" style="color: rgb(var(--muted-foreground))">&lt;</button>
            <button @click="nextMonth" style="color: rgb(var(--muted-foreground))">&gt;</button>
          </div>
        </div>
        <div class="cal-weekdays" style="color: rgb(var(--muted-foreground))">
          <span>日</span><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span>
        </div>
        <div class="cal-grid">
          <template x-for="d in days" :key="d.key">
            <span class="cal-day"
                  :class="{ 'today': d.isToday, 'other-month': !d.isCurrentMonth }"
                  :style="d.isToday ? '' : 'color: rgb(var(--foreground))'"
                  x-text="d.day"></span>
          </template>
        </div>
      </div>

      {# 天气 #}
      <div class="glass-card side-card weather-card" x-data="weatherWidget">
        <template x-if="loading">
          <span class="text-xs" style="color: rgb(var(--muted-foreground))">加载中...</span>
        </template>
        <template x-if="error">
          <span class="text-xs" style="color: rgb(var(--muted-foreground))" x-text="error"></span>
        </template>
        <template x-if="!loading && !error">
          <div class="flex flex-col items-center gap-0.5">
            <span class="weather-icon" x-text="icon"></span>
            <span class="weather-temp" style="color: rgb(var(--foreground))" x-text="temp"></span>
            <span class="weather-desc" style="color: rgb(var(--muted-foreground))" x-text="desc"></span>
            <span class="weather-city" style="color: rgb(var(--muted-foreground))" x-text="city"></span>
          </div>
        </template>
      </div>

    </aside>{# end col-left #}

    {# ==================== 中列 ==================== #}
    <main class="col-mid">

      {% for article in article_list %}
      <article class="glass-card side-card article-card">
        {% with cover=article.get_cover_url %}
        {% if cover %}
        <div class="art-cover">
          <img src="{{ cover }}" alt="{{ article.title }}" loading="lazy">
        </div>
        {% endif %}
        {% endwith %}
        <div class="art-body">
          <div class="art-meta">
            <span class="art-cat" style="background: rgb(var(--primary) / 0.12); color: rgb(var(--primary))">
              {{ article.category.name|default:'未分类' }}
            </span>
            <span class="art-date" style="color: rgb(var(--muted-foreground))">
              {% datetimeformat article.pub_time %}
            </span>
          </div>
          <h2 class="art-title">
            <a href="{{ article.get_absolute_url }}" style="color: rgb(var(--foreground))">{{ article.title }}</a>
          </h2>
          <p class="art-excerpt" style="color: rgb(var(--muted-foreground))">
            {{ article.body|custom_markdown|striptags|truncatechars:150 }}
          </p>
          <a href="{{ article.get_absolute_url }}" class="art-read-more" style="color: rgb(var(--primary))">
            阅读全文 &rarr;
          </a>
        </div>
      </article>
      {% empty %}
      <div class="glass-card side-card p-8 text-center">
        <p style="color: rgb(var(--muted-foreground))">暂无文章</p>
      </div>
      {% endfor %}

      {# 分页 #}
      {% if is_paginated %}
      <nav class="pagination" aria-label="分页导航">
        {% if page_obj.has_previous %}
        <a href="?page={{ page_obj.previous_page_number }}" style="color: rgb(var(--foreground))">&laquo;</a>
        {% endif %}
        {% for num in paginator.page_range %}
          {% if num == page_obj.number %}
          <span class="page-current">{{ num }}</span>
          {% elif num > page_obj.number|add:"-3" and num < page_obj.number|add:"3" %}
          <a href="?page={{ num }}" style="color: rgb(var(--foreground))">{{ num }}</a>
          {% endif %}
        {% endfor %}
        {% if page_obj.has_next %}
        <a href="?page={{ page_obj.next_page_number }}" style="color: rgb(var(--foreground))">&raquo;</a>
        {% endif %}
      </nav>
      {% endif %}

    </main>{# end col-mid #}

    {# ==================== 右列 ==================== #}
    <aside class="col-right">

      {# 推荐文章 #}
      {% if recommended_articles %}
      <div class="glass-card side-card">
        <div class="side-section-title" style="color: rgb(var(--foreground))">推荐文章</div>
        <div class="simple-list">
          {% for rec in recommended_articles %}
          <a href="{{ rec.get_absolute_url }}" style="color: rgb(var(--foreground))">
            {{ rec.title }}
          </a>
          {% endfor %}
        </div>
      </div>
      {% endif %}

      {# 标签云 #}
      <div class="glass-card side-card">
        <div class="side-section-title" style="color: rgb(var(--foreground))">标签云</div>
        <div class="tag-cloud">
          {% for tag in all_tags %}
          <a href="{{ tag.get_absolute_url }}"
             style="background: rgb(var(--primary) / 0.08); color: rgb(var(--primary))">
            {{ tag.name }}
          </a>
          {% endfor %}
        </div>
      </div>

      {# 分类导航 #}
      <div class="glass-card side-card">
        <div class="side-section-title" style="color: rgb(var(--foreground))">分类</div>
        <div class="cat-list">
          {% for cat in all_categories %}
          <a href="{{ cat.get_absolute_url }}" style="color: rgb(var(--foreground))">
            <span>{{ cat.name }}</span>
            <span class="cat-count" style="color: rgb(var(--muted-foreground))">{{ cat.article_set.count }}</span>
          </a>
          {% endfor %}
        </div>
      </div>

      {# 友链 #}
      {% if index_links %}
      <div class="glass-card side-card">
        <div class="side-section-title" style="color: rgb(var(--foreground))">友情链接</div>
        {% for link in index_links %}
        <a href="{{ link.link }}" target="_blank" rel="noopener noreferrer"
           class="link-item" style="color: rgb(var(--foreground))">
          <span>{{ link.name }}</span>
        </a>
        {% endfor %}
      </div>
      {% endif %}

      {# 最近文章 #}
      {% if recent_articles %}
      <div class="glass-card side-card">
        <div class="side-section-title" style="color: rgb(var(--foreground))">最近文章</div>
        <div class="simple-list">
          {% for recent in recent_articles %}
          <a href="{{ recent.get_absolute_url }}" style="color: rgb(var(--foreground))">
            {{ recent.title }}
          </a>
          {% endfor %}
        </div>
      </div>
      {% endif %}

    </aside>{# end col-right #}

  </div>{# end grid-page-inner #}
</section>
```

- [ ] **Step 2: 保留并更新FLIP逻辑**

删除旧的 FLIP 动画相关逻辑（`heroDX`, `heroDY`, `_measured`, `measureAndSetup` 等），简化为纯 scroll-snap 切换，不再需要 FLIP 卡片飞入动画。

```javascript
// 替换 homepageScroll Alpine 组件（index_display.html 底部JS块）
document.addEventListener('alpine:init', () => {
  Alpine.data('homepageScroll', () => ({
    heroMode: true,
    _snapping: false,
    _ticking: false,

    onScroll() {
      if (this._snapping) return;
      if (!this._ticking) {
        this._ticking = true;
        requestAnimationFrame(() => {
          this._doCheck();
          this._ticking = false;
        });
      }
    },

    _doCheck() {
      const sy = window.scrollY;
      const vh = window.innerHeight;
      const thresholdDown = vh * 0.4;
      const thresholdUp = vh * 0.25;

      if (sy > vh * 0.8 && this.heroMode === false) return;
      if (sy < vh * 0.1 && this.heroMode === true) return;

      if (sy > thresholdDown && this.heroMode) {
        this.flipToGrid();
      } else if (sy < thresholdUp && !this.heroMode) {
        this.flipToHero();
      }
    },

    flipToGrid() {
      this.heroMode = false;
      this._snapping = true;
      window.scrollTo({ top: window.innerHeight, behavior: 'smooth' });
      setTimeout(() => { this._snapping = false; }, 900);
    },

    flipToHero() {
      this.heroMode = true;
      this._snapping = true;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => { this._snapping = false; }, 900);
    },
  }));
});
```

- [ ] **Step 3: 日历 Alpine 组件**

在底部JS块中添加：

```javascript
document.addEventListener('alpine:init', () => {
  Alpine.data('calendarWidget', () => ({
    year: new Date().getFullYear(),
    month: new Date().getMonth(), // 0-based
    today: new Date(),

    get title() {
      return `${this.year}年${this.month + 1}月`;
    },

    get days() {
      const days = [];
      const firstDay = new Date(this.year, this.month, 1).getDay(); // 0=Sun
      const lastDate = new Date(this.year, this.month + 1, 0).getDate();
      const prevLastDate = new Date(this.year, this.month, 0).getDate();

      // 上月末尾填充
      for (let i = firstDay - 1; i >= 0; i--) {
        days.push({
          day: prevLastDate - i,
          isCurrentMonth: false,
          isToday: false,
          key: `prev-${prevLastDate - i}`
        });
      }

      // 当月日期
      for (let d = 1; d <= lastDate; d++) {
        const isToday = d === this.today.getDate() &&
                        this.month === this.today.getMonth() &&
                        this.year === this.today.getFullYear();
        days.push({ day: d, isCurrentMonth: true, isToday, key: `cur-${d}` });
      }

      // 下月填充至填满grid (最多42格 = 6行 × 7列，但日历卡片较小，最少保证填满)
      const remaining = 7 - (days.length % 7);
      if (remaining < 7) {
        for (let d = 1; d <= remaining; d++) {
          days.push({ day: d, isCurrentMonth: false, isToday: false, key: `next-${d}` });
        }
      }

      return days;
    },

    prevMonth() {
      if (this.month === 0) { this.year--; this.month = 11; }
      else { this.month--; }
    },
    nextMonth() {
      if (this.month === 11) { this.year++; this.month = 0; }
      else { this.month++; }
    }
  }));
});
```

- [ ] **Step 4: 天气 Alpine 组件**

在底部JS块中添加：

```javascript
document.addEventListener('alpine:init', () => {
  Alpine.data('weatherWidget', () => ({
    loading: true,
    error: '',
    icon: '',
    temp: '',
    desc: '',
    city: '',

    // WMO天气码映射
    weatherIcons: {
      0: '☀️', 1: '🌤️', 2: '⛅', 3: '☁️',
      45: '🌫️', 48: '🌫️',
      51: '🌦️', 53: '🌦️', 55: '🌦️',
      61: '🌧️', 63: '🌧️', 65: '🌧️',
      71: '🌨️', 73: '🌨️', 75: '🌨️',
      80: '🌦️', 81: '🌦️', 82: '🌦️',
      95: '⛈️', 96: '⛈️', 99: '⛈️'
    },
    weatherDesc: {
      0: '晴', 1: '少云', 2: '多云', 3: '阴',
      45: '雾', 48: '雾凇',
      51: '小雨', 53: '中雨', 55: '大雨',
      61: '小雨', 63: '中雨', 65: '大雨',
      71: '小雪', 73: '中雪', 75: '大雪',
      80: '阵雨', 81: '中阵雨', 82: '大阵雨',
      95: '雷暴', 96: '雷暴+冰雹', 99: '雷暴+冰雹'
    },

    async init() {
      try {
        // 1. IP定位
        const geoResp = await fetch('https://ipapi.co/json/');
        const geo = await geoResp.json();
        this.city = geo.city || geo.region || '未知城市';

        // 2. 获取天气 (Open-Meteo)
        const lat = geo.latitude;
        const lon = geo.longitude;
        const weatherResp = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&timezone=auto`
        );
        const weather = await weatherResp.json();
        const cw = weather.current_weather;
        this.temp = `${Math.round(cw.temperature)}°C`;
        const code = cw.weathercode;
        this.icon = this.weatherIcons[code] || '🌡️';
        this.desc = this.weatherDesc[code] || '';
        this.loading = false;
      } catch (e) {
        this.error = '天气不可用';
        this.loading = false;
      }
    }
  }));
});
```

- [ ] **Step 5: 验证页面完整加载**

刷新首页确认所有卡片渲染正确，无JS报错。

---

### Task 4: 去掉导航栏「文章」链接

**Files:**
- Modify: `templates/share_layout/nav_anime.html`

- [ ] **Step 1: 删除桌面端「文章」链接**

删除第43-47行：

```html
            {# 文章 #}
            <a href="/articles.html"
               class="relative rounded-lg px-3.5 py-2 text-sm font-medium whitespace-nowrap transition-all duration-200 hover:bg-[rgb(var(--primary)/0.1)] hover:text-[rgb(var(--primary))] text-[rgb(var(--fg-light)/0.7)] dark:text-[rgb(var(--fg-dark)/0.7)]">
                文章
            </a>
```

- [ ] **Step 2: 删除移动端「文章」链接**

删除第353-361行（移动端文章链接）:

```html
            {# 文章 #}
            <a href="/articles.html"
               @click="$store.nav.mobileOpen = false"
               class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-[rgb(var(--fg-light))] dark:text-[rgb(var(--fg-dark))] transition-colors hover:bg-[rgb(var(--primary)/0.1)] hover:text-[rgb(var(--primary))]">
                <svg class="size-4 text-[rgb(var(--fg-light)/0.4)] dark:text-[rgb(var(--fg-dark)/0.4)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/>
                </svg>
                文章
            </a>
```

- [ ] **Step 3: Commit**

```bash
git add templates/share_layout/nav_anime.html
git commit -m "feat: 导航栏去掉文章链接，保留归档"
```

---

### Task 5: 最终验证与调整

- [ ] **Step 1: 启动服务、检查控制台**

```bash
python manage.py runserver
```

- 访问首页，确认第1页Hero正常
- 滚动到第2页，确认三列布局正常
- 检查左列所有卡片渲染
- 检查中列文章列表和分页
- 检查右列所有卡片渲染
- 检查浏览器控制台无JS错误
- 检查日历切换月份功能
- 检查天气加载
- 检查音乐播放器
- 检查迷你地图
- 检查导航栏文章链接已移除
- 检查归档链接保留

- [ ] **Step 2: 调整 sticky top 值**

如果导航栏高度不是5rem，调整 `.col-left, .col-right { top: 5rem; }` 为实际值。

- [ ] **Step 3: 修复问题并Commit**

```bash
git add templates/blog/index_display.html blog/views.py
git commit -m "feat: 首页重构 — 三列博客布局，左列个人/音乐/地图/日历/天气，中列文章列表，右列推荐/标签/分类/友链/最近文章"
```

---

### 自审

1. **Spec覆盖**: 所有spec要求均有对应任务
2. **无占位符**: 所有代码均有完整实现
3. **类型一致性**: 模板变量名在view和template中一致
