import logging
import random
import re
from abc import abstractmethod
from datetime import date

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.urls import reverse
from django.utils.timezone import now
from django.utils.translation import gettext_lazy as _
from mdeditor.fields import MDTextField
from uuslug import slugify

from djangoblog.utils import cache_decorator, cache
from djangoblog.utils import get_current_site
from djangoblog.constants import CacheTimeout, CacheKey

logger = logging.getLogger(__name__)


class LinkShowType(models.TextChoices):
    I = ('i', _('index'))
    L = ('l', _('list'))
    P = ('p', _('post'))
    A = ('a', _('all'))
    S = ('s', _('slide'))


class BaseModel(models.Model):
    id = models.AutoField(primary_key=True)
    creation_time = models.DateTimeField(_('creation time'), default=now)
    last_modify_time = models.DateTimeField(_('modify time'), default=now)

    def save(self, *args, **kwargs):
        is_update_views = isinstance(
            self,
            Article) and 'update_fields' in kwargs and kwargs['update_fields'] == ['views']
        if is_update_views:
            Article.objects.filter(pk=self.pk).update(views=self.views)
        else:
            if 'slug' in self.__dict__:
                slug = getattr(
                    self, 'title') if 'title' in self.__dict__ else getattr(
                    self, 'name')
                setattr(self, 'slug', slugify(slug))
            super().save(*args, **kwargs)

    def get_full_url(self):
        site = get_current_site().domain
        url = "https://{site}{path}".format(site=site,
                                            path=self.get_absolute_url())
        return url

    class Meta:
        abstract = True

    @abstractmethod
    def get_absolute_url(self):
        pass


class Article(BaseModel):
    """文章"""
    STATUS_CHOICES = (
        ('d', _('Draft')),
        ('p', _('Published')),
    )
    COMMENT_STATUS = (
        ('o', _('Open')),
        ('c', _('Close')),
    )
    TYPE = (
        ('a', _('Article')),
        ('p', _('Page')),
    )
    title = models.CharField(_('title'), max_length=200, unique=True)
    body = MDTextField(_('body'))
    pub_time = models.DateTimeField(
        _('publish time'), blank=False, null=False, default=now)
    status = models.CharField(
        _('status'),
        max_length=1,
        choices=STATUS_CHOICES,
        default='p')
    comment_status = models.CharField(
        _('comment status'),
        max_length=1,
        choices=COMMENT_STATUS,
        default='o')
    type = models.CharField(_('type'), max_length=1, choices=TYPE, default='a')
    views = models.PositiveIntegerField(_('views'), default=0)
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name=_('author'),
        blank=False,
        null=False,
        on_delete=models.CASCADE)
    article_order = models.IntegerField(
        _('order'), blank=False, null=False, default=0)
    show_toc = models.BooleanField(_('show toc'), blank=False, null=False, default=False)
    cover = models.ImageField(
        _('cover image'), upload_to='covers/articles/', blank=True,
        help_text=_('article cover, leave empty to auto-detect from content'))
    category = models.ForeignKey(
        'Category',
        verbose_name=_('category'),
        on_delete=models.CASCADE,
        blank=False,
        null=False)
    tags = models.ManyToManyField('Tag', verbose_name=_('tag'), blank=True)

    def body_to_string(self):
        return self.body

    def __str__(self):
        return self.title

    class Meta:
        ordering = ['-article_order', '-pub_time']
        verbose_name = _('article')
        verbose_name_plural = verbose_name
        get_latest_by = 'id'
        indexes = [
            # 优化列表查询：type + status + pub_time组合索引
            models.Index(fields=['type', 'status', '-pub_time'], name='idx_type_status_pub'),
            # 优化热门文章查询：status + views组合索引
            models.Index(fields=['status', '-views'], name='idx_status_views'),
            # 优化作者文章查询：author + status + type组合索引
            models.Index(fields=['author', 'status', 'type'], name='idx_author_status_type'),
            # 优化分类查询：category + status组合索引
            models.Index(fields=['category', 'status'], name='idx_category_status'),
        ]

    def get_absolute_url(self):
        return reverse('blog:detailbyid', kwargs={
            'article_id': self.id,
            'year': self.creation_time.year,
            'month': self.creation_time.month,
            'day': self.creation_time.day
        })

    @cache_decorator(CacheTimeout.HOUR_10)
    def get_category_tree(self):
        tree = self.category.get_category_tree()
        names = list(map(lambda c: (c.name, c.get_absolute_url()), tree))

        return names

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)

    def viewed(self):
        self.views += 1
        self.save(update_fields=['views'])

    def comment_list(self):
        cache_key = CacheKey.ARTICLE_COMMENTS.format(article_id=self.id)
        value = cache.get(cache_key)
        if value:
            logger.info(f'Cache HIT: article comments (id={self.id})')
            return value
        else:
            comments = self.comment_set.filter(is_enable=True).order_by('-id')
            cache.set(cache_key, comments, CacheTimeout.HOUR_10)
            logger.info(f'Cache MISS: article comments (id={self.id})')
            return comments

    def get_admin_url(self):
        info = (self._meta.app_label, self._meta.model_name)
        return reverse('admin:%s_%s_change' % info, args=(self.pk,))

    @cache_decorator(expiration=CacheTimeout.HOUR_10)
    def next_article(self):
        # 下一篇
        return Article.objects.filter(
            id__gt=self.id, status='p').order_by('id').first()

    @cache_decorator(expiration=CacheTimeout.HOUR_10)
    def prev_article(self):
        # 前一篇
        return Article.objects.filter(id__lt=self.id, status='p').first()

    def get_first_image_url(self):
        """从文章 body (Markdown) 中提取第一张图片的 URL, 不含 title 属性"""
        match = re.search(r'!\[.*?\]\((.+?)(?:\s+"[^"]*")?\)', self.body)
        if match:
            url = match.group(1).replace('\\', '/')
            return url
        return ""

    def get_cover_url(self):
        """优先返回手动设置的封面，其次文章内第一张图，最后从 DefaultCover 随机选"""
        if self.cover:
            return self.cover.url
        first = self.get_first_image_url()
        if first:
            return first
        covers = DefaultCover.objects.filter(is_active=True).order_by('order')
        if not covers:
            return ''
        rng = random.Random(self.id)
        idx = rng.randint(0, len(covers) - 1)
        return covers[idx].image.url


