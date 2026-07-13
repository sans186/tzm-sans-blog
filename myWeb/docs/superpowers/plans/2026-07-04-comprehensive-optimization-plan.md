# 综合优化实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 全面优化 myWeb 项目——修复日志上传/编辑/显示 bug、新增双主题切换、重构管理员界面为侧边栏布局、修复评论功能、删除字体设置

**Architecture:** Flask 应用，Jinja2 模板渲染，CSS 模块化管理。后台模板抽象出 `admin_base.html`（侧边栏+顶栏），各子页面继承之。日志详情页双主题通过 `site_config.json` 的 `log_theme` 字段控制，加载对应 CSS 文件。

**Tech Stack:** Python 3.13, Flask, Jinja2, Mistune, Pygments, BeautifulSoup4, Bleach

## Global Constraints

- 延续项目现有风格：暖粉白调（`#c7a88d`, `#ff6fa7`）、仿宋字体（`FangSongCustom`）、毛玻璃效果、圆角卡片
- 不修改后端路由逻辑，仅调整模板和 CSS
- 删除字体设置功能及相关的 typography 路由和模板
- 双主题：`"dark"` = GitHub 深色风格，`"light"` = 清新浅色风格

---

### Task 1: 清理死代码和重复代码

**Files:**
- Modify: `app.py:81-82`
- Modify: `blueprints/log.py:69-96`
- Delete: `blueprints/log.py.bak`
- Delete: `templates/log_detail.html.bak`

- [ ] **Step 1: 删除 `app.py` 重复的 `return app`**

Edit `app.py`，删除第 82 行的重复 `return app`：
```python
    return app

if __name__ == '__main__':
```

- [ ] **Step 2: 删除 `log.py` 中未使用的 `pygments_highlight` 函数**

Edit `blueprints/log.py`，删除第 69-86 行（`def pygments_highlight` 整个函数）和第 88-95 行（`def get_pygments_css` 已挪到下方使用的保留，但 `pygments_highlight` 删除）。

删除第 69-86 行：
```python
def pygments_highlight(code, lang, classes='highlight'):
    """使用Pygments进行语法高亮"""
    ...  # 整个函数体
```

- [ ] **Step 3: 删除备份文件**

```bash
rm "C:/Users/29488/Desktop/myWeb/blueprints/log.py.bak"
rm "C:/Users/29488/Desktop/myWeb/templates/log_detail.html.bak"
```

- [ ] **Step 4: Commit**

```bash
git add app.py blueprints/log.py
git commit -m "chore: remove dead code and backup files"
```

---

### Task 2: 删除字体设置功能

**Files:**
- Modify: `blueprints/admin.py` — 删除 typography 路由和 `save_site_config` 中 typography 处理
- Modify: `templates/admin/dashboard.html` — 移除字体设置链接
- Delete: `templates/admin/typography.html`

- [ ] **Step 1: 删除 typography 路由**

Edit `blueprints/admin.py`，删除第 419-442 行（`@admin_bp.route('/typography', ...)` 整个函数）：
```python
@admin_bp.route('/typography', methods=['GET', 'POST'])
@login_required
def typography():
    ...  # 删除整个函数
```

- [ ] **Step 2: 删除 typography 模板文件**

```bash
rm "C:/Users/29488/Desktop/myWeb/templates/admin/typography.html"
```

- [ ] **Step 3: 更新仪表盘链接**

Edit `templates/admin/dashboard.html`，删除字体设置链接行：
```html
{% extends "base.html" %}
{% block body_class %}page-admin{% endblock %}
{% block content %}
<div class="admin-dashboard">
    <h1>管理面板</h1>
    <ul>
        <li><a href="{{ url_for('admin.edit_about') }}">编辑"关于我"文字</a></li>
        <li><a href="{{ url_for('admin.bg_manager') }}">管理背景图片</a></li>
        <li><a href="{{ url_for('admin.manage_logs') }}">管理日志</a></li>
        <li><a href="{{ url_for('admin.effects') }}">特效设置</a></li>
        <li><a href="{{ url_for('admin.logout') }}">退出登录</a></li>
        <li><a href="/">回到首页</a></li>
    </ul>
</div>
{% endblock %}
```

- [ ] **Step 4: Commit**

```bash
git add blueprints/admin.py templates/admin/dashboard.html templates/admin/typography.html
git commit -m "feat: remove typography feature"
```

---

### Task 3: 创建管理后台基础模板和样式

**Files:**
- Create: `templates/admin/admin_base.html`
- Create: `static/css/admin.css`
- Modify: `static/css/main.css` — 添加 admin.css 导入

