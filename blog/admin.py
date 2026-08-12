import os
import random
import requests as http_requests

from django import forms
from django.contrib import admin
from django.contrib.auth import get_user_model
from django.shortcuts import render
from django.urls import reverse
from django.utils.html import format_html
from django.utils.translation import gettext_lazy as _

# Register your models here.
from .models import (Album, Article, Anime, AnimeCharacter, BackgroundImage,
                        Category, DefaultCover, DomainMapping, GuestbookMessage, Links, MapMarker, Movie,
                        PetState, Photo, SideBar, Song, Tag, BlogSettings,
                        AboutSocialLink, TechStack)


class NonSuperuserHiddenMixin:
    """非超管用户看不到这个模块"""

    def has_module_permission(self, request):
        if not request.user.is_superuser:
            return False
        return super().has_module_permission(request)


class BlogOwnerFilterMixin:
    """queryset 按 request.blog_owner 过滤，非超管只能看自己的数据"""

    def get_queryset(self, request):
        qs = super().get_queryset(request)
        if request.user.is_superuser:
            return qs
        owner = getattr(request, 'blog_owner', None) or request.user
        # 根据模型字段名过滤
        for field in ('author', 'owner', 'user', 'uploaded_by'):
            if hasattr(self.model, field):
                return qs.filter(**{field: owner})
        return qs


class ArticleForm(forms.ModelForm):
    # body = forms.CharField(widget=AdminPagedownWidget())

    class Meta:
        model = Article
        fields = '__all__'


def makr_article_publish(modeladmin, request, queryset):
    queryset.update(status='p')


def draft_article(modeladmin, request, queryset):
    queryset.update(status='d')


def close_article_commentstatus(modeladmin, request, queryset):
    queryset.update(comment_status='c')


def open_article_commentstatus(modeladmin, request, queryset):
    queryset.update(comment_status='o')


makr_article_publish.short_description = _('Publish selected articles')
draft_article.short_description = _('Draft selected articles')
close_article_commentstatus.short_description = _('Close article comments')
open_article_commentstatus.short_description = _('Open article comments')


class ArticlelAdmin(BlogOwnerFilterMixin, admin.ModelAdmin):
    list_per_page = 20
    search_fields = ('body', 'title')
    form = ArticleForm
    list_display = (
        'id',
        'title',
        'cover_thumbnail',
        'author',
        'link_to_category',
        'pub_time',
        'creation_time',
        'views',
        'status',
        'type',
        'article_order')
    list_display_links = ('id', 'title')
    list_filter = ('status', 'type', 'category')
    date_hierarchy = 'creation_time'
    filter_horizontal = ('tags',)
    exclude = ('creation_time', 'last_modify_time')
    view_on_site = True
    actions = [
        makr_article_publish,
        draft_article,
        close_article_commentstatus,
        open_article_commentstatus]
    raw_id_fields = ('author', 'category',)
    fieldsets = (
        (None, {
            'fields': ('title', 'body', 'status', 'type', 'comment_status')
        }),
        (_('Cover & Meta'), {
            'fields': ('cover', 'pub_time', 'category', 'tags'),
            'description': _('封面图留空则自动从正文提取首张图片，或使用默认封面')
        }),
        (_('Author & Order'), {
            'fields': ('author', 'article_order', 'show_toc'),
        }),
    )

    def cover_thumbnail(self, obj):
        url = obj.get_cover_url()
        if url:
            return format_html('<img src="{}" style="max-height:40px;border-radius:4px" />', url)
        return '-'
    cover_thumbnail.short_description = _('cover')

    def link_to_category(self, obj):
        info = (obj.category._meta.app_label, obj.category._meta.model_name)
        link = reverse('admin:%s_%s_change' % info, args=(obj.category.id,))
        return format_html(u'<a href="%s">%s</a>' % (link, obj.category.name))

    link_to_category.short_description = _('category')

    def get_form(self, request, obj=None, **kwargs):
        if not request.user.is_superuser:
            saved_raw_id = self.raw_id_fields
            self.raw_id_fields = ()
        try:
            form = super(ArticlelAdmin, self).get_form(request, obj, **kwargs)
        finally:
            if not request.user.is_superuser:
                self.raw_id_fields = saved_raw_id
        if not request.user.is_superuser:
            owner = getattr(request, 'blog_owner', None) or request.user
            form.base_fields['author'].queryset = get_user_model().objects.filter(pk=owner.pk)
            form.base_fields['category'].queryset = Category.objects.filter(author=owner)
        return form

    def formfield_for_manytomany(self, db_field, request, **kwargs):
        if db_field.name == 'tags' and not request.user.is_superuser:
            owner = getattr(request, 'blog_owner', None) or request.user
            kwargs['queryset'] = Tag.objects.filter(author=owner)
        return super().formfield_for_manytomany(db_field, request, **kwargs)

    def save_model(self, request, obj, form, change):
        super(ArticlelAdmin, self).save_model(request, obj, form, change)

    def get_view_on_site_url(self, obj=None):
        if obj:
            url = obj.get_full_url()
            return url
        else:
            from djangoblog.utils import get_current_site
            site = get_current_site().domain
            return site


