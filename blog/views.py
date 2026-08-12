import json
import logging
import os
import uuid

from django.conf import settings
from django.contrib.auth.mixins import LoginRequiredMixin, UserPassesTestMixin
from django.core.exceptions import PermissionDenied
from django.db.models import Count, Sum
from django.core.paginator import Paginator
from django.http import FileResponse, HttpResponse, HttpResponseForbidden, JsonResponse
from django.shortcuts import get_object_or_404
from django.urls import reverse
from django.shortcuts import render
from django.templatetags.static import static
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from django.views.decorators.csrf import csrf_exempt
from django.views.generic.detail import DetailView
from django.views.generic.edit import CreateView
from django.views.generic.base import TemplateView
from django.views.generic.list import ListView
from haystack.views import SearchView

from blog.forms import GuestbookForm, PhotoUploadForm
from blog.models import Album, AlbumPermissionType, Anime, Art, Article, Category, GuestbookMessage, LinkShowType, Links, Movie, Person, Photo, SideBar, Song, Tag
from datetime import date
from comments.forms import CommentForm
from djangoblog.plugin_manage import hooks
from djangoblog.plugin_manage.hook_constants import ARTICLE_CONTENT_HOOK_NAME
from djangoblog.utils import cache, get_blog_setting, get_sha256
from djangoblog.mixins import (
    SlugCachedMixin,
    ArticleListMixin,
    OptimizedArticleQueryMixin,
    CachedListViewMixin,
    PageNumberMixin
)

logger = logging.getLogger(__name__)


def _get_blog_owner(request):
    """获取当前请求对应的博客所有者"""
    return getattr(request, 'blog_owner', None) or request.user


def _is_main_domain(request):
    """是否主域名（非子域名博客）"""
    host = request.get_host().split(':')[0]
    parts = host.split('.')
    return len(parts) < 3 or parts[0] in ('www', '')


# [TRACK_C] 首页 + 关于页视图
class IndexDisplayView(ListView):
    """二次元展示型首页 — CSS Grid 布局，毛玻璃卡片"""
    template_name = 'blog/index_display.html'
    context_object_name = 'article_list'
    paginate_by = 8

    def get_queryset(self):
        owner = _get_blog_owner(self.request)
        return Article.objects.filter(type='a', status='p', author=owner)\
            .select_related('author', 'category')\
            .prefetch_related('tags')\
            .order_by('-pub_time')

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        owner = _get_blog_owner(self.request)
        is_main = _is_main_domain(self.request)
        blog_setting = get_blog_setting(owner)
        context['seo_title'] = f"{blog_setting.site_name} | {blog_setting.site_description}"
        context['seo_description'] = blog_setting.site_seo_description
        context['seo_keywords'] = blog_setting.site_keywords
        context['index_links'] = Links.objects.filter(
            is_enable=True, show_type__in=[LinkShowType.I, LinkShowType.A]
        ).order_by('sequence') if is_main else Links.objects.none()
        context['all_categories'] = Category.objects.filter(author=owner)
        context['all_tags'] = Tag.objects.filter(author=owner)
        context['articles_count'] = Article.objects.filter(
            type='a', status='p', author=owner
        ).count()
        context['recommended_articles'] = Article.objects.filter(
            type='a', status='p', author=owner
        ).select_related('author', 'category').order_by('-pub_time')[:3]
        context['recent_articles'] = Article.objects.filter(
            type='a', status='p', author=owner
        ).order_by('-pub_time')[:5]
        from blog.models import MapMarker
        markers = MapMarker.objects.filter(is_active=True).order_by('order') if is_main else MapMarker.objects.none()
        context['map_markers'] = json.dumps(
            [{'name': m.name, 'lat': m.lat, 'lng': m.lng,
              'note': m.note, 'type': m.marker_type} for m in markers],
            ensure_ascii=False
        )
        context['map_marker_count'] = len(markers)
        context['blog_settings'] = blog_setting
        context['is_main_domain'] = is_main
        context['blog_owner'] = owner
        from django.templatetags.static import static
        context['about_avatar_url'] = (
            blog_setting.about_avatar.url
            if blog_setting.about_avatar else static('blog/img/avatar.png')
        )
        context['extra_sidebars'] = SideBar.objects.filter(
            is_enable=True, user=owner
        ).order_by('sequence')
        from blog.models import MusicBackground
        music_bgs = list(MusicBackground.objects.filter(
            is_active=True
        ).order_by('order').values_list('image', flat=True))
        context['music_backgrounds'] = json.dumps(
            [url for url in music_bgs if url], ensure_ascii=False
        )
        return context


class AboutView(ListView):
    """关于页面 — 个人介绍"""
    template_name = 'blog/about.html'

    def get_queryset(self):
        return Links.objects.none()

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        owner = _get_blog_owner(self.request)
        blog_setting = get_blog_setting(owner)
        context['seo_title'] = f"关于 | {blog_setting.site_name}"
        context['seo_description'] = blog_setting.site_seo_description
        context['seo_keywords'] = blog_setting.site_keywords
        context['blog_settings'] = blog_setting

        context['social_links'] = blog_setting.social_links.filter(
            is_enable=True).order_by('order')
        context['tech_stacks'] = blog_setting.tech_stacks.filter(
            is_enable=True).order_by('order')

        from blog.models import Article, Category, Tag
        from comments.models import Comment
        context['article_count'] = Article.objects.filter(
            type='a', status='p', author=owner).count()
        context['category_count'] = Category.objects.filter(author=owner).count()
        context['tag_count'] = Tag.objects.filter(author=owner).count()
        context['comment_count'] = Comment.objects.filter(
            is_enable=True, author=owner).count()
        context['total_views'] = Article.objects.filter(
            type='a', status='p', author=owner).aggregate(
            total=Sum('views'))['total'] or 0

        start_date = blog_setting.site_start_date
        if not start_date:
            first_article = Article.objects.filter(
                type='a', status='p', author=owner).order_by('pub_time').first()
            if first_article:
                start_date = first_article.pub_time.date()
        if start_date:
            context['running_days'] = (date.today() - start_date).days
        else:
            context['running_days'] = None

        context['guestbook_messages'] = GuestbookMessage.objects.filter(
            is_enable=True).select_related('author')[:50]
        context['guestbook_form'] = GuestbookForm()

        return context