class Category(BaseModel):
    """文章分类"""
    name = models.CharField(_('category name'), max_length=30, unique=True)
    parent_category = models.ForeignKey(
        'self',
        verbose_name=_('parent category'),
        blank=True,
        null=True,
        on_delete=models.CASCADE)
    slug = models.SlugField(default='no-slug', max_length=60, blank=True)
    index = models.IntegerField(default=0, verbose_name=_('index'))
    is_private = models.BooleanField(_('private'), default=False,
        help_text='私密分类仅站长可见，不会出现在导航栏中')
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name=_('author'),
        blank=True,
        null=True,
        on_delete=models.CASCADE)

    class Meta:
        ordering = ['-index']
        verbose_name = _('category')
        verbose_name_plural = verbose_name

    def get_absolute_url(self):
        return reverse(
            'blog:category_detail', kwargs={
                'category_name': self.slug})

    def __str__(self):
        return self.name

    @cache_decorator(CacheTimeout.HOUR_10)
    def get_category_tree(self):
        """
        递归获得分类目录的父级
        :return:
        """
        categorys = []

        def parse(category):
            categorys.append(category)
            if category.parent_category:
                parse(category.parent_category)

        parse(self)
        return categorys

    @cache_decorator(CacheTimeout.HOUR_10)
    def get_sub_categorys(self):
        """
        获得当前分类目录所有子集
        :return:
        """
        categorys = []
        all_categorys = Category.objects.all()

        def parse(category):
            if category not in categorys:
                categorys.append(category)
            childs = all_categorys.filter(parent_category=category)
            for child in childs:
                if category not in categorys:
                    categorys.append(child)
                parse(child)

        parse(self)
        return categorys


class Tag(BaseModel):
    """文章标签"""
    name = models.CharField(_('tag name'), max_length=30, unique=True)
    slug = models.SlugField(default='no-slug', max_length=60, blank=True)
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name=_('author'),
        blank=True,
        null=True,
        on_delete=models.CASCADE)

    def __str__(self):
        return self.name

    def get_absolute_url(self):
        return reverse('blog:tag_detail', kwargs={'tag_name': self.slug})

    @cache_decorator(CacheTimeout.HOUR_10)
    def get_article_count(self):
        return Article.objects.filter(tags__name=self.name).distinct().count()

    class Meta:
        ordering = ['name']
        verbose_name = _('tag')
        verbose_name_plural = verbose_name