class TagAdmin(BlogOwnerFilterMixin, admin.ModelAdmin):
    exclude = ('slug', 'last_mod_time', 'creation_time')

    def save_model(self, request, obj, form, change):
        if not obj.author_id:
            obj.author = getattr(request, 'blog_owner', None) or request.user
        super().save_model(request, obj, form, change)


class CategoryAdmin(BlogOwnerFilterMixin, admin.ModelAdmin):
    list_display = ('name', 'parent_category', 'index', 'is_private')
    list_filter = ('is_private',)
    exclude = ('slug', 'last_mod_time', 'creation_time')

    def save_model(self, request, obj, form, change):
        if not obj.author_id:
            obj.author = getattr(request, 'blog_owner', None) or request.user
        super().save_model(request, obj, form, change)


class LinksAdmin(NonSuperuserHiddenMixin, admin.ModelAdmin):
    list_display = ('name', 'sequence', 'is_enable', 'avatar_preview')
    fields = ('name', 'link', 'avatar', 'description', 'sequence', 'show_type', 'is_enable')
    exclude = ('last_mod_time', 'creation_time')

    def avatar_preview(self, obj):
        if obj.avatar:
            return format_html('<img src="{}" style="max-height:40px; border-radius:50%;">', obj.avatar.url)
        return '-'
    avatar_preview.short_description = '头像'


class SideBarAdmin(BlogOwnerFilterMixin, admin.ModelAdmin):
    list_display = ('name', 'content', 'is_enable', 'sequence')
    exclude = ('last_mod_time', 'creation_time')

    def save_model(self, request, obj, form, change):
        if not obj.user_id:
            obj.user = getattr(request, 'blog_owner', None) or request.user
        super().save_model(request, obj, form, change)


class GuestbookMessageAdmin(admin.ModelAdmin):
    list_display = ('author', 'body_short', 'creation_time', 'is_enable')
    list_filter = ('is_enable',)
    search_fields = ('author__username', 'body')

    def body_short(self, obj):
        return obj.body[:60] + ('...' if len(obj.body) > 60 else '')
    body_short.short_description = '内容'


class AlbumAdmin(BlogOwnerFilterMixin, admin.ModelAdmin):
    list_display = ('name', 'permission_type', 'photo_count', 'creation_time')
    list_filter = ('permission_type',)
    search_fields = ('name', 'description')
    prepopulated_fields = {'slug': ('name',)}
    exclude = ('creation_time', 'last_modify_time', 'owner')

    def photo_count(self, obj):
        return obj.photos.count()
    photo_count.short_description = _('photos')

    def save_model(self, request, obj, form, change):
        if not obj.owner_id:
            obj.owner = getattr(request, 'blog_owner', None) or request.user
        super().save_model(request, obj, form, change)


class PhotoAdmin(BlogOwnerFilterMixin, admin.ModelAdmin):
    list_display = ('id', 'album', 'caption', 'order', 'uploaded_by', 'creation_time')
    list_filter = ('album',)
    search_fields = ('caption', 'album__name')
    exclude = ('creation_time', 'last_modify_time')
    raw_id_fields = ('album', 'uploaded_by')

    def save_model(self, request, obj, form, change):
        if not obj.uploaded_by_id:
            obj.uploaded_by = getattr(request, 'blog_owner', None) or request.user
        super().save_model(request, obj, form, change)


