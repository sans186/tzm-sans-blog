import logging

from django.utils import timezone

from djangoblog.utils import cache, get_blog_setting
from .models import BackgroundImage, Category, Article

logger = logging.getLogger(__name__)


def _get_blog_owner(request):
    return getattr(request, 'blog_owner', None) or request.user


def seo_processor(request):
    owner = _get_blog_owner(request)
    host = request.get_host().split(':')[0]
    key = f'seo_processor_{host}_{owner.id}'
    value = cache.get(key)
    if value:
        value['SITE_BASE_URL'] = request.scheme + '://' + request.get_host() + '/'
        value['CURRENT_YEAR'] = timezone.now().year
        return value
    else:
        logger.info('set processor cache.')
        setting = get_blog_setting(owner)

        nav_category_list = Category.objects.filter(author=owner)
        nav_pages = Article.objects.filter(
            type='p', status='p', author=owner
        )

        value = {
            'SITE_NAME': setting.site_name,
            'SHOW_GOOGLE_ADSENSE': setting.show_google_adsense,
            'GOOGLE_ADSENSE_CODES': setting.google_adsense_codes,
            'SITE_SEO_DESCRIPTION': setting.site_seo_description,
            'SITE_DESCRIPTION': setting.site_description,
            'SITE_KEYWORDS': setting.site_keywords,
            'SITE_BASE_URL': request.scheme + '://' + request.get_host() + '/',
            'ARTICLE_SUB_LENGTH': setting.article_sub_length,
            'nav_category_list': nav_category_list,
            'nav_pages': nav_pages,
            'OPEN_SITE_COMMENT': setting.open_site_comment,
            'BEIAN_CODE': setting.beian_code,
            'ANALYTICS_CODE': setting.analytics_code,
            "BEIAN_CODE_GONGAN": setting.gongan_beiancode,
            "SHOW_GONGAN_CODE": setting.show_gongan_code,
            "CURRENT_YEAR": timezone.now().year,
            "GLOBAL_HEADER": setting.global_header,
            "GLOBAL_FOOTER": setting.global_footer,
            "COMMENT_NEED_REVIEW": setting.comment_need_review,
            "COLOR_SCHEME": setting.color_scheme,
            'BLOG_OWNER': owner,
            'IS_MAIN_DOMAIN': len(host.split('.')) < 3 or host.split('.')[0] in ('www',),
        }
        cache.set(key, value, 60 * 60 * 10)
        return value


def background_image_processor(requests):
    """背景图片上下文处理器 — 独立于 seo_processor (不使用 10h 缓存)"""
    import json
    from django.templatetags.static import static

    qs = BackgroundImage.objects.filter(is_active=True).order_by('order')
    images = [img.image.url for img in qs]

    if not images:
        images = [static('backgrounds/light/l3.png')]

    return {
        'BG_IMAGES_ALL': json.dumps(images),
    }