- [ ] **Step 1: 创建 `admin.css` — 侧边栏布局 + 统一样式**

```css
/*
 * Admin Styles
 * 管理后台侧边栏布局 + 统一样式
 */

/* ========== 侧边栏布局 ========== */
.admin-layout {
    display: flex;
    min-height: 100vh;
}

/* 侧边栏 */
.admin-sidebar {
    position: fixed;
    left: 0;
    top: 0;
    width: 240px;
    height: 100vh;
    background: rgba(255,240,245,0.95);
    backdrop-filter: blur(12px);
    border-right: 1px solid rgba(220,200,180,0.3);
    padding: 0;
    z-index: 1000;
    display: flex;
    flex-direction: column;
}

.admin-sidebar-header {
    padding: 30px 25px 20px;
    border-bottom: 1px solid rgba(199,168,141,0.2);
}

.admin-sidebar-header .logo-text {
    font-family: 'FangSongCustom', serif;
    font-size: 1.6rem;
    color: #5c4b3c;
    font-weight: bold;
    letter-spacing: 2px;
}

.admin-sidebar-header .logo-sub {
    font-size: 0.8rem;
    color: #b8a99a;
    margin-top: 4px;
}

.admin-nav {
    flex: 1;
    padding: 20px 15px;
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.admin-nav a {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 16px;
    border-radius: 12px;
    text-decoration: none;
    color: #5c4b3c;
    font-size: 0.95rem;
    font-weight: 500;
    transition: all 0.2s ease;
}

.admin-nav a:hover {
    background: rgba(199,168,141,0.15);
    transform: translateX(3px);
}

.admin-nav a.active {
    background: linear-gradient(135deg, #c7a88d, #b39274);
    color: white;
    box-shadow: 0 4px 12px rgba(199,168,141,0.3);
}

.admin-nav-icon {
    font-size: 1.2rem;
    width: 22px;
    text-align: center;
}

.admin-sidebar-footer {
    padding: 20px 25px;
    border-top: 1px solid rgba(199,168,141,0.2);
}

.admin-sidebar-footer a {
    display: flex;
    align-items: center;
    gap: 8px;
    color: #b8a99a;
    text-decoration: none;
    font-size: 0.9rem;
    transition: color 0.2s;
}

.admin-sidebar-footer a:hover {
    color: #e88b8b;
}

/* ========== 主内容区 ========== */
.admin-main {
    flex: 1;
    margin-left: 240px;
    padding: 0;
    min-height: 100vh;
}

/* 顶栏 */
.admin-topbar {
    position: sticky;
    top: 0;
    z-index: 999;
    background: rgba(255,250,245,0.92);
    backdrop-filter: blur(10px);
    border-bottom: 1px solid rgba(220,200,180,0.3);
    padding: 16px 30px;
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.admin-topbar h1 {
    font-family: 'FangSongCustom', serif;
    font-size: 1.4rem;
    color: #5c4b3c;
    font-weight: 600;
}

.admin-topbar-actions {
    display: flex;
    gap: 10px;
    align-items: center;
}

.admin-topbar-actions a {
    padding: 8px 16px;
    border-radius: 20px;
    text-decoration: none;
    font-size: 0.85rem;
    font-weight: 500;
}

.btn-home {
    background: rgba(199,168,141,0.15);
    color: #5c4b3c;
}

.btn-home:hover {
    background: rgba(199,168,141,0.25);
}

.btn-logout {
    background: rgba(232,139,139,0.15);
    color: #e88b8b;
}

.btn-logout:hover {
    background: rgba(232,139,139,0.25);
}

/* 内容区 */
.admin-content {
    padding: 30px;
}

/* ========== 通用卡片 ========== */
.admin-card {
    background: rgba(255,250,245,0.92);
    backdrop-filter: blur(10px);
    border-radius: 20px;
    padding: 30px;
    box-shadow: 0 10px 30px rgba(0,0,0,0.05);
    border: 1px solid rgba(220,200,180,0.3);
    margin-bottom: 20px;
}

.admin-card h2 {
    font-family: 'FangSongCustom', serif;
    font-size: 1.4rem;
    color: #5c4b3c;
    margin-bottom: 20px;
    border-left: 4px solid #c7a88d;
    padding-left: 12px;
}

/* ========== 统计小卡片 ========== */
.stat-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 16px;
    margin-bottom: 24px;
}

.stat-card {
    background: rgba(255,250,245,0.92);
    backdrop-filter: blur(10px);
    border-radius: 16px;
    padding: 24px;
    box-shadow: 0 4px 15px rgba(0,0,0,0.04);
    border: 1px solid rgba(220,200,180,0.3);
    text-align: center;
}

.stat-card .stat-number {
    font-size: 2.4rem;
    font-weight: bold;
    color: #c7a88d;
    font-family: 'FangSongCustom', serif;
}

.stat-card .stat-label {
    font-size: 0.9rem;
    color: #b8a99a;
    margin-top: 4px;
}

/* ========== 表单通用样式 ========== */
.admin-form-group {
    margin-bottom: 20px;
}

.admin-form-group label {
    display: block;
    margin-bottom: 6px;
    color: #5c4b3c;
    font-weight: 500;
    font-size: 0.95rem;
}

.admin-form-group input[type="text"],
.admin-form-group input[type="password"],
.admin-form-group input[type="number"],
.admin-form-group textarea,
.admin-form-group select {
    width: 100%;
    padding: 12px 16px;
    border: 1.5px solid #e0d3c5;
    border-radius: 12px;
    background: rgba(255,255,255,0.8);
    font-size: 0.95rem;
    color: #3a2a2a;
    outline: none;
    transition: border 0.2s;
    font-family: inherit;
}

.admin-form-group input:focus,
.admin-form-group textarea:focus,
.admin-form-group select:focus {
    border-color: #c7a88d;
    box-shadow: 0 0 0 3px rgba(199,168,141,0.1);
}

.admin-form-group textarea {
    min-height: 150px;
    resize: vertical;
}

/* ========== 按钮 ========== */
.admin-btn {
    display: inline-block;
    padding: 10px 24px;
    border-radius: 25px;
    border: none;
    cursor: pointer;
    font-size: 0.95rem;
    font-weight: 600;
    text-decoration: none;
    transition: all 0.2s ease;
}

.admin-btn-primary {
    background: #c7a88d;
    color: white;
}

.admin-btn-primary:hover {
    background: #b39274;
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(199,168,141,0.3);
}

.admin-btn-danger {
    background: none;
    border: 1.5px solid #e88b8b;
    color: #e88b8b;
}

.admin-btn-danger:hover {
    background: #e88b8b;
    color: white;
}

.admin-btn-sm {
    padding: 5px 14px;
    font-size: 0.8rem;
    border-radius: 20px;
}

/* ========== 表格 ========== */
.admin-table {
    width: 100%;
    border-collapse: collapse;
}

.admin-table th {
    text-align: left;
    padding: 12px 16px;
    border-bottom: 2px solid rgba(199,168,141,0.3);
    color: #5c4b3c;
    font-weight: 600;
    font-size: 0.9rem;
}

.admin-table td {
    padding: 14px 16px;
    border-bottom: 1px solid rgba(220,200,180,0.2);
    color: #3a2a2a;
    font-size: 0.95rem;
}

.admin-table tr:hover td {
    background: rgba(199,168,141,0.05);
}

.admin-table .actions-cell {
    display: flex;
    gap: 8px;
    align-items: center;
}

/* ========== 评论管理卡片 ========== */
.comment-admin-btn {
    background: none;
    border: 1px solid #e88b8b;
    color: #e88b8b;
    cursor: pointer;
    padding: 4px 12px;
    border-radius: 4px;
    font-size: 0.85rem;
    transition: all 0.2s;
}

.comment-admin-btn:hover {
    background: #e88b8b;
    color: white;
}

/* ========== 响应式 ========== */
@media (max-width: 768px) {
    .admin-sidebar {
        width: 200px;
    }
    .admin-main {
        margin-left: 200px;
    }
    .admin-content {
        padding: 20px;
    }
}

@media (max-width: 640px) {
    .admin-sidebar {
        display: none;
    }
    .admin-main {
        margin-left: 0;
    }
    .admin-topbar {
        padding: 12px 16px;
    }
}
```