# [PHASE3] 音乐模块 — SongAdmin (NCM 搜索自动填充)
class SongAdmin(admin.ModelAdmin):
    list_display = ('name', 'artist', 'album', 'duration', 'order', 'is_active', 'creation_time')
    list_filter = ('is_active',)
    search_fields = ('name', 'artist', 'album')
    list_editable = ('order', 'is_active')
    exclude = ('creation_time',)

    class Media:
        js = ('blog/song_admin.js',)

    def changeform_view(self, request, object_id=None, form_url='', extra_context=None):
        extra_context = extra_context or {}
        extra_context['ncm_available'] = True  # JS 端检测降级
        return super().changeform_view(request, object_id, form_url, extra_context)


class AboutSocialLinkInline(admin.StackedInline):
    model = AboutSocialLink
    extra = 0


class TechStackInline(admin.StackedInline):
    model = TechStack
    extra = 0


class BlogSettingsAdmin(BlogOwnerFilterMixin, admin.ModelAdmin):
    """博客配置 — 每个用户独立编辑自己的"""

    fieldsets = (
        ('站点信息', {
            'fields': ('user', 'site_name', 'site_description', 'about_signature')
        }),
        ('关于页面', {
            'fields': ('about_avatar', 'about_bio', 'about_description',
                       'about_timeline', 'site_start_date')
        }),
        ('SEO', {
            'fields': ('site_seo_description', 'site_keywords', 'article_sub_length')
        }),
        ('外观与布局', {
            'fields': ('color_scheme', 'global_header', 'global_footer',
                       'sidebar_article_count', 'sidebar_comment_count', 'article_comment_count')
        }),
        ('备案与统计', {
            'fields': ('beian_code', 'show_gongan_code', 'gongan_beiancode', 'analytics_code')
        }),
        ('广告与评论', {
            'fields': ('show_google_adsense', 'google_adsense_codes',
                       'open_site_comment', 'comment_need_review')
        }),
        ('Token 配置', {
            'fields': ('daily_token_base', 'daily_token_per_level', 'daily_token_cap')
        }),
    )

    inlines = [AboutSocialLinkInline, TechStackInline]

    def changelist_view(self, request, extra_context=None):
        from django.http import HttpResponseRedirect
        owner = getattr(request, 'blog_owner', None) or request.user
        obj = BlogSettings.objects.filter(user=owner).first()
        if obj:
            return HttpResponseRedirect(
                reverse('admin:blog_blogsettings_change', args=[obj.pk])
            )
        return HttpResponseRedirect(
            reverse('admin:blog_blogsettings_add')
        )

    def save_model(self, request, obj, form, change):
        if not obj.user_id:
            obj.user = getattr(request, 'blog_owner', None) or request.user
        super().save_model(request, obj, form, change)
        from djangoblog.utils import cache
        cache.clear()
        self.message_user(request, '设置已保存，缓存已清除')


# [PHASE4] 背景图片 Admin（仅超管可见，共享资源）
class BackgroundImageAdmin(NonSuperuserHiddenMixin, admin.ModelAdmin):
    list_display = ('id', 'image_thumbnail', 'order', 'is_active')
    list_editable = ('order', 'is_active')

    def image_thumbnail(self, obj):
        if obj.image:
            return format_html('<img src="{}" style="max-height:60px; border-radius: 4px;">', obj.image.url)
        return '-'
    image_thumbnail.short_description = '预览'


# [PHASE4] 默认封面 Admin（仅超管可见，共享资源）
class DefaultCoverAdmin(NonSuperuserHiddenMixin, admin.ModelAdmin):
    list_display = ('id', 'image_thumbnail', 'order', 'is_active')
    list_editable = ('order', 'is_active')

    def image_thumbnail(self, obj):
        if obj.image:
            return format_html('<img src="{}" style="max-height:60px; border-radius: 4px;">', obj.image.url)
        return '-'
    image_thumbnail.short_description = '预览'