# [TRACK_C_END]


@csrf_exempt
def guestbook_post(request):
    """关于页留言提交 — 需登录"""
    if not request.user.is_authenticated:
        return JsonResponse({'ok': False, 'error': '请先登录'}, status=401)
    if request.method != 'POST':
        return JsonResponse({'ok': False, 'error': 'Method not allowed'}, status=405)
    form = GuestbookForm(request.POST)
    if form.is_valid():
        msg = form.save(commit=False)
        msg.author = request.user
        msg.save()
        return JsonResponse({
            'ok': True,
            'author': request.user.username,
            'body': msg.body,
            'time': msg.creation_time.strftime('%Y-%m-%d %H:%M'),
        })
    return JsonResponse({'ok': False, 'error': str(form.errors)})


class AnimeListView(ListView):
    model = Anime
    template_name = 'blog/anime_list.html'
    context_object_name = 'anime_list'

    def get_queryset(self):
        return Anime.objects.filter(is_active=True).order_by('-created_at')

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        blog_setting = get_blog_setting()
        context['seo_title'] = f'动画收藏 | {blog_setting.site_name}'
        return context


class AnimeDetailView(DetailView):
    model = Anime
    template_name = 'blog/anime_detail.html'
    context_object_name = 'anime'

    def get_queryset(self):
        return Anime.objects.filter(is_active=True).prefetch_related('characters')

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        blog_setting = get_blog_setting()
        context['seo_title'] = f'{self.object.name} | 动画 | {blog_setting.site_name}'
        return context


class MovieListView(ListView):
    model = Movie
    template_name = 'blog/movie_list.html'
    context_object_name = 'movie_list'

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        blog_setting = get_blog_setting()
        context['seo_title'] = f'电影收藏 | {blog_setting.site_name}'
        return context


class MovieDetailView(DetailView):
    model = Movie
    template_name = 'blog/movie_detail.html'
    context_object_name = 'movie'

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        blog_setting = get_blog_setting()
        context['seo_title'] = f'{self.object.title} | 电影 | {blog_setting.site_name}'
        return context


# [2.0 Batch 4] 人物收藏
class PersonListView(ListView):
    model = Person
    template_name = 'blog/person_list.html'
    context_object_name = 'person_list'
    paginate_by = 12

    def get_queryset(self):
        return Person.objects.filter(is_active=True).order_by('-created_at')

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        blog_setting = get_blog_setting()
        context['seo_title'] = f'人物收藏 | {blog_setting.site_name}'
        return context


class PersonDetailView(DetailView):
    model = Person
    template_name = 'blog/person_detail.html'
    context_object_name = 'person'

    def get_queryset(self):
        return Person.objects.filter(is_active=True)

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        blog_setting = get_blog_setting()
        context['seo_title'] = f'{self.object.name} | 人物 | {blog_setting.site_name}'
        return context


# [2.0 Batch 4] 艺术画收藏
class ArtListView(ListView):
    model = Art
    template_name = 'blog/art_list.html'
    context_object_name = 'art_list'

    def get_queryset(self):
        return Art.objects.filter(is_active=True).order_by('?')

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        blog_setting = get_blog_setting()
        context['seo_title'] = f'艺术画收藏 | {blog_setting.site_name}'
        import json as _json
        art_list = context['art_list']
        art_data = [
            {
                'id': art.pk,
                'title': art.title,
                'image_url': art.image.url if art.image else '',
            }
            for art in art_list
        ]
        context['art_data_json'] = _json.dumps(art_data, ensure_ascii=False)
        return context


class ArtDetailView(DetailView):
    model = Art
    template_name = 'blog/art_detail.html'
    context_object_name = 'art'

    def get_queryset(self):
        return Art.objects.filter(is_active=True)

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        blog_setting = get_blog_setting()
        context['seo_title'] = f'{self.object.title} | 艺术画 | {blog_setting.site_name}'
        return context


class SteamGameListView(TemplateView):
    """Steam 游戏收藏 — 从 Steam API 获取游戏库"""
    template_name = 'blog/game_list.html'

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        blog_setting = get_blog_setting()
        context['seo_title'] = f'游戏收藏 | {blog_setting.site_name}'
        context['games'] = self._fetch_steam_games()
        context['steam_id'] = settings.STEAM_ID
        return context

    def _fetch_steam_games(self):
        import requests as req
        api_key = settings.STEAM_API_KEY
        steam_id = settings.STEAM_ID
        if not api_key or not steam_id:
            return []

        cache_key = f'steam_games_{steam_id}'
        games = cache.get(cache_key)
        if games is not None:
            return games

        try:
            resp = req.get(
                'http://api.steampowered.com/IPlayerService/GetOwnedGames/v1/',
                params={
                    'key': api_key,
                    'steamid': steam_id,
                    'include_appinfo': True,
                    'include_played_free_games': True,
                },
                timeout=10,
            )
            resp.raise_for_status()
            data = resp.json()
            raw_games = data.get('response', {}).get('games', [])
        except Exception:
            logger.exception('Failed to fetch Steam games')
            return []

        games = []
        for g in raw_games:
            appid = g.get('appid')
            playtime = g.get('playtime_forever', 0)
            hours = playtime // 60
            mins = playtime % 60
            games.append({
                'appid': appid,
                'name': g.get('name', f'Game {appid}'),
                'playtime_hours': hours,
                'playtime_mins': mins,
                'playtime_forever': playtime,
                'cover_url': f'https://steamcdn-a.akamaihd.net/steam/apps/{appid}/library_600x900.jpg',
                'store_url': f'https://store.steampowered.com/app/{appid}/',
            })

        games.sort(key=lambda g: g['playtime_forever'], reverse=True)
        cache.set(cache_key, games, 3600)
        return games


