import logging
import time

from django.contrib.auth import get_user_model
from ipware import get_client_ip
from user_agents import parse

from blog.documents import ELASTICSEARCH_ENABLED, ElaspedTimeDocumentManager

logger = logging.getLogger(__name__)

User = get_user_model()


class DomainMiddleware:
    """根据请求子域名匹配用户，设置 request.blog_owner"""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        host = request.get_host().split(':')[0]
        request.blog_owner = None

        # 尝试从缓存获取
        from djangoblog.utils import cache
        cache_key = f'domain_mapping_{host}'
        user_id = cache.get(cache_key)

        if user_id:
            try:
                request.blog_owner = User.objects.get(pk=user_id)
            except User.DoesNotExist:
                pass
        else:
            # 主域名（不含子域名前缀）→ superuser
            # 子域名 → 查 DomainMapping
            from blog.models import DomainMapping
            parts = host.split('.')
            if len(parts) >= 3 and parts[0] not in ('www',):
                subdomain = parts[0]
                mapping = DomainMapping.objects.filter(
                    subdomain=subdomain, is_active=True
                ).select_related('user').first()
                if mapping:
                    request.blog_owner = mapping.user
                    cache.set(cache_key, mapping.user_id, 60 * 30)
            else:
                # 主域名 → 默认 superuser
                try:
                    request.blog_owner = User.objects.filter(
                        is_superuser=True).first()
                except Exception:
                    pass

        response = self.get_response(request)
        return response


class OnlineMiddleware(object):
    def __init__(self, get_response=None):
        self.get_response = get_response
        super().__init__()

    def __call__(self, request):
        ''' page render time '''
        start_time = time.time()
        response = self.get_response(request)
        http_user_agent = request.META.get('HTTP_USER_AGENT', '')
        ip, _ = get_client_ip(request)
        user_agent = parse(http_user_agent)
        if not response.streaming:
            try:
                cast_time = time.time() - start_time
                if ELASTICSEARCH_ENABLED:
                    time_taken = round((cast_time) * 1000, 2)
                    url = request.path
                    from django.utils import timezone
                    ElaspedTimeDocumentManager.create(
                        url=url,
                        time_taken=time_taken,
                        log_datetime=timezone.now(),
                        useragent=user_agent,
                        ip=ip)
                response.content = response.content.replace(
                    b'<!!LOAD_TIMES!!>', str.encode(str(cast_time)[:5]))
            except Exception as e:
                logger.error("Error OnlineMiddleware: %s" % e)

        return response