# [2.0 Batch 5] 音乐卡片背景 Admin（仅超管可见，共享资源）
class MusicBackgroundAdmin(NonSuperuserHiddenMixin, admin.ModelAdmin):
    list_display = ('id', 'image_thumbnail', 'order', 'is_active')
    list_editable = ('order', 'is_active')

    def image_thumbnail(self, obj):
        if obj.image:
            return format_html('<img src="{}" style="max-height:60px; border-radius: 4px;">', obj.image.url)
        return '-'
    image_thumbnail.short_description = '预览'


# [PHASE4] 地图标记 Admin（仅超管可见）
class MapMarkerAdmin(NonSuperuserHiddenMixin, admin.ModelAdmin):
    list_display = ('name', 'lat', 'lng', 'marker_type', 'order', 'is_active')
    list_editable = ('order', 'is_active')
    list_filter = ('marker_type', 'is_active')
    search_fields = ('name', 'note')


# [PHASE5] 桌宠状态 Admin
class PetStateAdmin(admin.ModelAdmin):
    list_display = ('user', 'level', 'exp', 'daily_token_used', 'daily_token_date',
                    'consecutive_days', 'total_conversations', 'memory_enabled', 'updated_at')
    list_filter = ('level', 'memory_enabled')
    search_fields = ('user__username',)
    readonly_fields = ('created_at', 'updated_at', 'level', 'exp')
    fieldsets = (
        ('用户信息', {'fields': ('user', 'level', 'exp')}),
        ('Token 配额', {'fields': ('daily_token_used', 'daily_token_date')}),
        ('游戏经验', {'fields': ('daily_exp_rock_paper_scissors', 'daily_exp_candy_catch',
                                 'daily_exp_quiz', 'daily_exp_chat', 'daily_exp_date')}),
        ('记忆', {'fields': ('memory', 'memory_enabled')}),
        ('配件', {'fields': ('accessories',)}),
        ('偏好', {'fields': ('quiz_category',)}),
        ('统计', {'fields': ('consecutive_days', 'last_visit_date', 'total_conversations',
                             'created_at', 'updated_at')}),
    )


# [2.0 Batch 3] 动画角色 Inline
class AnimeCharacterInline(admin.StackedInline):
    model = AnimeCharacter
    extra = 0
    fields = ('name', 'cv_info', 'image', 'order')


class DomainMappingAdmin(admin.ModelAdmin):
    list_display = ('subdomain', 'user', 'is_active', 'created_at')
    list_filter = ('is_active',)
    search_fields = ('subdomain', 'user__username')