- [ ] **Step 2: 创建 `admin_base.html`**

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{% block title %}管理后台{% endblock %} - sans</title>
    <link rel="stylesheet" href="{{ url_for('static', filename='css/style.css') }}">
    <link rel="stylesheet" href="{{ url_for('static', filename='css/admin.css') }}">
    {% block extra_css %}{% endblock %}
    <script>
        window.EFFECTS_CONFIG = {{ effects_config|tojson }};
    </script>
</head>
<body>
    <div class="admin-layout">
        <!-- 侧边栏 -->
        <aside class="admin-sidebar">
            <div class="admin-sidebar-header">
                <div class="logo-text">sans</div>
                <div class="logo-sub">管理后台</div>
            </div>
            <nav class="admin-nav">
                <a href="{{ url_for('admin.dashboard') }}" class="{% if request.endpoint == 'admin.dashboard' %}active{% endif %}">
                    <span class="admin-nav-icon">📊</span> 仪表盘
                </a>
                <a href="{{ url_for('admin.manage_logs') }}" class="{% if request.endpoint == 'admin.manage_logs' %}active{% endif %}">
                    <span class="admin-nav-icon">📝</span> 日志管理
                </a>
                <a href="{{ url_for('admin.bg_manager') }}" class="{% if request.endpoint == 'admin.bg_manager' %}active{% endif %}">
                    <span class="admin-nav-icon">🖼️</span> 背景管理
                </a>
                <a href="{{ url_for('admin.effects') }}" class="{% if request.endpoint == 'admin.effects' %}active{% endif %}">
                    <span class="admin-nav-icon">✨</span> 特效设置
                </a>
                <a href="{{ url_for('admin.edit_about') }}" class="{% if request.endpoint == 'admin.edit_about' %}active{% endif %}">
                    <span class="admin-nav-icon">👤</span> 关于页面
                </a>
            </nav>
            <div class="admin-sidebar-footer">
                <a href="{{ url_for('admin.logout') }}">← 退出登录</a>
            </div>
        </aside>

        <!-- 主内容 -->
        <div class="admin-main">
            <div class="admin-topbar">
                <h1>{% block page_title %}仪表盘{% endblock %}</h1>
                <div class="admin-topbar-actions">
                    <a href="/" class="btn-home">← 回到首页</a>
                </div>
            </div>
            <div class="admin-content">
                {% with messages = get_flashed_messages(with_categories=true) %}
                {% if messages %}
                <div class="flash-messages">
                    {% for category, message in messages %}
                    <div class="flash-message flash-{{ category }}">{{ message }}</div>
                    {% endfor %}
                </div>
                {% endif %}
                {% endwith %}

                {% block admin_content %}{% endblock %}
            </div>
        </div>
    </div>

    <script src="{{ url_for('static', filename='js/main.js') }}"></script>
    {% block extra_js %}{% endblock %}