class NovelPlaceholderView(TemplateView):
    template_name = 'blog/novel_list.html'


class ArticleListView(CachedListViewMixin, PageNumberMixin, ListView):
    """
    文章列表视图基类（重构版）

    使用 Mixin 简化代码，消除重复逻辑
    子类只需实现 get_queryset_data() 和 get_queryset_cache_key() 方法
    """
    # template_name属性用于指定使用哪个模板进行渲染
    template_name = 'blog/article_index.html'

    # context_object_name属性用于给上下文变量取名（在模板中使用该名字）
    context_object_name = 'article_list'

    # 页面类型，分类目录或标签列表等
    page_type = ''
    paginate_by = settings.PAGINATE_BY
    page_kwarg = 'page'
    link_type = LinkShowType.L

    def get_view_cache_key(self):
        return self.request.get['pages']

    def get_context_data(self, **kwargs):
        kwargs['linktype'] = self.link_type
        return super(ArticleListView, self).get_context_data(**kwargs)


class IndexView(OptimizedArticleQueryMixin, ArticleListView):
    """
    首页视图（重构版）

    继承 OptimizedArticleQueryMixin 获得优化的查询方法
    """
    # 友情链接类型
    link_type = LinkShowType.I

    def get_queryset_data(self):
        owner = _get_blog_owner(self.request)
        return self.get_optimized_article_queryset().filter(
            type='a', status='p', author=owner
        )

    def get_queryset_cache_key(self):
        owner = _get_blog_owner(self.request)
        return f'index_{owner.id}_{self.page_number}'

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        owner = _get_blog_owner(self.request)
        blog_setting = get_blog_setting(owner)
        # 提供基础SEO数据
        context['seo_title'] = f"{blog_setting.site_name} | {blog_setting.site_description}"
        context['seo_description'] = blog_setting.site_seo_description
        context['seo_keywords'] = blog_setting.site_keywords
        return context


class ArticleDetailView(DetailView):
    '''
    文章详情页面
    '''
    template_name = 'blog/article_detail.html'
    model = Article
    pk_url_kwarg = 'article_id'
    context_object_name = "article"

    def get_context_data(self, **kwargs):
        comment_form = CommentForm()

        # 优化：直接查询父评论，减少数据库查询
        from comments.models import Comment
        parent_comments = Comment.objects.filter(
            article=self.object,
            parent_comment=None,
            is_enable=True
        ).select_related('author').prefetch_related(
            'comment_set__author'  # 预加载子评论及其作者
        ).order_by('-id')

        # 获取所有评论用于总数显示
        article_comments = self.object.comment_list()

        owner = _get_blog_owner(self.request)
        blog_setting = get_blog_setting(owner)
        paginator = Paginator(parent_comments, blog_setting.article_comment_count)
        page = self.request.GET.get('comment_page', '1')
        if not page.isnumeric():
            page = 1
        else:
            page = int(page)
            if page < 1:
                page = 1
            if page > paginator.num_pages:
                page = paginator.num_pages

        p_comments = paginator.page(page)
        next_page = p_comments.next_page_number() if p_comments.has_next() else None
        prev_page = p_comments.previous_page_number() if p_comments.has_previous() else None

        if next_page:
            kwargs[
                'comment_next_page_url'] = self.object.get_absolute_url() + f'?comment_page={next_page}#commentlist-container'
        if prev_page:
            kwargs[
                'comment_prev_page_url'] = self.object.get_absolute_url() + f'?comment_page={prev_page}#commentlist-container'
        kwargs['form'] = comment_form
        kwargs['article_comments'] = article_comments
        kwargs['p_comments'] = p_comments
        kwargs['comment_count'] = len(
            article_comments) if article_comments else 0

        kwargs['next_article'] = self.object.next_article
        kwargs['prev_article'] = self.object.prev_article

        context = super(ArticleDetailView, self).get_context_data(**kwargs)
        article = self.object
        
        # 添加基础SEO数据
        from django.utils.html import strip_tags
        from django.utils.text import Truncator
        from djangoblog.utils import CommonMarkdown
        
        # 处理description：markdown -> HTML -> 纯文本，彻底去除格式
        html_content = CommonMarkdown.get_markdown(article.body)
        description = strip_tags(html_content)
        description = ' '.join(description.split())  # 规范化空白字符
        description = Truncator(description).chars(150, truncate='...')
        
        # 处理keywords：去除空格，用逗号分隔
        tags = [tag.name.strip() for tag in article.tags.all()]
        keywords = ", ".join(tags) if tags else blog_setting.site_keywords
        
        context['seo_title'] = f"{article.title} | {blog_setting.site_name}"
        context['seo_description'] = description
        context['seo_keywords'] = keywords
        
        # 触发文章详情加载钩子，让插件可以添加额外的上下文数据
        from djangoblog.plugin_manage.hook_constants import ARTICLE_DETAIL_LOAD
        hooks.run_action(ARTICLE_DETAIL_LOAD, article=article, context=context, request=self.request)
        
        # Action Hook, 通知插件"文章详情已获取"
        hooks.run_action('after_article_body_get', article=article, request=self.request)
        return context