# [2.0 Batch 3] 动画 Admin（含 Zip 导入） — 仅超管可见
class AnimeAdmin(NonSuperuserHiddenMixin, admin.ModelAdmin):
    list_display = ('name', 'eps', 'air_date', 'is_active', 'created_at')
    list_filter = ('is_active',)
    search_fields = ('name', 'description')
    inlines = [AnimeCharacterInline]
    fields = ('name', 'eps', 'air_date', 'description', 'cover', 'source_dir', 'is_active')

    def get_urls(self):
        from django.urls import path
        urls = super().get_urls()
        custom_urls = [
            path('import-zip/', self.admin_site.admin_view(self.import_zip_view),
                 name='anime_import_zip'),
        ]
        return custom_urls + urls

    def import_zip_view(self, request):
        import json
        import os
        import shutil
        import tempfile
        import zipfile

        from django.core.files import File
        from django.contrib import messages
        from django.shortcuts import redirect, render

        context = dict(
            self.admin_site.each_context(request),
            title='导入动漫 ZIP',
        )
        if request.method == 'POST':
            zip_file = request.FILES.get('zip_file')
            if not zip_file:
                messages.error(request, '请选择 ZIP 文件')
                return render(request, 'admin/anime/import_zip.html', context)

            tmpdir = None
            try:
                tmpdir = tempfile.mkdtemp()
                with zipfile.ZipFile(zip_file, 'r') as zf:
                    zf.extractall(tmpdir)

                info_path = os.path.join(tmpdir, 'info.json')
                if not os.path.exists(info_path):
                    for root, dirs, files in os.walk(tmpdir):
                        if 'info.json' in files:
                            info_path = os.path.join(root, 'info.json')
                            tmpdir = root
                            break

                if not os.path.exists(info_path):
                    messages.error(request, 'ZIP 中未找到 info.json')
                    return render(request, 'admin/anime/import_zip.html', context)

                with open(info_path, 'r', encoding='utf-8') as f:
                    info = json.load(f)

                name = info.get('name', '')
                source_dir_name = os.path.basename(zip_file.name).replace('.zip', '')

                if Anime.objects.filter(source_dir=source_dir_name).exists():
                    messages.warning(request, f'动漫 "{name}" 已存在于数据库中，跳过')
                    return redirect('admin:blog_anime_changelist')

                anime = Anime(
                    name=name,
                    eps=info.get('num', ''),
                    air_date=info.get('time', ''),
                    description=info.get('description', ''),
                    source_dir=source_dir_name,
                )

                for ext in ['.jpg', '.jpeg', '.png', '.webp']:
                    cover_path = os.path.join(tmpdir, f'cover{ext}')
                    if os.path.exists(cover_path):
                        safe_name = name.replace('/', '_').replace('\\', '_')
                        with open(cover_path, 'rb') as cf:
                            anime.cover.save(f'{safe_name}_cover{ext}', File(cf), save=False)
                        break

                anime.save()

                characters = info.get('characters', {})
                char_order = 0
                for key in sorted(characters.keys(),
                                  key=lambda k: int(k) if k.isdigit() else float('inf')):
                    char_data = characters[key]
                    char_name = char_data.get('name', '')
                    char = AnimeCharacter(
                        anime=anime,
                        name=char_name,
                        cv_info=char_data.get('cv_info', ''),
                        order=char_order,
                    )
                    for ext in ['.jpg', '.jpeg', '.png', '.webp']:
                        char_img = os.path.join(tmpdir, f'{char_name}{ext}')
                        if os.path.exists(char_img):
                            safe_char = char_name.replace('/', '_').replace('\\', '_')
                            with open(char_img, 'rb') as cf:
                                char.image.save(f'{name}_{safe_char}{ext}', File(cf), save=False)
                            break
                    char.save()
                    char_order += 1

                messages.success(request, f'成功导入: {name} ({char_order} 个角色)')
                return redirect('admin:blog_anime_changelist')

            except Exception as e:
                messages.error(request, f'导入失败: {str(e)}')
                return render(request, 'admin/anime/import_zip.html', context)
            finally:
                if tmpdir and os.path.isdir(tmpdir):
                    shutil.rmtree(tmpdir, ignore_errors=True)

        return render(request, 'admin/anime/import_zip.html', context)


# [2.0 Batch 3] 电影 Admin（含 TMDB 搜索） — 仅超管可见
class MovieAdmin(NonSuperuserHiddenMixin, admin.ModelAdmin):
    list_display = ('title', 'original_title', 'tmdb_id', 'release_date', 'added_at')
    search_fields = ('title', 'original_title')
    fields = ('tmdb_id', 'title', 'original_title', 'poster_url',
              'overview', 'cast', 'release_date', 'runtime')

    def get_urls(self):
        from django.urls import path
        urls = super().get_urls()
        custom_urls = [
            path('tmdb-search/', self.admin_site.admin_view(self.tmdb_search_view),
                 name='movie_tmdb_search'),
            path('tmdb-fetch/', self.admin_site.admin_view(self.tmdb_fetch_view),
                 name='movie_tmdb_fetch'),
        ]
        return custom_urls + urls

    def _tmdb_proxy(self):
        proxy = os.environ.get('TMDB_PROXY', '')
        if proxy:
            return {'http': proxy, 'https': proxy}
        return None

    def tmdb_search_view(self, request):
        context = dict(
            self.admin_site.each_context(request),
            title='TMDB 搜索电影',
            tmdb_api_key=os.environ.get('TMDB_API_KEY', ''),
        )
        return render(request, 'admin/movie/tmdb_search.html', context)

    def tmdb_fetch_view(self, request):
        import json as _json
        from django.http import JsonResponse
        from django.views.decorators.csrf import csrf_exempt

        if request.method != 'POST':
            return JsonResponse({'ok': False, 'error': '仅支持 POST'}, status=405)

        try:
            data = _json.loads(request.body)
        except Exception:
            return JsonResponse({'ok': False, 'error': '无效的 JSON'}, status=400)

        tmdb_id = data.get('tmdb_id')
        if not tmdb_id:
            return JsonResponse({'ok': False, 'error': '缺少 TMDB ID'}, status=400)

        poster_url = ''
        if data.get('poster_path'):
            poster_url = f'https://image.tmdb.org/t/p/w500{data["poster_path"]}'

        cast_list = data.get('cast', [])

        movie, created = Movie.objects.update_or_create(
            tmdb_id=tmdb_id,
            defaults={
                'title': data.get('title', ''),
                'original_title': data.get('original_title', ''),
                'poster_url': poster_url,
                'overview': data.get('overview', ''),
                'cast': cast_list,
                'release_date': data.get('release_date') or None,
                'runtime': data.get('runtime'),
            },
        )

        return JsonResponse({
            'ok': True,
            'created': created,
            'title': movie.title,
            'redirect': '/admin/blog/movie/',
        })