class Links(models.Model):
    """友情链接"""

    name = models.CharField(_('link name'), max_length=30, unique=True)
    link = models.URLField(_('link'))
    avatar = models.ImageField(
        _('avatar'),
        upload_to='links/avatars/',
        blank=True,
        null=True,
        help_text='友链头像，不传则显示首字母头像'
    )
    description = models.CharField(
        _('description'),
        max_length=100,
        blank=True,
        default='',
        help_text='简短描述，显示在友链名称下方'
    )
    sequence = models.IntegerField(_('order'), unique=True)
    is_enable = models.BooleanField(
        _('is show'), default=True, blank=False, null=False)
    show_type = models.CharField(
        _('show type'),
        max_length=1,
        choices=LinkShowType.choices,
        default=LinkShowType.I)
    creation_time = models.DateTimeField(_('creation time'), default=now)
    last_mod_time = models.DateTimeField(_('modify time'), default=now)

    class Meta:
        ordering = ['sequence']
        verbose_name = _('link')
        verbose_name_plural = verbose_name

    def __str__(self):
        return self.name


class SideBar(models.Model):
    """侧边栏,可以展示一些html内容"""
    name = models.CharField(_('title'), max_length=100)
    content = models.TextField(_('content'))
    sequence = models.IntegerField(_('order'), unique=True)
    is_enable = models.BooleanField(_('is enable'), default=True)
    creation_time = models.DateTimeField(_('creation time'), default=now)
    last_mod_time = models.DateTimeField(_('modify time'), default=now)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name=_('user'),
        blank=True,
        null=True,
        on_delete=models.CASCADE)

    class Meta:
        ordering = ['sequence']
        verbose_name = _('sidebar')
        verbose_name_plural = verbose_name

    def __str__(self):
        return self.name


class BlogSettings(models.Model):
    """博客配置 — 每个用户独立一份"""

    COLOR_SCHEMES = (
        ('purple', _('紫色主题 - Purple Dream')),
        ('blue', _('蓝色主题 - Ocean Blue')),
        ('green', _('绿色主题 - Forest Green')),
        ('orange', _('橙色主题 - Sunset Orange')),
        ('pink', _('粉色主题 - Cherry Blossom')),
        ('red', _('红色主题 - Ruby Red')),
        ('indigo', _('靛蓝主题 - Midnight Indigo')),
        ('teal', _('青色主题 - Teal Wave')),
    )

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        verbose_name=_('user'),
        on_delete=models.CASCADE,
        null=True, blank=True,
        related_name='blog_settings')

    site_name = models.CharField(
        _('site name'),
        max_length=200,
        null=False,
        blank=False,
        default='')
    site_description = models.TextField(
        _('site description'),
        max_length=1000,
        null=False,
        blank=False,
        default='')
    about_signature = models.CharField(
        _('about signature'),
        max_length=200,
        default='',
        blank=True,
        help_text='关于页个性签名，一行大字展示'
    )
    links_exchange_text = models.TextField(
        _('links exchange text'),
        max_length=2000,
        default='',
        blank=True,
        help_text='友链页面下方的交换说明，支持 Markdown'
    )
    site_seo_description = models.TextField(
        _('site seo description'), max_length=1000, null=False, blank=False, default='')
    site_keywords = models.TextField(
        _('site keywords'),
        max_length=1000,
        null=False,
        blank=False,
        default='')
    article_sub_length = models.IntegerField(_('article sub length'), default=300)
    sidebar_article_count = models.IntegerField(_('sidebar article count'), default=10)
    sidebar_comment_count = models.IntegerField(_('sidebar comment count'), default=5)
    article_comment_count = models.IntegerField(_('article comment count'), default=5)
    show_google_adsense = models.BooleanField(_('show adsense'), default=False)
    google_adsense_codes = models.TextField(
        _('adsense code'), max_length=2000, null=True, blank=True, default='')
    open_site_comment = models.BooleanField(_('open site comment'), default=True)
    color_scheme = models.CharField(
        _('配色方案'),
        max_length=20,
        choices=COLOR_SCHEMES,
        default='purple',
        help_text=_('选择网站的主题配色方案'))
    global_header = models.TextField("公共头部", null=True, blank=True, default='')
    global_footer = models.TextField("公共尾部", null=True, blank=True, default='')
    beian_code = models.CharField(
        '备案号',
        max_length=2000,
        null=True,
        blank=True,
        default='')
    analytics_code = models.TextField(
        "网站统计代码",
        max_length=1000,
        null=False,
        blank=False,
        default='')
    show_gongan_code = models.BooleanField(
        '是否显示公安备案号', default=False, null=False)
    gongan_beiancode = models.TextField(
        '公安备案号',
        max_length=2000,
        null=True,
        blank=True,
        default='')
    comment_need_review = models.BooleanField(
        '评论是否需要审核', default=False, null=False)
    # [PHASE5] 桌宠 Token 配额参数
    daily_token_base = models.IntegerField(
        'Token基础额度', default=5000, help_text='Lv1 用户日额度')
    daily_token_per_level = models.IntegerField(
        'Token等级加成', default=500, help_text='每级额外 Token')
    daily_token_cap = models.IntegerField(
        'Token绝对上限', default=20000, help_text='最高日额度')
    # 关于页面
    about_avatar = models.ImageField(
        '个人头像', upload_to='about/', blank=True,
        help_text='显示在关于页顶部')
    about_bio = MDTextField(
        '个人简介', blank=True, default='',
        help_text='支持 Markdown 格式')
    about_description = MDTextField(
        '站点说明', blank=True, default='',
        help_text='关于页面底部站点说明，支持 Markdown')
    about_timeline = models.JSONField(
        '个人时间线', default=list, blank=True, null=True,
        help_text='JSON数组: [{"year": 2020, "yearEnd": 2024, "title": "标题", "place": "地点", "description": "描述"}]')
    site_start_date = models.DateField(
        '建站日期', null=True, blank=True,
        help_text='用于计算站点运行天数')

    class Meta:
        verbose_name = _('Website configuration')
        verbose_name_plural = verbose_name

    def __str__(self):
        return self.site_name

    def clean(self):
        # 每人只能有一份配置
        if BlogSettings.objects.filter(user=self.user).exclude(id=self.id).exists():
            raise ValidationError(_('Each user can only have one configuration'))

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        from djangoblog.utils import cache
        cache.clear()


