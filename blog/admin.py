from django import forms
from django.contrib import admin
from django.contrib.auth import get_user_model
from django.urls import reverse
from django.utils.html import format_html
from django.utils.translation import gettext_lazy as _

# Register your models here.
from .models import (Album, Article, BackgroundImage, Category, DefaultCover,
                        Links, MapMarker, PetState, Photo, SideBar, Song, Tag, BlogSettings)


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


class ArticlelAdmin(admin.ModelAdmin):
    list_per_page = 20
    search_fields = ('body', 'title')
    form = ArticleForm
    list_display = (
        'id',
        'title',
        'author',
        'link_to_category',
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

    def link_to_category(self, obj):
        info = (obj.category._meta.app_label, obj.category._meta.model_name)
        link = reverse('admin:%s_%s_change' % info, args=(obj.category.id,))
        return format_html(u'<a href="%s">%s</a>' % (link, obj.category.name))

    link_to_category.short_description = _('category')

    def get_form(self, request, obj=None, **kwargs):
        form = super(ArticlelAdmin, self).get_form(request, obj, **kwargs)
        form.base_fields['author'].queryset = get_user_model(
        ).objects.filter(is_superuser=True)
        return form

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


class TagAdmin(admin.ModelAdmin):
    exclude = ('slug', 'last_mod_time', 'creation_time')


class CategoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'parent_category', 'index', 'is_private')
    list_filter = ('is_private',)
    exclude = ('slug', 'last_mod_time', 'creation_time')


class LinksAdmin(admin.ModelAdmin):
    list_display = ('name', 'sequence', 'is_enable', 'image_preview')
    fields = ('name', 'link', 'image', 'sequence', 'show_type', 'is_enable')
    exclude = ('last_mod_time', 'creation_time')

    def image_preview(self, obj):
        if obj.image:
            return format_html('<img src="{}" style="max-height:40px; border-radius:4px;">', obj.image.url)
        return '-'
    image_preview.short_description = '图片'


class SideBarAdmin(admin.ModelAdmin):
    list_display = ('name', 'content', 'is_enable', 'sequence')
    exclude = ('last_mod_time', 'creation_time')


class AlbumAdmin(admin.ModelAdmin):
    list_display = ('name', 'permission_type', 'photo_count', 'creation_time')
    list_filter = ('permission_type',)
    search_fields = ('name', 'description')
    prepopulated_fields = {'slug': ('name',)}
    exclude = ('creation_time', 'last_modify_time')

    def photo_count(self, obj):
        return obj.photos.count()
    photo_count.short_description = _('photos')


class PhotoAdmin(admin.ModelAdmin):
    list_display = ('id', 'album', 'caption', 'order', 'uploaded_by', 'creation_time')
    list_filter = ('album',)
    search_fields = ('caption', 'album__name')
    exclude = ('creation_time', 'last_modify_time')
    raw_id_fields = ('album', 'uploaded_by')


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


class BlogSettingsAdmin(admin.ModelAdmin):
    """单例配置Admin - 直接跳转到编辑页面"""

    fieldsets = (
        ('站点信息', {
            'fields': ('site_name', 'site_description', 'about_signature')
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

    def has_add_permission(self, request):
        """如果已经存在配置，则禁止添加"""
        return not BlogSettings.objects.exists()

    def has_delete_permission(self, request, obj=None):
        """禁止删除配置"""
        return False

    def changelist_view(self, request, extra_context=None):
        """列表页直接跳转到编辑页面"""
        from django.http import HttpResponseRedirect
        obj = BlogSettings.objects.first()
        if obj:
            return HttpResponseRedirect(
                reverse('admin:blog_blogsettings_change', args=[obj.pk])
            )
        # 如果不存在配置，跳转到添加页面
        return HttpResponseRedirect(
            reverse('admin:blog_blogsettings_add')
        )

    def save_model(self, request, obj, form, change):
        """保存设置时清除缓存"""
        super().save_model(request, obj, form, change)
        # 确保缓存被清除
        from djangoblog.utils import cache
        cache.clear()
        self.message_user(request, '设置已保存，缓存已清除')


# [PHASE4] 背景图片 Admin
class BackgroundImageAdmin(admin.ModelAdmin):
    list_display = ('id', 'image_thumbnail', 'mode', 'order', 'is_active')
    list_editable = ('order', 'is_active')
    list_filter = ('mode', 'is_active')

    def image_thumbnail(self, obj):
        if obj.image:
            return format_html('<img src="{}" style="max-height:60px; border-radius: 4px;">', obj.image.url)
        return '-'
    image_thumbnail.short_description = '预览'


# [PHASE4] 默认封面 Admin
class DefaultCoverAdmin(admin.ModelAdmin):
    list_display = ('id', 'image_thumbnail', 'order', 'is_active')
    list_editable = ('order', 'is_active')

    def image_thumbnail(self, obj):
        if obj.image:
            return format_html('<img src="{}" style="max-height:60px; border-radius: 4px;">', obj.image.url)
        return '-'
    image_thumbnail.short_description = '预览'


# [PHASE4] 地图标记 Admin
class MapMarkerAdmin(admin.ModelAdmin):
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