# [2.0 Batch 4] 人物 Admin — 仅超管可见
class PersonAdmin(NonSuperuserHiddenMixin, admin.ModelAdmin):
    list_display = ('name', 'name_en', 'birth', 'death', 'nationality', 'is_active', 'created_at')
    list_filter = ('is_active',)
    search_fields = ('name', 'name_en', 'bio')
    fields = ('name', 'name_en', 'birth', 'death', 'nationality', 'photo', 'bio',
              'timeline', 'quotes', 'source_dir', 'is_active')

    def save_model(self, request, obj, form, change):
        """自动生成百科概述（bio 为空时调用智谱 API）"""
        if not obj.bio:
            obj.bio = self._generate_bio(obj.name, obj.name_en)
        super().save_model(request, obj, form, change)

    def _generate_bio(self, name, name_en):
        api_keys = [
            os.environ.get('ZHIPU_API_KEY_1', '31f903755f07457f91275f22a2890c15.UqCEhHiMVVmwtTtV'),
            os.environ.get('ZHIPU_API_KEY_2', '100cb8ff01a540568293bddf626241c5.by2lQbs0KJYf0keY'),
            os.environ.get('ZHIPU_API_KEY_3', 'f837ac68ccfc4f4bbc1a6b20b8a9f901.qFUbGNkfGCuLvDQI'),
            os.environ.get('ZHIPU_API_KEY_4', '7777e188fdaf451daec11da67acdf699.HJRiFMpzWTHP38zN'),
            os.environ.get('ZHIPU_API_KEY_5', '3ffda7efceaa4662a0a475cab2e84e57.5cG7YqQZGnQZxR35'),
        ]
        import random, requests
        key = random.choice(api_keys)
        url = 'https://open.bigmodel.cn/api/paas/v4/chat/completions'
        headers = {'Authorization': f'Bearer {key}', 'Content-Type': 'application/json'}
        prompt = f'请写一篇约500字的百科式人物概述，介绍{name}（{name_en}）。客观陈述生平事实，不评价不赞美不批评，语言简洁如百科词条。'
        data = {
            'model': 'glm-4-flash',
            'messages': [{'role': 'user', 'content': prompt}],
            'max_tokens': 800,
            'temperature': 0.3
        }
        try:
            r = requests.post(url, headers=headers, json=data, timeout=30)
            if r.status_code == 200:
                return r.json()['choices'][0]['message']['content'].strip()
        except Exception:
            pass
        return ''