# [PHASE3] 音乐模块 — Song 模型
class Song(models.Model):
    """歌曲 — 本地 MP3 + NCM 元数据"""
    name = models.CharField('歌曲名', max_length=200)
    artist = models.CharField('歌手', max_length=200, blank=True, default='')
    album = models.CharField('专辑', max_length=200, blank=True)
    cover_url = models.URLField('封面图URL', max_length=500, blank=True)
    mp3_file = models.FileField('MP3文件', upload_to='music/', blank=True, null=True)
    lrc_lyric = models.TextField('原文歌词(LRC)', blank=True)
    tlyric = models.TextField('翻译歌词(LRC)', blank=True)
    duration = models.PositiveIntegerField('时长(秒)', default=0)
    order = models.PositiveIntegerField('排序', default=0)
    is_active = models.BooleanField('启用', default=True)
    creation_time = models.DateTimeField('creation time', default=now)

    class Meta:
        ordering = ['order', 'id']
        verbose_name = '歌曲'
        verbose_name_plural = verbose_name

    def __str__(self):
        return f'{self.name} — {self.artist}'


class AlbumPermissionType(models.TextChoices):
    PUBLIC = ('public', _('Public'))
    PRIVATE = ('private', _('Private'))
    LOGIN_REQUIRED = ('login_required', _('Login Required'))


class Album(BaseModel):
    """相册"""
    name = models.CharField(_('album name'), max_length=100)
    description = models.TextField(_('description'), blank=True, default='')
    cover = models.ImageField(
        _('cover'),
        upload_to='gallery/covers/',
        blank=True,
        null=True,
        help_text=_('Cover image for the album. Leave empty to use the first photo.'))
    permission_type = models.CharField(
        _('permission type'),
        max_length=20,
        choices=AlbumPermissionType.choices,
        default=AlbumPermissionType.PUBLIC)
    slug = models.SlugField(default='no-slug', max_length=60, blank=True, unique=True)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name=_('owner'),
        blank=True,
        null=True,
        on_delete=models.CASCADE)

    class Meta:
        ordering = ['-creation_time']
        verbose_name = _('album')
        verbose_name_plural = verbose_name

    def __str__(self):
        return self.name

    def get_absolute_url(self):
        return reverse('blog:album_detail', kwargs={'album_slug': self.slug})

    def get_cover_url(self):
        if self.cover:
            return self.cover.url
        first_photo = self.photos.first()
        if first_photo:
            return first_photo.image.url
        return ''

    def photo_count(self):
        return self.photos.count()