class CategoryDetailView(SlugCachedMixin, OptimizedArticleQueryMixin, ArticleListView):
    """
    分类目录列表（重构版）

    使用 SlugCachedMixin 避免重复查询 Category
    使用 OptimizedArticleQueryMixin 优化文章查询
    """
    page_type = "分类目录归档"
    slug_url_kwarg = 'category_name'
    slug_model = Category

    def get(self, request, *args, **kwargs):
        cat = self.get_slug_object()
        if cat.is_private and not request.user.is_staff:
            from django.http import Http404
            raise Http404
        return super().get(request, *args, **kwargs)

    def get_queryset_data(self):
        owner = _get_blog_owner(self.request)
        category = self.get_slug_object()
        categorynames = [c.name for c in category.get_sub_categorys()]
        return self.get_optimized_article_queryset().filter(
            category__name__in=categorynames, status='p', author=owner
        )

    def get_queryset_cache_key(self):
        owner = _get_blog_owner(self.request)
        category = self.get_slug_object()
        return f'category_list_{owner.id}_{category.name}_{self.page_number}'

    def get_context_data(self, **kwargs):
        owner = _get_blog_owner(self.request)
        category = self.get_slug_object()
        categoryname = category.name

        try:
            categoryname = categoryname.split('/')[-1]
        except BaseException:
            pass

        kwargs['page_type'] = CategoryDetailView.page_type
        kwargs['tag_name'] = categoryname

        blog_setting = get_blog_setting(owner)
        article_count = self.get_queryset().count()
        kwargs['seo_title'] = f"{categoryname} | {blog_setting.site_name}"
        kwargs['seo_description'] = f"浏览 {categoryname} 分类下的所有文章，共 {article_count} 篇文章。"
        kwargs['seo_keywords'] = f"{categoryname}, {blog_setting.site_keywords}"

        return super(CategoryDetailView, self).get_context_data(**kwargs)


class AuthorDetailView(OptimizedArticleQueryMixin, ArticleListView):
    """
    作者详情页（重构版）

    使用 OptimizedArticleQueryMixin 优化文章查询
    """
    page_type = '作者文章归档'

    def get_queryset_cache_key(self):
        from uuslug import slugify
        author_name = slugify(self.kwargs['author_name'])
        return f'author_{author_name}_{self.page_number}'

    def get_queryset_data(self):
        author_name = self.kwargs['author_name']
        return self.get_optimized_article_queryset().filter(
            author__username=author_name, type='a', status='p'
        )

    def get_context_data(self, **kwargs):
        owner = _get_blog_owner(self.request)
        author_name = self.kwargs['author_name']
        kwargs['page_type'] = AuthorDetailView.page_type
        kwargs['tag_name'] = author_name

        blog_setting = get_blog_setting(owner)
        article_count = self.get_queryset().count()
        kwargs['seo_title'] = f"{author_name} 的文章 | {blog_setting.site_name}"
        kwargs['seo_description'] = f"浏览 {author_name} 发表的所有文章，共 {article_count} 篇。"
        kwargs['seo_keywords'] = f"{author_name}, {blog_setting.site_keywords}"

        return super(AuthorDetailView, self).get_context_data(**kwargs)


class TagDetailView(SlugCachedMixin, OptimizedArticleQueryMixin, ArticleListView):
    """
    标签列表页面（重构版）

    使用 SlugCachedMixin 避免重复查询 Tag
    使用 OptimizedArticleQueryMixin 优化文章查询
    """
    page_type = '分类标签归档'
    slug_url_kwarg = 'tag_name'
    slug_model = Tag

    def get_queryset_data(self):
        owner = _get_blog_owner(self.request)
        tag = self.get_slug_object()
        return self.get_optimized_article_queryset().filter(
            tags__name=tag.name, type='a', status='p', author=owner
        )

    def get_queryset_cache_key(self):
        owner = _get_blog_owner(self.request)
        tag = self.get_slug_object()
        return f'tag_{owner.id}_{tag.name}_{self.page_number}'

    def get_context_data(self, **kwargs):
        owner = _get_blog_owner(self.request)
        tag = self.get_slug_object()
        kwargs['page_type'] = TagDetailView.page_type
        kwargs['tag_name'] = tag.name

        blog_setting = get_blog_setting(owner)
        article_count = self.get_queryset().count()
        kwargs['seo_title'] = f"{tag.name} | {blog_setting.site_name}"
        kwargs['seo_description'] = f"浏览所有关于 {tag.name} 的文章，共 {article_count} 篇内容。"
        kwargs['seo_keywords'] = f"{tag.name}, {blog_setting.site_keywords}"

        return super(TagDetailView, self).get_context_data(**kwargs)


class ArchivesView(OptimizedArticleQueryMixin, ArticleListView):
    """
    文章归档页面（重构版）

    使用 OptimizedArticleQueryMixin 优化文章查询
    """
    page_type = '文章归档'
    paginate_by = None
    page_kwarg = None
    template_name = 'blog/article_archives.html'

    def get_queryset_data(self):
        owner = _get_blog_owner(self.request)
        return self.get_optimized_article_queryset().filter(type='a', status='p', author=owner)

    def get_queryset_cache_key(self):
        owner = _get_blog_owner(self.request)
        return f'archives_{owner.id}'


class LinkListView(ListView):
    model = Links
    template_name = 'blog/links_list.html'

    def get_queryset(self):
        if not _is_main_domain(self.request):
            return Links.objects.none()
        return Links.objects.filter(is_enable=True)