</body>
</html>
```

- [ ] **Step 3: 更新 `main.css` 导入 admin.css**

Edit `static/css/main.css`，在末尾添加：
```css
@import url('admin.css');
```

- [ ] **Step 4: Commit**

```bash
git add static/css/admin.css templates/admin/admin_base.html static/css/main.css
git commit -m "feat: add admin sidebar layout and base template"
```

---

### Task 4: 重构管理后台模板（仪表盘、关于、特效、背景、日志、评论）

**Files:**
- Modify: `templates/admin/dashboard.html`
- Modify: `templates/admin/edit_about.html`
- Modify: `templates/admin/effects.html`
- Modify: `templates/admin/bg_manager.html`
- Modify: `templates/admin/manage_logs.html`
- Modify: `templates/admin/manage_comments.html`

- [ ] **Step 1: 重写 `dashboard.html`**

```html
{% extends "admin/admin_base.html" %}
{% block title %}仪表盘{% endblock %}
{% block page_title %}仪表盘{% endblock %}
{% block admin_content %}
<div class="stat-grid">
    <div class="stat-card">
        <div class="stat-number">{{ logs_count }}</div>
        <div class="stat-label">日志总数</div>
    </div>
    <div class="stat-card">
        <div class="stat-number">{{ comments_count }}</div>
        <div class="stat-label">评论总数</div>
    </div>
    <div class="stat-card">
        <div class="stat-number">{{ bg_count }}</div>
        <div class="stat-label">背景资源</div>
    </div>
</div>

<div class="admin-card">
    <h2>快捷操作</h2>
    <div style="display:flex; gap:12px; flex-wrap:wrap;">
        <a href="{{ url_for('log.new_log') }}" class="admin-btn admin-btn-primary">+ 新建日志</a>
        <a href="{{ url_for('admin.manage_logs') }}" class="admin-btn admin-btn-primary" style="background:#b39274;">管理日志</a>
        <a href="{{ url_for('admin.bg_manager') }}" class="admin-btn admin-btn-primary" style="background:#a08870;">背景管理</a>
    </div>
</div>
{% endblock %}
```

- [ ] **Step 2: 重写 `edit_about.html`**

```html
{% extends "admin/admin_base.html" %}
{% block title %}关于页面{% endblock %}
{% block page_title %}关于页面{% endblock %}
{% block admin_content %}
<div class="admin-card">
    <h2>编辑"关于我"文字</h2>
    <form method="POST">
        <div class="admin-form-group">
            <textarea name="about_text" rows="8">{{ about_text }}</textarea>
        </div>
        <button type="submit" class="admin-btn admin-btn-primary">保存</button>
    </form>