class Photo(BaseModel):
    """相册照片"""
    album = models.ForeignKey(
        Album,
        verbose_name=_('album'),
        on_delete=models.CASCADE,
        related_name='photos')
    image = models.ImageField(
        _('image'),
        upload_to='gallery/photos/')
    caption = models.CharField(
        _('caption'),
        max_length=200,
        blank=True,
        default='')
    order = models.IntegerField(_('order'), default=0)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name=_('uploaded by'),
        blank=True,
        null=True,
        on_delete=models.SET_NULL)

    class Meta:
        ordering = ['album', 'order', '-creation_time']
        verbose_name = _('photo')
        verbose_name_plural = verbose_name

    def __str__(self):
        return f'{self.album.name} - {self.caption or self.pk}'

    def get_absolute_url(self):
        return self.image.url


# [PHASE4] 背景图片管理
class BackgroundImage(models.Model):
    image = models.ImageField('背景图片', upload_to='backgrounds/custom/')
    order = models.IntegerField('排序', default=0)
    is_active = models.BooleanField('启用', default=True)

    class Meta:
        ordering = ['order', 'id']
        verbose_name = '背景图片'
        verbose_name_plural = verbose_name

    def __str__(self):
        return f'背景图片 — {self.order}'


# [PHASE4] 文章默认封面管理
class DefaultCover(models.Model):
    image = models.ImageField('封面图片', upload_to='covers/')
    order = models.IntegerField('排序', default=0)
    is_active = models.BooleanField('启用', default=True)

    class Meta:
        ordering = ['order', 'id']
        verbose_name = '默认封面'
        verbose_name_plural = verbose_name

    def __str__(self):
        return f'封面 {self.order}'



# [2.0 Batch 5] 音乐卡片背景壁纸
class MusicBackground(models.Model):
    image = models.ImageField('壁纸图片', upload_to='backgrounds/music/')
    order = models.IntegerField('排序', default=0)
    is_active = models.BooleanField('启用', default=True)

    class Meta:
        ordering = ['order', 'id']
        verbose_name = '音乐卡片背景'
        verbose_name_plural = verbose_name

    def __str__(self):
        return f'音乐背景 {self.order}'


# [PHASE4] 地图打卡标记
class MapMarker(models.Model):
    name = models.CharField('地名', max_length=200)
    lat = models.FloatField('纬度')
    lng = models.FloatField('经度')
    note = models.TextField('备注', blank=True, default='')
    marker_type = models.CharField('标记类型', max_length=50, default='visited',
                                   choices=(('visited', '去过'), ('wishlist', '想去')))
    order = models.IntegerField('排序', default=0)
    is_active = models.BooleanField('启用', default=True)
    creation_time = models.DateTimeField('创建时间', default=now)

    class Meta:
        ordering = ['order', '-creation_time']
        verbose_name = '地图标记'
        verbose_name_plural = verbose_name

    def __str__(self):
        return f'{self.name} ({self.get_marker_type_display()})'