# [PHASE6] 草稿列表 — 仅站长可见
class DraftListView(UserPassesTestMixin, ListView):
    template_name = 'blog/draft_list.html'
    context_object_name = 'drafts'
    paginate_by = 20

    def test_func(self):
        return self.request.user.is_staff

    def get_queryset(self):
        owner = _get_blog_owner(self.request)
        return Article.objects.filter(type='a', status='d', author=owner)\
            .select_related('author', 'category')\
            .order_by('-pub_time')

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        owner = _get_blog_owner(self.request)
        blog_setting = get_blog_setting(owner)
        context['seo_title'] = f"草稿 | {blog_setting.site_name}"
        context['draft_count'] = Article.objects.filter(type='a', status='d', author=owner).count()
        return context
# [PHASE6_END]


class EsSearchView(SearchView):
    def build_form(self, form_kwargs=None):
        if form_kwargs is None:
            form_kwargs = {}

        from haystack.query import SearchQuerySet
        owner = _get_blog_owner(self.request)
        if self.searchqueryset is None:
            sqs = SearchQuerySet().highlight().filter(author_id=owner.id)
        else:
            sqs = self.searchqueryset.highlight().filter(author_id=owner.id)

        form_kwargs['searchqueryset'] = sqs
        return super().build_form(form_kwargs=form_kwargs)

    def get_context(self):
        paginator, page = self.build_page()
        context = {
            "query": self.query,
            "form": self.form,
            "page": page,
            "paginator": paginator,
            "suggestion": None,
        }
        if hasattr(self.results, "query") and self.results.query.backend.include_spelling:
            context["suggestion"] = self.results.query.get_spelling_suggestion()
        context.update(self.extra_context())

        return context


@csrf_exempt
def fileupload(request):
    """
    该方法需自己写调用端来上传图片，该方法仅提供图床功能
    :param request:
    :return:
    """
    if request.method == 'POST':
        sign = request.GET.get('sign', None)
        if not sign:
            return HttpResponseForbidden()
        if not sign == get_sha256(get_sha256(settings.SECRET_KEY)):
            return HttpResponseForbidden()
        response = []
        for filename in request.FILES:
            timestr = timezone.now().strftime('%Y/%m/%d')
            imgextensions = ['jpg', 'png', 'jpeg', 'bmp']
            fname = u''.join(str(filename))
            isimage = len([i for i in imgextensions if fname.find(i) >= 0]) > 0
            base_dir = os.path.join(settings.STATICFILES, "files" if not isimage else "image", timestr)
            if not os.path.exists(base_dir):
                os.makedirs(base_dir)
            savepath = os.path.normpath(os.path.join(base_dir, f"{uuid.uuid4().hex}{os.path.splitext(filename)[-1]}"))
            if not savepath.startswith(base_dir):
                return HttpResponse("only for post")
            with open(savepath, 'wb+') as wfile:
                for chunk in request.FILES[filename].chunks():
                    wfile.write(chunk)
            if isimage:
                from PIL import Image
                image = Image.open(savepath)
                image.save(savepath, quality=20, optimize=True)
            url = static(savepath)
            response.append(url)
        return HttpResponse(response)

    else:
        return HttpResponse("only for post")


# ===== 错误处理视图 =====
# 注意：这些函数保留是为了向后兼容
# 实际实现已经移动到 djangoblog.error_views
# 可以在 urls.py 中直接引用新的实现

from djangoblog.error_views import (
    page_not_found_view,
    server_error_view,
    permission_denied_view
)


def clean_cache_view(request):
    cache.clear()
    return HttpResponse('ok')


# [PHASE2] 相册系统视图
class GalleryListView(ListView):
    """相册列表页"""
    template_name = 'blog/gallery_list.html'
    context_object_name = 'albums'

    def get_queryset(self):
        owner = _get_blog_owner(self.request)
        qs = Album.objects.filter(owner=owner).annotate(photo_count=Count('photos'))\
            .prefetch_related('photos')
        user = self.request.user
        if not user.is_staff:
            if user.is_authenticated:
                qs = qs.filter(permission_type__in=['public', 'login_required'])
            else:
                qs = qs.filter(permission_type='public')
        return qs.order_by('-creation_time')

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        owner = _get_blog_owner(self.request)
        blog_setting = get_blog_setting(owner)
        context['seo_title'] = f"相册 | {blog_setting.site_name}"
        context['seo_description'] = blog_setting.site_seo_description
        context['seo_keywords'] = blog_setting.site_keywords

        # 为每个相册准备预览照片列表（最多5张，用于拍立得堆叠效果）
        # 封面也算一张照片
        PRESET_TRANSFORMS = [
            {'rotate': 0, 'x': 0, 'y': 0},
            {'rotate': -4, 'x': -8, 'y': -4},
            {'rotate': 3, 'x': 6, 'y': -2},
            {'rotate': -2, 'x': -5, 'y': 5},
            {'rotate': 5, 'x': 8, 'y': -6},
        ]
        for album in context['albums']:
            preview = []
            # 从 Photo 中取最多 5 张
            for photo in album.photos.all()[:5]:
                preview.append({'url': photo.image.url})
            # 如果封面不在 photos 中，插入到最前面（作为顶层）
            if album.cover:
                cover_url = album.cover.url
                existing_urls = [p['url'] for p in preview]
                if cover_url not in existing_urls:
                    preview.insert(0, {'url': cover_url})
                else:
                    # 封面已存在于 photos 中，移到最前面
                    preview = [p for p in preview if p['url'] != cover_url]
                    preview.insert(0, {'url': cover_url})
            # 绑定旋转参数
            for i, p in enumerate(preview[:5]):
                t = PRESET_TRANSFORMS[i] if i < len(PRESET_TRANSFORMS) else {'rotate': 0, 'x': 0, 'y': 0}
                p['rotate'] = t['rotate']
                p['x'] = t['x']
                p['y'] = t['y']
            album.preview_photos = preview[:5]
            # 正确的照片数 = photos数量 + (封面是否独立)
            has_distinct_cover = bool(album.cover) and album.cover.url not in [
                p.image.url for p in album.photos.all()
            ]
            album.display_count = album.photo_count + (1 if has_distinct_cover else 0)
        return context


