from django.contrib.auth import get_user_model
from django.contrib.syndication.views import Feed
from django.utils import timezone
from django.utils.feedgenerator import Rss201rev2Feed

from blog.models import Article
from djangoblog.utils import CommonMarkdown


def _get_feed_owner(request):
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


class DjangoBlogFeed(Feed):
    feed_type = Rss201rev2Feed

    description = '大巧无工,重剑无锋.'
    title = "且听风吟 大巧无工,重剑无锋. "
    link = "/feed/"

    def _owner(self):
        return _get_feed_owner(getattr(self, 'request', None))

    def author_name(self):
        return get_user_model().objects.first().nickname

    def author_link(self):
        return get_user_model().objects.first().get_absolute_url()

    def items(self):
        owner = self._owner()
        return Article.objects.filter(
            type='a', status='p', author=owner
        ).order_by('-pub_time')[:5]

    def item_title(self, item):
        return item.title

    def item_description(self, item):
        return CommonMarkdown.get_markdown(item.body)

    def feed_copyright(self):
        now = timezone.now()
        return "Copyright© {year} 且听风吟".format(year=now.year)

    def item_link(self, item):
        return item.get_absolute_url()

    def item_guid(self, item):
        return