</div>
{% endblock %}
```

- [ ] **Step 3: 重写 `effects.html`**

```html
{% extends "admin/admin_base.html" %}
{% block title %}特效设置{% endblock %}
{% block page_title %}特效设置{% endblock %}
{% block admin_content %}
<div class="admin-card">
    <h2>基础特效</h2>
    <form method="POST">
        {% for key, label in [('meteor','流星'), ('sakura','樱花'), ('rain','雨'), ('snow','雪')] %}
        <div class="admin-form-group">
            <label style="display:flex; align-items:center; gap:8px; cursor:pointer;">
                <input type="checkbox" name="{{ key }}" {% if effects[key] %}checked{% endif %}
                       style="width:18px; height:18px; accent-color:#c7a88d;">
                {{ label }}
            </label>
        </div>
        {% endfor %}

        <h2 style="margin-top:30px;">天气强度</h2>
        <div class="admin-form-group">
            <label>雨强度</label>
            <select name="rain_level">
                <option value="light" {% if effects.rain_level == 'light' %}selected{% endif %}>小雨</option>
                <option value="heavy" {% if effects.rain_level == 'heavy' %}selected{% endif %}>大雨</option>
            </select>
        </div>
        <div class="admin-form-group">
            <label>雪强度</label>
            <select name="snow_level">
                <option value="light" {% if effects.snow_level == 'light' %}selected{% endif %}>小雪</option>
                <option value="heavy" {% if effects.snow_level == 'heavy' %}selected{% endif %}>大雪</option>
            </select>
        </div>

        <h2 style="margin-top:30px;">触发概率</h2>
        <div class="admin-form-group">
            <label>每次访问触发天气的概率 (0~1)</label>
            <input type="number" step="0.01" min="0" max="1" name="weather_probability" value="{{ effects.weather_probability }}">
            <p style="color:#b8a99a; font-size:0.85rem; margin-top:6px;">触发后随机选择雨或雪（若两者均开启），持续 10~30 分钟。</p>
        </div>

        <button type="submit" class="admin-btn admin-btn-primary">保存设置</button>
    </form>
</div>
{% endblock %}
```

- [ ] **Step 4: 重写 `manage_logs.html`**

```html
{% extends "admin/admin_base.html" %}
{% block title %}日志管理{% endblock %}
{% block page_title %}日志管理{% endblock %}
{% block admin_content %}
<div class="admin-card">
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
        <h2 style="margin-bottom:0; border-left:none; padding-left:0;">日志列表 ({{ logs|length }})</h2>
        <a href="{{ url_for('log.new_log') }}" class="admin-btn admin-btn-primary">+ 新建日志</a>
    </div>
    <table class="admin-table">
        <thead>
            <tr>
                <th>ID</th>
                <th>标题</th>
                <th>分区</th>
                <th>创建时间</th>
                <th>操作</th>
            </tr>
        </thead>
        <tbody>
            {% for log in logs %}
            <tr>
                <td>{{ log.id }}</td>
                <td>{{ log.title }}</td>
                <td>{{ log.category }}</td>
                <td>{{ log.created_time }}</td>
                <td class="actions-cell">
                    <a href="{{ url_for('log.edit_log', log_id=log.id) }}" class="admin-btn admin-btn-primary admin-btn-sm">编辑</a>
                    <form method="POST" action="{{ url_for('log.delete_log', log_id=log.id) }}" style="display:inline;" onsubmit="return confirm('确定删除？');">
                        <button type="submit" class="admin-btn admin-btn-danger admin-btn-sm">删除</button>
                    </form>
                    <a href="{{ url_for('admin.manage_comments', log_id=log.id) }}" class="admin-btn admin-btn-sm" style="background:rgba(199,168,141,0.15); color:#5c4b3c; border:none;">评论</a>
                </td>
            </tr>
            {% endfor %}
        </tbody>
    </table>