class AlbumDetailView(DetailView):
    """相册详情页 — 权限检查: private仅staff可见, login_required需登录"""
    template_name = 'blog/album_detail.html'
    model = Album
    slug_url_kwarg = 'album_slug'
    context_object_name = 'album'

    def get_object(self, queryset=None):
        obj = super().get_object(queryset)
        if obj.permission_type == AlbumPermissionType.PRIVATE and not self.request.user.is_staff:
            raise PermissionDenied
        if obj.permission_type == AlbumPermissionType.LOGIN_REQUIRED and not self.request.user.is_authenticated:
            raise PermissionDenied
        return obj

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        owner = _get_blog_owner(self.request)
        blog_setting = get_blog_setting(owner)
        context['photos'] = self.object.photos.all().order_by('order', '-creation_time')
        context['seo_title'] = f"{self.object.name} | {blog_setting.site_name}"
        context['seo_description'] = self.object.description or blog_setting.site_seo_description
        context['seo_keywords'] = blog_setting.site_keywords
        return context


class PhotoUploadView(LoginRequiredMixin, UserPassesTestMixin, CreateView):
    """照片上传 — 仅限站长"""
    template_name = 'blog/photo_upload.html'
    form_class = PhotoUploadForm

    def test_func(self):
        return self.request.user.is_staff

    def get_form_kwargs(self):
        kwargs = super().get_form_kwargs()
        kwargs['album'] = get_object_or_404(Album, slug=self.kwargs['album_slug'])
        kwargs['user'] = self.request.user
        return kwargs

    def get_success_url(self):
        return reverse('blog:album_detail', kwargs={'album_slug': self.kwargs['album_slug']})

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        context['album'] = get_object_or_404(Album, slug=self.kwargs['album_slug'])
        owner = _get_blog_owner(self.request)
        blog_setting = get_blog_setting(owner)
        context['seo_title'] = f"上传照片 | {blog_setting.site_name}"
        return context
# [PHASE2_END]

# [PHASE3] 音乐模块 API 视图
from django.contrib.admin.views.decorators import staff_member_required
from django.utils.decorators import method_decorator
from django.views import View
from blog.music_service import search_songs, get_song_detail, get_lyric, search_and_get_lyric


class PlaylistView(View):
    """GET /api/music/playlist/ — 返回所有激活歌曲列表"""

    def get(self, request):
        songs = Song.objects.filter(is_active=True).order_by('order', 'id')
        data = {
            "songs": [
                {
                    "id": s.pk,
                    "name": s.name,
                    "artist": s.artist,
                    "album": s.album,
                    "cover_url": s.cover_url,
                    "duration": s.duration,
                }
                for s in songs
            ]
        }
        return JsonResponse(data)


class LyricView(View):
    """GET /api/music/lyric/<song_id>/ — 返回 LRC 歌词, DB 无缓存时自动从 NCM 抓取"""

    def get(self, request, song_id):
        song = get_object_or_404(Song, pk=song_id, is_active=True)
        lrc = song.lrc_lyric
        tlyric = song.tlyric

        # 数据库无缓存歌词 → 根据歌名+歌手去 NCM 搜索
        if not lrc and not tlyric and song.name:
            result = search_and_get_lyric(song.name, song.artist)
            if result["lrc"] or result["tlyric"]:
                lrc = result["lrc"]
                tlyric = result["tlyric"]
                # 缓存到数据库，下次直接命中
                song.lrc_lyric = lrc
                song.tlyric = tlyric
                song.save(update_fields=['lrc_lyric', 'tlyric'])

        return JsonResponse({"lrc": lrc, "tlyric": tlyric})


@method_decorator(staff_member_required, name='dispatch')
class MusicSearchView(View):
    """GET /api/music/search/?q= — Admin NCM 搜索"""

    def get(self, request):
        keyword = request.GET.get('q', '')
        results = search_songs(keyword, limit=10) if keyword else []
        return JsonResponse({"songs": results})


@method_decorator(staff_member_required, name='dispatch')
class NcmFetchView(View):
    """POST /api/music/ncm-fetch/ — 根据 ncm_id 拉取详情+歌词"""

    def post(self, request):
        import json
        try:
            body = json.loads(request.body)
        except json.JSONDecodeError:
            return JsonResponse({"error": "Invalid JSON"}, status=400)

        ncm_id = body.get('ncm_id')
        if not ncm_id:
            return JsonResponse({"error": "ncm_id required"}, status=400)

        detail = get_song_detail(ncm_id)
        lyric = get_lyric(ncm_id)
        if not detail:
            return JsonResponse({"error": "Failed to fetch from NCM"}, status=502)

        return JsonResponse({
            "name": detail["name"],
            "artist": detail["artist"],
            "album": detail["album"],
            "cover_url": detail["cover"],
            "duration": detail["duration"],
            "ncm_id": detail["ncm_id"],
            "lrc_lyric": lyric.get("lrc", ""),
            "tlyric": lyric.get("tlyric", ""),
        })


class MusicStreamView(View):
    """GET /api/music/stream/<song_id>/ — 直接返回本地 MP3 文件"""

    def get(self, request, song_id):
        song = get_object_or_404(Song, pk=song_id, is_active=True)
        if song.mp3_file:
            response = FileResponse(song.mp3_file.open('rb'), content_type='audio/mpeg')
            response['Accept-Ranges'] = 'bytes'
            response['Cache-Control'] = 'no-cache'
            return response
        return JsonResponse({"error": "No audio file"}, status=503)
