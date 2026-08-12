from django.contrib.auth import get_user_model
from django.contrib.sitemaps import Sitemap
from django.urls import reverse

from blog.models import Article, Category, Tag


def _get_sitemap_owner(sitemap):
    request = getattr(sitemap, 'request', None)
    if not request:
        return get_user_model().objects.filter(is_superuser=True).first()
    from blog.models import DomainMapping
    host = request.get_host().split(':')[0]
    parts = host.split('.')
    if len(parts) >= 3 and parts[0] not in ('www',):
        mapping = DomainMapping.objects.filter(
            subdomain=parts[0], is_active=True
        ).select_related('user').first()
        if mapping:
            return mapping.user
    return get_user_model().objects.filter(is_superuser=True).first()


class StaticViewSitemap(Sitemap):
    priority = 0.5
    changefreq = 'daily'

    def items(self):
        return ['blog:index', ]

    def location(self, item):
        return reverse(item)


class ArticleSiteMap(Sitemap):
    changefreq = "monthly"
    priority = "0.6"

    def items(self):
        owner = _get_sitemap_owner(self)
        return Article.objects.filter(status='p', author=owner)

    def lastmod(self, obj):
        return obj.last_modify_time


class CategorySiteMap(Sitemap):
    changefreq = "Weekly"
    priority = "0.6"

    def items(self):
        owner = _get_sitemap_owner(self)
        return Category.objects.filter(author=owner)

    def lastmod(self, obj):
        return obj.last_modify_time


class TagSiteMap(Sitemap):
    changefreq = "Weekly"
    priority = "0.3"

    def items(self):
        owner = _get_sitemap_owner(self)
        return Tag.objects.filter(author=owner)

    def lastmod(self, obj):
        return obj.last_modify_time


class UserSiteMap(Sitemap):
    changefreq = "Weekly"
    priority = "0.3"

    def items(self):
        owner = _get_sitemap_owner(self)
        return list(set(map(lambda x: x.author, Article.objects.filter(author=owner))))

    def lastmod(self, obj):
        return obj.date_joined