</div>
{% endblock %}
```

- [ ] **Step 5: 重写 `manage_comments.html`**

```html
{% extends "admin/admin_base.html" %}
{% block title %}评论管理{% endblock %}
{% block page_title %}评论管理 — 《{{ log.title }}》{% endblock %}
{% block admin_content %}
<div class="admin-card">
    <a href="{{ url_for('admin.manage_logs') }}" style="color:#c7a88d; text-decoration:none; font-size:0.9rem; display:inline-block; margin-bottom:16px;">← 返回日志管理</a>
    <p style="color:#b8a99a; margin-bottom:20px;">共 {{ comments|length }} 条评论</p>

    {% if comments %}
    <div style="border-top:1px solid rgba(220,200,180,0.3); padding-top:15px;">
        {% for c in comments %}
        <div style="padding:16px 0; border-bottom:1px solid rgba(220,200,180,0.2); display:flex; justify-content:space-between; align-items:flex-start;">
            <div style="flex:1;">
                <div style="font-size:0.85em; color:#b8a99a; margin-bottom:6px;">
                    {{ c.time }}
                    {% if c.is_author %}<span style="display:inline-block; background:#c7a88d; color:white; padding:1px 8px; border-radius:10px; font-size:0.8em; margin-left:6px;">作者</span>{% endif %}
                </div>
                <div style="color:#3a2a2a; word-break:break-word; line-height:1.6;">{{ c.text }}</div>
            </div>
            <form method="POST" action="{{ url_for('log.delete_comment', log_id=log.id, comment_idx=c.index) }}" style="flex-shrink:0; margin-left:15px;" onsubmit="return confirm('确定删除该评论？');">
                <button type="submit" class="comment-admin-btn">删除</button>
            </form>
        </div>
        {% endfor %}
    </div>
    {% else %}
    <p style="color:#b8a99a; text-align:center; padding:40px 0;">暂无评论</p>
    {% endif %}
</div>
{% endblock %}
```

- [ ] **Step 6: 更新 `bg_manager.html` — 继承 admin_base，只改继承+保留内容**

`bg_manager.html` 有大量自定义 CSS 和 JS，需要保留。只改继承声明和添加返回链接。修改第 1-3 行：

```html
{% extends "admin/admin_base.html" %}
{% block title %}背景管理{% endblock %}
{% block page_title %}背景管理{% endblock %}
```

删除 `{% block content %}` 改为 `{% block admin_content %}`，删除末尾 `{% endblock %}` 前的 `{{ url_for('admin.dashboard') }}` 返回链接（侧边栏已有导航）。

- [ ] **Step 7: 更新 `admin.py` dashboard 路由传入统计数**

Edit `blueprints/admin.py`，修改 dashboard 路由（第 88-91 行）：
```python
@admin_bp.route('/')
@login_required
def dashboard():
    logs = read_logs()
    logs_count = len(logs)
    # count comments from all logs
    comments_count = 0
    import os
    comments_dir = os.path.join(current_app.root_path, 'data', 'comments')
    if os.path.isdir(comments_dir):
        for fname in os.listdir(comments_dir):
            if fname.endswith('.json'):
                try:
                    with open(os.path.join(comments_dir, fname), 'r', encoding='utf-8') as f:
                        comments_count += len(json.load(f))
                except:
                    pass
    # count background resources
    images_dir = os.path.join(current_app.static_folder, 'images')
    videos_dir = os.path.join(current_app.static_folder, 'videos')
    bg_count = 0
    for d in [images_dir, videos_dir]:
        if os.path.isdir(d):
            bg_count += len([f for f in os.listdir(d) if f.endswith(('.png','.mp4'))])
    return render_template('admin/dashboard.html', logs_count=logs_count, comments_count=comments_count, bg_count=bg_count)
```

- [ ] **Step 8: Commit**

```bash
git add templates/admin/ blueprints/admin.py
git commit -m "feat: rebuild admin templates with sidebar layout"
```

---

### Task 5: 双主题支持 — 后端配置 + CSS

**Files:**
- Create: `static/css/theme-light.css`
- Modify: `blueprints/admin.py` — load_site_config 增加 log_theme 默认值
- Modify: `blueprints/log.py` — log_detail 传递 theme 到模板
- Modify: `templates/log_detail.html` — 根据 theme 加载 CSS，清理冲突内联样式

- [ ] **Step 1: 创建 `theme-light.css`**

```css
/*
 * Light Theme for Log Detail
 * 浅色清新风格，覆盖深色代码块
 */

/* 代码块容器 — 浅灰背景 */
.detail-content .codehilite {
    background: #f7f6f3;
    border: 1px solid #e3e2e0;
    border-radius: 6px;
    margin: 1em 0;
    overflow-x: auto;
}

.detail-content .codehilite pre {
    background: transparent;
    padding: 16px 20px;
    margin: 0;
    font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
    font-size: 13.6px;
    line-height: 1.5;
    border: none;
    border-radius: 6px;
    white-space: pre;
    word-wrap: normal;
    overflow-x: auto;
    color: #24292f;
}

.detail-content .codehilite pre code {
    background: transparent;
    padding: 0;
    color: #24292f;
    font-family: inherit;
    font-size: inherit;
    white-space: pre;
    word-break: normal;
    word-wrap: normal;
    border: none;
}