# [PHASE5] 桌宠状态模型
class PetState(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        verbose_name='用户',
        on_delete=models.CASCADE,
        related_name='pet_state')
    level = models.IntegerField('等级', default=1)
    exp = models.IntegerField('经验值', default=0)
    daily_token_used = models.IntegerField('今日Token用量', default=0)
    daily_token_date = models.DateField('Token日期', null=True, blank=True)
    daily_exp_rock_paper_scissors = models.IntegerField('猜拳日经验', default=0)
    daily_exp_candy_catch = models.IntegerField('接金平糖日经验', default=0)
    daily_exp_quiz = models.IntegerField('问答日经验', default=0)
    daily_exp_chat = models.IntegerField('聊天日经验', default=0)
    daily_exp_date = models.DateField('经验日期', null=True, blank=True)
    memory = models.JSONField('记忆', default=dict, blank=True)
    memory_enabled = models.BooleanField('记忆开关', default=False)
    accessories = models.JSONField('配件', default=dict, blank=True)
    quiz_category = models.CharField('问答偏好领域', max_length=50, default='history')
    consecutive_days = models.IntegerField('连续访问天数', default=0)
    last_visit_date = models.DateField('最后访问日期', null=True, blank=True)
    total_conversations = models.IntegerField('对话总数', default=0)
    created_at = models.DateTimeField('创建时间', auto_now_add=True)
    updated_at = models.DateTimeField('更新时间', auto_now=True)

    class Meta:
        verbose_name = '桌宠状态'
        verbose_name_plural = verbose_name

    def __str__(self):
        return f'{self.user.username} — Lv.{self.level}'

    def daily_token_remaining(self):
        from blog.pet_utils import check_daily_token_limit
        return check_daily_token_limit(self)[0]


# [2.0 Batch 3] 动画收藏
class Anime(models.Model):
    name = models.CharField(_('name'), max_length=200)
    eps = models.CharField(_('episodes'), max_length=20, default='',
                           help_text='集数，如 "23"')
    air_date = models.CharField(_('air date'), max_length=50, default='',
                                help_text='如 "2007年10月"')
    description = models.TextField(_('description'), default='')
    cover = models.ImageField(_('cover'), upload_to='anime/covers/')
    source_dir = models.CharField(_('source dir'), max_length=300, unique=True,
                                  help_text='来源目录名，用于去重')
    is_active = models.BooleanField(_('is active'), default=True)
    created_at = models.DateTimeField(_('created at'), auto_now_add=True)

    class Meta:
        verbose_name = _('anime')
        verbose_name_plural = _('anime')
        ordering = ['-created_at']

    def __str__(self):
        return self.name


class AnimeCharacter(models.Model):
    anime = models.ForeignKey(Anime, on_delete=models.CASCADE,
                              related_name='characters',
                              verbose_name=_('anime'))
    name = models.CharField(_('name'), max_length=100)
    cv_info = models.CharField(_('CV info'), max_length=100, blank=True, default='')
    image = models.ImageField(_('image'), upload_to='anime/characters/', blank=True, null=True)
    order = models.IntegerField(_('order'), default=0)

    class Meta:
        verbose_name = _('anime character')
        verbose_name_plural = _('anime characters')
        ordering = ['order']

    def __str__(self):
        return f'{self.name} ({self.anime.name})'


# [2.0 Batch 3] 电影收藏
class Movie(models.Model):
    tmdb_id = models.IntegerField(_('TMDB ID'), unique=True)
    title = models.CharField(_('title'), max_length=200)
    original_title = models.CharField(_('original title'), max_length=200, blank=True, default='')
    poster_url = models.URLField(_('poster URL'), blank=True, default='')
    overview = models.TextField(_('overview'), default='')
    cast = models.JSONField(_('cast'), default=list)
    release_date = models.DateField(_('release date'), null=True, blank=True)
    runtime = models.IntegerField(_('runtime (min)'), null=True, blank=True)
    added_at = models.DateTimeField(_('added at'), auto_now_add=True)

    class Meta:
        verbose_name = _('movie')
        verbose_name_plural = _('movies')
        ordering = ['-added_at']

    def __str__(self):
        return self.title


# [2.0 Batch 4] 人物收藏
class Person(models.Model):
    name = models.CharField(_('name'), max_length=200)
    name_en = models.CharField(_('name (EN)'), max_length=200, blank=True, default='')
    birth = models.IntegerField(_('birth year'), null=True, blank=True)
    death = models.IntegerField(_('death year'), null=True, blank=True)
    nationality = models.CharField(_('nationality'), max_length=100, blank=True, default='')
    photo = models.ImageField(_('photo'), upload_to='people/photos/', blank=True, null=True)
    bio = models.TextField(_('biography'), default='')
    timeline = models.JSONField(_('timeline'), default=list)
    quotes = models.JSONField(_('quotes'), default=dict)
    source_dir = models.CharField(_('source dir'), max_length=300, unique=True)
    is_active = models.BooleanField(_('is active'), default=True)
    created_at = models.DateTimeField(_('created at'), auto_now_add=True)

    class Meta:
        verbose_name = _('person')
        verbose_name_plural = _('people')
        ordering = ['-created_at']

    def __str__(self):
        return self.name