# [2.0 Batch 4] 艺术画 Admin — 仅超管可见
class ArtAdmin(NonSuperuserHiddenMixin, admin.ModelAdmin):
    list_display = ('title', 'creator_name', 'year', 'is_active', 'created_at')
    list_filter = ('is_active',)
    search_fields = ('title', 'creator_name', 'context')
    fields = ('title', 'creator_name', 'year', 'image', 'context', 'source_dir', 'is_active')

    def get_urls(self):
        from django.urls import path
        urls = super().get_urls()
        custom_urls = [
            path('scan-import/', self.admin_site.admin_view(self.scan_import_view),
                 name='art_scan_import'),
        ]
        return custom_urls + urls

    def scan_import_view(self, request):
        from django.contrib import messages
        from django.shortcuts import redirect, render
        import re, shutil

        if request.method == 'POST':
            return self._do_scan_import(request)

        # GET: show scan result first
        painting_dir = 'static/painting'
        existing = set(Art.objects.values_list('source_dir', flat=True))
        pattern = re.compile(r'^(.+)-(.+)-(\d{4})\.(jpg|jpeg|png|webp)$', re.I)
        found = []

        for f in sorted(os.listdir(painting_dir)):
            if not os.path.isfile(os.path.join(painting_dir, f)):
                continue
            m = pattern.match(f)
            if not m:
                found.append({'filename': f, 'status': 'bad_name', 'title': '', 'creator': '', 'year': ''})
                continue
            source_dir = f.rsplit('.', 1)[0]
            if source_dir in existing:
                found.append({'filename': f, 'status': 'exists', 'title': m.group(1), 'creator': m.group(2), 'year': m.group(3)})
            else:
                found.append({'filename': f, 'status': 'new', 'title': m.group(1), 'creator': m.group(2), 'year': m.group(3)})

        context = dict(
            self.admin_site.each_context(request),
            title='扫描导入艺术画',
            found=found,
            new_count=sum(1 for f in found if f['status'] == 'new'),
        )
        return render(request, 'admin/art/scan_import.html', context)

    def _do_scan_import(self, request):
        from django.contrib import messages
        from django.shortcuts import redirect
        import re, shutil, requests

        painting_dir = 'static/painting'
        upload_dir = 'uploads/art/paintings'
        os.makedirs(upload_dir, exist_ok=True)

        existing = set(Art.objects.values_list('source_dir', flat=True))
        pattern = re.compile(r'^(.+)-(.+)-(\d{4})\.(jpg|jpeg|png|webp)$', re.I)

        api_keys = [
            os.environ.get('ZHIPU_API_KEY_1', '31f903755f07457f91275f22a2890c15.UqCEhHiMVVmwtTtV'),
            os.environ.get('ZHIPU_API_KEY_2', '100cb8ff01a540568293bddf626241c5.by2lQbs0KJYf0keY'),
            os.environ.get('ZHIPU_API_KEY_3', 'f837ac68ccfc4f4bbc1a6b20b8a9f901.qFUbGNkfGCuLvDQI'),
            os.environ.get('ZHIPU_API_KEY_4', '7777e188fdaf451daec11da67acdf699.HJRiFMpzWTHP38zN'),
            os.environ.get('ZHIPU_API_KEY_5', '3ffda7efceaa4662a0a475cab2e84e57.5cG7YqQZGnQZxR35'),
        ]

        created = 0
        key_idx = 0

        for f in sorted(os.listdir(painting_dir)):
            if not os.path.isfile(os.path.join(painting_dir, f)):
                continue
            m = pattern.match(f)
            if not m:
                continue
            source_dir = f.rsplit('.', 1)[0]
            if source_dir in existing:
                continue

            ext = m.group(4).lower()
            title = m.group(1)
            creator = m.group(2)
            year = m.group(3)

            # Generate context
            key = api_keys[key_idx % len(api_keys)]
            key_idx += 1
            context_text = ''
            try:
                url = 'https://open.bigmodel.cn/api/paas/v4/chat/completions'
                headers = {'Authorization': f'Bearer {key}', 'Content-Type': 'application/json'}
                prompt = f'请用约200字介绍画作《{title}》的创作时代背景。创作者是{creator}，创作于{year}年。只需描述时代背景和历史环境，不要评价画作本身的技法、构图或美学价值。'
                r = requests.post(url, headers=headers, json={
                    'model': 'glm-4-flash',
                    'messages': [{'role': 'user', 'content': prompt}],
                    'max_tokens': 500,
                    'temperature': 0.3
                }, timeout=30)
                if r.status_code == 200:
                    context_text = r.json()['choices'][0]['message']['content'].strip()
            except Exception:
                pass

            # Copy image
            dest_name = f'{source_dir}.{ext}'
            shutil.copy2(os.path.join(painting_dir, f), os.path.join(upload_dir, dest_name))

            art = Art(
                title=title, creator_name=creator, year=year,
                context=context_text, source_dir=source_dir, is_active=True,
            )
            art.image.name = f'art/paintings/{dest_name}'
            art.save()
            created += 1

        if created:
            messages.success(request, f'成功导入 {created} 幅画作')
        else:
            messages.info(request, '没有新画作需要导入')
        return redirect('admin:blog_art_changelist')