/* 传统代码块 — 浅灰背景 */
.detail-content pre:not(.codehilite pre) {
    background: #f7f6f3;
    padding: 16px 20px;
    border-radius: 6px;
    overflow-x: auto;
    margin: 1em 0;
    border: 1px solid #e3e2e0;
    white-space: pre;
    word-wrap: normal;
    color: #24292f;
}

.detail-content pre:not(.codehilite pre) code {
    background: transparent;
    padding: 0;
    color: #24292f;
    font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
    font-size: 13.6px;
    line-height: 1.5;
    white-space: pre;
    word-wrap: normal;
    border: none;
}

/* 代码块语言标签 */
.detail-content .codehilite pre[data-language]::before,
.detail-content > pre[data-language]::before {
    color: #8b949e;
}

/* 复制按钮 — 浅色 */
.code-block-header {
    background: #f0efec;
    border: 1px solid #e3e2e0;
    border-bottom: none;
}

.copy-btn {
    color: #6b6b6b;
}

.copy-btn:hover {
    color: #37352f;
}

/* 行内代码 */
.detail-content code:not(pre code) {
    background: rgba(135,131,120,0.15);
    border-radius: 3px;
    padding: 0.2em 0.4em;
    font-size: 0.85em;
    color: #eb5757;
}

/* 引用块 */
.detail-content blockquote {
    border-left: 3px solid #e3e2e0;
    background: transparent;
    margin: 0.75em 0;
    padding-left: 1.2em;
    color: #6b6b6b;
    font-style: normal;
}

/* 表格 */
.detail-content th {
    background-color: #f7f6f3;
    font-weight: 500;
}

.detail-content th, .detail-content td {
    border: 1px solid #e3e2e0;
    padding: 8px 12px;
}

.detail-content tr:hover {
    background-color: #faf9f8;
}

/* 分割线 */
.detail-content hr {
    border-top: 1px solid #e3e2e0;
}

/* 图片 */
.detail-content img {
    box-shadow: 0 1px 2px rgba(0,0,0,0.04);
}
```

- [ ] **Step 2: 在 admin.py load_site_config 中增加 log_theme 默认值**

Edit `blueprints/admin.py`，在 `load_site_config` 函数 `config.setdefault('effects', ...)` 之后添加：
```python
    config.setdefault('log_theme', 'dark')
```

Edit `app.py` 的 `load_site_config` 同样添加：
```python
    return {
        "main_bg": config.get('main_bg', 'images/main.png'),
        "secondary_bgs": config.get('secondary_bgs', []),
        "about_text": config.get('about_text', ''),
        "log_theme": config.get('log_theme', 'dark'),
        "effects_config": config.get('effects', {...})
    }
```

- [ ] **Step 3: 在 manage_logs 或 effects 页面添加主题切换选项**

在 `effects.html` 的 form 中添加主题选择：
```html
<h2 style="margin-top:30px;">日志主题</h2>
<div class="admin-form-group">
    <label>日志详情页显示主题</label>
    <select name="log_theme">
        <option value="dark" {% if log_theme == 'dark' %}selected{% endif %}>深色 GitHub 风格</option>
        <option value="light" {% if log_theme == 'light' %}selected{% endif %}>浅色清新风格</option>
    </select>
</div>
```

在 `admin.py` 的 effects 路由中处理主题：
```python
effects['log_theme'] = request.form.get('log_theme', 'dark')
```

并将 `log_theme` 保存到 site_config 顶层（不是 effects 内）：
```python
config['log_theme'] = request.form.get('log_theme', 'dark')
```

同时需要在 effects 路由的 GET/POST 中传递 `log_theme` 到模板。修改 `admin.py` effects 路由：
```python
@admin_bp.route('/effects', methods=['GET', 'POST'])
@login_required
def effects():
    config = load_site_config()
    ...
    log_theme = config.get('log_theme', 'dark')
    ...
    if request.method == 'POST':
        ...
        config['log_theme'] = request.form.get('log_theme', 'dark')
        save_site_config(config)
        flash('特效设置已更新', 'success')
        return redirect(url_for('admin.effects'))
    return render_template('admin/effects.html', effects=effects, log_theme=log_theme)
```

- [ ] **Step 4: 更新 `log_detail.html`，根据 log_theme 加载对应 CSS，移除冲突内联样式**

```html
{% extends "base.html" %}
{% block body_class %}page-detail{% endblock %}