# [2.0 Batch 4] 艺术画收藏
class Art(models.Model):
    title = models.CharField(_('title'), max_length=300)
    creator_name = models.CharField(_('creator name'), max_length=200)
    year = models.CharField(_('year'), max_length=50, blank=True, default='')
    image = models.ImageField(_('image'), upload_to='art/paintings/')
    context = models.TextField(_('historical context'), default='',
                               help_text='创作时代背景，不写赏析')
    source_dir = models.CharField(_('source dir'), max_length=300, unique=True)
    is_active = models.BooleanField(_('is active'), default=True)
    created_at = models.DateTimeField(_('created at'), auto_now_add=True)

    class Meta:
        verbose_name = _('art')
        verbose_name_plural = _('art')
        ordering = ['-created_at']

    def __str__(self):
        return self.title


class AboutSocialLink(models.Model):
    """关于页面 — 社交/联系方式"""

    PLATFORM_CHOICES = (
        ('github', 'GitHub'),
        ('bilibili', 'Bilibili'),
        ('email', 'Email'),
        ('zhihu', '知乎'),
        ('weibo', '微博'),
        ('douyin', '抖音'),
        ('xiaohongshu', '小红书'),
        ('twitter', 'Twitter/X'),
        ('steam', 'Steam'),
        ('custom', '自定义'),
    )

    blog_settings = models.ForeignKey(
        BlogSettings, on_delete=models.CASCADE, related_name='social_links')
    platform = models.CharField(
        '平台', max_length=20, choices=PLATFORM_CHOICES, default='github')
    url = models.URLField('链接地址')
    custom_label = models.CharField(
        '自定义名称', max_length=30, blank=True, default='')
    order = models.IntegerField('排序', default=0)
    is_enable = models.BooleanField('启用', default=True)

    class Meta:
        ordering = ['order']
        verbose_name = '社交链接'
        verbose_name_plural = '社交链接'

    def __str__(self):
        if self.platform == 'custom':
            return self.custom_label or self.url
        return dict(self.PLATFORM_CHOICES).get(self.platform, self.url)


class TechStack(models.Model):
    """关于页面 — 技术栈"""

    CATEGORY_CHOICES = (
        ('language', '编程语言'),
        ('framework', '框架/库'),
        ('database', '数据库'),
        ('tool', '工具/平台'),
        ('other', '其他'),
    )

    blog_settings = models.ForeignKey(
        BlogSettings, on_delete=models.CASCADE, related_name='tech_stacks')
    name = models.CharField('名称', max_length=50)
    category = models.CharField(
        '分类', max_length=20, choices=CATEGORY_CHOICES, default='language')
    proficiency = models.IntegerField(
        '熟练度', default=80,
        help_text='0-100，用于显示进度条。留默认值即可')
    order = models.IntegerField('排序', default=0)
    is_enable = models.BooleanField('启用', default=True)

    class Meta:
        ordering = ['order']
        verbose_name = '技术栈'
        verbose_name_plural = '技术栈'

    def __str__(self):
        return f'{self.name} ({self.get_category_display()})'


class DomainMapping(models.Model):
    """子域名 → 用户映射"""
    subdomain = models.CharField(
        _('subdomain'),
        max_length=100,
        unique=True,
        help_text='例如 friend 对应 friend.tazume-sans.cn')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name=_('user'),
        on_delete=models.CASCADE,
        related_name='domain_mappings')
    is_active = models.BooleanField(_('is active'), default=True)
    created_at = models.DateTimeField(_('created at'), auto_now_add=True)

    class Meta:
        verbose_name = _('domain mapping')
        verbose_name_plural = _('domain mappings')

    def __str__(self):
        return f'{self.subdomain} → {self.user.username}'


class GuestbookMessage(models.Model):
    """关于页 — 留言（需登录）"""

    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name=_('author'),
        on_delete=models.CASCADE)
    body = models.TextField(_('body'), max_length=500)
    creation_time = models.DateTimeField(_('creation time'), default=now)
    is_enable = models.BooleanField(_('is show'), default=True)

    class Meta:
        ordering = ['-creation_time']
        verbose_name = _('guestbook message')
        verbose_name_plural = _('guestbook messages')

    def __str__(self):
        return f'{self.author.username}: {self.body[:50]}'