# [PHASE3_END]

# [PHASE4] 地图视图


class MapView(ListView):
    """地图打卡页面"""
    template_name = 'blog/map.html'

    def get_queryset(self):
        from blog.models import MapMarker
        return MapMarker.objects.filter(is_active=True).order_by('order')

    def get_context_data(self, **kwargs):
        context = super().get_context_data(**kwargs)
        from blog.models import MapMarker
        markers = MapMarker.objects.filter(is_active=True).order_by('order')
        context['markers'] = json.dumps(
            [{'name': m.name, 'lat': m.lat, 'lng': m.lng,
              'description': m.note,
              'visit_date': m.creation_time.strftime('%Y-%m-%d') if m.creation_time else '',
              'type': m.marker_type} for m in markers],
            ensure_ascii=False
        )
        blog_setting = get_blog_setting()
        context['seo_title'] = f"地图 | {blog_setting.site_name}"
        context['seo_description'] = blog_setting.site_seo_description
        context['seo_keywords'] = blog_setting.site_keywords
        return context
# [PHASE4_END]

# [PHASE5] 桌宠 AI API 视图
from datetime import date
from django.http import JsonResponse, StreamingHttpResponse
from django.contrib.auth.decorators import login_required
from django.utils.decorators import method_decorator
from django.views.decorators.http import require_GET, require_POST
from blog.pet_utils import build_system_prompt, check_daily_token_limit
from djangoblog.utils import get_blog_setting


def _get_token_params():
    bs = get_blog_setting()
    base = getattr(bs, 'daily_token_base', 5000) or 5000
    per_level = getattr(bs, 'daily_token_per_level', 500) or 500
    cap = getattr(bs, 'daily_token_cap', 20000) or 20000
    return base, per_level, cap


def _get_or_create_pet_state(user):
    from blog.models import PetState
    ps, _ = PetState.objects.get_or_create(user=user)
    now_date = date.today()
    if ps.daily_exp_date != now_date:
        ps.daily_exp_rock_paper_scissors = 0
        ps.daily_exp_candy_catch = 0
        ps.daily_exp_quiz = 0
        ps.daily_exp_chat = 0
        ps.daily_exp_date = now_date
    if ps.last_visit_date and (now_date - ps.last_visit_date).days == 1:
        ps.consecutive_days += 1
    elif not ps.last_visit_date or (now_date - ps.last_visit_date).days > 1:
        ps.consecutive_days = 1
    ps.last_visit_date = now_date
    ps.save(update_fields=['daily_exp_date', 'last_visit_date', 'consecutive_days',
                           'daily_exp_rock_paper_scissors', 'daily_exp_candy_catch',
                           'daily_exp_quiz', 'daily_exp_chat'])
    return ps


def _add_exp(ps, amount, category):
    from blog.models import PetState
    now_date = date.today()
    if ps.daily_exp_date != now_date:
        for f in ['daily_exp_rock_paper_scissors', 'daily_exp_candy_catch',
                   'daily_exp_quiz', 'daily_exp_chat']:
            setattr(ps, f, 0)
        ps.daily_exp_date = now_date
    ps.exp += amount
    old_level = ps.level
    ps.level = int((ps.exp / 10) ** 0.5) + 1
    if category == 'chat':
        ps.daily_exp_chat += amount
    elif 'rock_paper_scissors' in category:
        ps.daily_exp_rock_paper_scissors += amount
    elif 'candy_catch' in category:
        ps.daily_exp_candy_catch += amount
    elif 'quiz' in category:
        ps.daily_exp_quiz += amount
    ps.save()
    return ps.level != old_level