{% block extra_css %}
<link rel="stylesheet" href="{{ url_for('static', filename='css/main.css') }}">
<style>
{{ pygments_css | safe }}
</style>
{% if log_theme == 'light' %}
<link rel="stylesheet" href="{{ url_for('static', filename='css/theme-light.css') }}">
{% endif %}
{% endblock %}
```

同时删除 `log_detail.html` 中第 6-221 行的内联 `<style>` 块（从 `/* Pygments 生成的代码高亮样式...` 到 `</style>` 之前的所有内联样式），这些样式要么已在 `components.css`（深色主题默认），要么在 `theme-light.css`（浅色主题覆盖）。

- [ ] **Step 5: 更新 `log_detail` 路由传递 log_theme**

Edit `blueprints/log.py`，修改 `log_detail` 路由：
```python
@log_bp.route('/<int:log_id>')
def log_detail(log_id):
    logs = read_logs()
    log = next((item for item in logs if item.get('id') == log_id), None)
    if log is None:
        abort(404)
    headings = extract_headings_from_html(log.get('content', ''))
    comments = read_comments(log_id)
    comments = list(reversed(comments))
    pygments_css = get_pygments_css()
    from app import load_site_config
    site_config = load_site_config()
    log_theme = site_config.get('log_theme', 'dark')
    return render_template('log_detail.html', log=log, headings=headings, comments=comments, pygments_css=pygments_css, log_theme=log_theme)
```

- [ ] **Step 6: Commit**

```bash
git add static/css/theme-light.css blueprints/admin.py blueprints/log.py app.py templates/log_detail.html templates/admin/effects.html
git commit -m "feat: add dual theme support for log detail pages"
```

---

### Task 6: 修复评论样式和权限展示

**Files:**
- Modify: `static/css/comments.css` — 补充缺失样式

- [ ] **Step 1: 补充 `comments.css` 缺失样式**

在 `comments.css` 末尾追加：
```css
/* 评论管理按钮 */
.comment-admin-btn {
    background: none;
    border: 1px solid #e88b8b;
    color: #e88b8b;
    cursor: pointer;
    padding: 4px 12px;
    border-radius: 4px;
    font-size: 0.8rem;
    transition: all 0.2s;
}

.comment-admin-btn:hover {
    background: #e88b8b;
    color: white;
}

/* 评论表单输入框聚焦 */
.comment-form textarea:focus {
    outline: none;
    border-color: #c7a88d;
    box-shadow: 0 0 0 3px rgba(199,168,141,0.1);
}

/* 适配移动端 */
@media (max-width: 640px) {
    .comment-section {
        padding: 20px;
    }
}
```

- [ ] **Step 2: Commit**

```bash
git add static/css/comments.css
git commit -m "fix: add missing comment admin button styles"
```

---

### Task 7: 统一 components.css 为深色 GitHub 默认主题

**Files:**
- Modify: `static/css/components.css` — 确保代码块深色主题为默认

- [ ] **Step 1: 检查并确保 `components.css` 代码块样式完整**

`components.css` 已经定义了深色代码块（`#0d1117` 背景），但需要确保没有和内联样式冲突。由于 `log_detail.html` 的内联样式已在 Task 5 删除，`components.css` 自然成为默认。

添加段落紧凑间距（GitHub 风格）：
```css
/* 段落紧凑间距 */
.detail-content p {
    margin: 0 0 0.75em;
}

.detail-content p:last-child {
    margin-bottom: 0;
}
```

- [ ] **Step 2: Commit**

```bash
git add static/css/components.css
git commit -m "style: ensure dark github theme as default in components.css"
```

---

### Task 8: 最终验证

- [ ] **Step 1: 启动 Flask 应用测试**

```bash
cd "C:/Users/29488/Desktop/myWeb" && python run.py
```

- [ ] **Step 2: 验证清单**

- [ ] 访问首页 → 正常显示
- [ ] 管理员登录 → 能正常登录
- [ ] 仪表盘 → 侧边栏 + 统计卡片展示正确
- [ ] 日志管理 → 表格展示、新建/编辑/删除按钮正常
- [ ] 评论管理 → 评论列表、删除按钮样式正常
- [ ] 特效设置 → 主题选择、特效开关正常
- [ ] 背景管理 → 拖拽和上传功能正常
- [ ] 关于页面 → 文字编辑正常
- [ ] 深色主题 → 日志详情页代码块深色背景
- [ ] 浅色主题 → 切换后日志详情页代码块浅色背景
- [ ] 新建日志 → 上传 .md + 图片正常
- [ ] 编辑日志 → 修改标题/分类/上传新文件正常
- [ ] 评论功能 → 发表评论、删除评论正常
- [ ] 非管理员 → 日志详情无编辑/删除按钮

- [ ] **Step 3: Commit any fixes found during testing**

```bash
git add -A
git commit -m "fix: issues found during testing"
```