@method_decorator(login_required, name='dispatch')
class PetChatView(View):
    def post(self, request):
        import requests as req
        ps = _get_or_create_pet_state(request.user)
        base, per_level, cap = _get_token_params()
        remaining, _, exhausted = check_daily_token_limit(ps, base, per_level, cap)
        is_admin = request.user.is_staff or request.user.is_superuser
        if is_admin:
            exhausted = False
        if exhausted:
            def gen_exhausted():
                yield 'data: {"error":"token_exhausted","text":"今日Token已用完，明天再来吧~"}\n\n'
            return StreamingHttpResponse(gen_exhausted(), content_type='text/event-stream')
        try:
            body = json.loads(request.body)
        except json.JSONDecodeError:
            return JsonResponse({"error": "Invalid JSON"}, status=400)
        user_message = body.get('message', '')
        history = body.get('history', [])
        personality = body.get('personality', 'default')
        blog_setting = get_blog_setting()
        memory = ps.memory if ps.memory_enabled else None

        from blog.models import Article, Category
        article_count = Article.objects.filter(status='p', type='a').count()
        categories = ', '.join(Category.objects.values_list('name', flat=True)[:10])
        site_info = f"""【本站信息卡 — 仅在用户询问相关问题时参考】
- 文章总数: {article_count}
- 分类: {categories}
- 站长: sans186
- 技术栈: Django + Alpine.js + Tailwind CSS
- 功能: 文章/相册/音乐/地图打卡/桌宠AI"""

        system_prompt = build_system_prompt(
            blog_setting.site_name,
            blog_setting.site_description or '',
            f"https://{request.get_host()}",
            site_info,
            memory,
            personality=personality,
        )
        messages = [{"role": "system", "content": system_prompt}]
        for h in history[-20:]:
            messages.append({"role": h.get("role", "user"), "content": h.get("content", "")})
        messages.append({"role": "user", "content": user_message})
        def stream():
            total_tokens = 0
            try:
                # Zhipu GLM API — rotate among 5 keys
                import random
                keys = []
                for i in range(1, 6):
                    k = os.environ.get(f'ZHIPU_API_KEY_{i}', '')
                    if k:
                        keys.append(k)
                api_key = random.choice(keys) if keys else ''
                if not api_key:
                    import logging
                    logging.getLogger('djangoblog').error('[PetChat] No Zhipu API key found in environment!')
                    yield f'data: {json.dumps({"error":"api_error","text":"API key not configured"})}\n\n'
                    return
                resp = req.post(
                    'https://open.bigmodel.cn/api/paas/v4/chat/completions',
                    headers={
                        'Authorization': f'Bearer {api_key}',
                        'Content-Type': 'application/json',
                    },
                    json={
                        'model': 'glm-4-flash',
                        'messages': messages,
                        'stream': True,
                        'temperature': 0.7,
                        'max_tokens': 500,
                    },
                    timeout=30,
                    stream=True
                )
                resp.raise_for_status()
                for line in resp.iter_lines(decode_unicode=True):
                    if not line or line.startswith(':'):
                        continue
                    if line.startswith('data: '):
                        data_str = line[6:]
                        if data_str == '[DONE]':
                            break
                        try:
                            chunk = json.loads(data_str)
                            delta = chunk.get('choices', [{}])[0].get('delta', {})
                            content = delta.get('content', '')
                            if content:
                                total_tokens += len(content)
                                yield f'data: {json.dumps({"content": content})}\n\n'
                        except json.JSONDecodeError:
                            continue
            except req.RequestException as e:
                import logging
                logging.getLogger('djangoblog').error(f'[PetChat] Zhipu API error: {e}')
                yield f'data: {json.dumps({"error":"api_error","text":str(e)})}\n\n'
            _add_exp(ps, 3, 'chat')
            if not is_admin:
                ps.daily_token_used += total_tokens
            ps.total_conversations += 1
            ps.save(update_fields=['daily_token_used', 'total_conversations'])
        return StreamingHttpResponse(stream(), content_type='text/event-stream')


@method_decorator(login_required, name='dispatch')
class PetStateView(View):
    def get(self, request):
        ps = _get_or_create_pet_state(request.user)
        base, per_level, cap = _get_token_params()
        remaining, limit, exhausted = check_daily_token_limit(ps, base, per_level, cap)
        is_admin = request.user.is_staff or request.user.is_superuser
        return JsonResponse({
            'level': ps.level,
            'exp': ps.exp,
            'daily_token_used': ps.daily_token_used,
            'daily_token_remaining': None if is_admin else remaining,
            'daily_token_limit': None if is_admin else limit,
            'daily_token_exhausted': False if is_admin else exhausted,
            'memory_enabled': ps.memory_enabled,
            'memory': ps.memory,
            'accessories': ps.accessories,
            'quiz_category': ps.quiz_category,
            'consecutive_days': ps.consecutive_days,
            'total_conversations': ps.total_conversations,
            'is_admin': is_admin,
            'daily_exp': {
                'rock_paper_scissors': ps.daily_exp_rock_paper_scissors,
                'candy_catch': ps.daily_exp_candy_catch,
                'quiz': ps.daily_exp_quiz,
                'chat': ps.daily_exp_chat,
                'date': str(ps.daily_exp_date) if ps.daily_exp_date else None,
            },
        })


@method_decorator(login_required, name='dispatch')
class PetStateUpdateView(View):
    def post(self, request):
        ps = _get_or_create_pet_state(request.user)
        try:
            body = json.loads(request.body)
        except json.JSONDecodeError:
            return JsonResponse({"error": "Invalid JSON"}, status=400)
        if 'exp' in body:
            ps.exp = body['exp']
            ps.level = int((ps.exp / 10) ** 0.5) + 1
        if 'memory_enabled' in body:
            ps.memory_enabled = body['memory_enabled']
        if 'memory' in body:
            ps.memory = body['memory']
        if 'accessories' in body:
            ps.accessories = body['accessories']
        if 'quiz_category' in body:
            ps.quiz_category = body['quiz_category']
        ps.save()
        return JsonResponse({'status': 'ok'})


@method_decorator(login_required, name='dispatch')
class TokenStatusView(View):
    def get(self, request):
        ps = _get_or_create_pet_state(request.user)
        base, per_level, cap = _get_token_params()
        remaining, limit, exhausted = check_daily_token_limit(ps, base, per_level, cap)
        is_admin = request.user.is_staff or request.user.is_superuser
        return JsonResponse({
            'remaining': None if is_admin else remaining,
            'limit': None if is_admin else limit,
            'exhausted': False if is_admin else exhausted,
            'level': ps.level,
        })


class PetWeatherView(View):
    """GET /api/pet/weather/ — 返回当前天气信息"""
    def get(self, request):
        from blog.pet_utils import fetch_weather, get_client_ip, get_weather_bubble
        ip = get_client_ip(request)
        weather = fetch_weather(ip)
        if not weather:
            return JsonResponse({'available': False})
        bubble = get_weather_bubble(weather['type'], weather.get('temp', ''))
        return JsonResponse({
            'available': True,
            'type': weather['type'],
            'temp': weather['temp'],
            'windDir': weather.get('windDir', ''),
            'windSpeed': weather.get('windSpeed', ''),
            'humidity': weather.get('humidity', ''),
            'city': weather.get('city', ''),
            'bubble': bubble,
        })


class ArticleMetaView(View):
    def get(self, request):
        articles = Article.objects.filter(type='a', status='p')\
            .values('id', 'title').order_by('-pub_time')[:100]
        return JsonResponse({'articles': list(articles)})
# [PHASE5_END]
