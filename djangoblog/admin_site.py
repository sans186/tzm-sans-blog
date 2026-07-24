from django.contrib.admin import AdminSite
from django.contrib.admin.models import LogEntry
from django.contrib.sites.admin import SiteAdmin
from django.contrib.sites.models import Site

from accounts.admin import *
from blog.admin import *
from blog.models import *
from comments.admin import *
from comments.models import *
from djangoblog.logentryadmin import LogEntryAdmin
from oauth.admin import *
from oauth.models import *
from owntracks.admin import *
from owntracks.models import *
from servermanager.admin import *
from servermanager.models import *


class DjangoBlogAdminSite(AdminSite):
    site_header = 'djangoblog administration'
    site_title = 'djangoblog site admin'

    def __init__(self, name='admin'):
        super().__init__(name)

    def has_permission(self, request):
        return request.user.is_superuser

    # def get_urls(self):
    #     urls = super().get_urls()
    #     from django.urls import path
    #     from blog.views import refresh_memcache
    #
    #     my_urls = [
    #         path('refresh/', self.admin_view(refresh_memcache), name="refresh"),
    #     ]
    #     return urls + my_urls


admin_site = DjangoBlogAdminSite(name='admin')

admin_site.register(Article, ArticlelAdmin)
admin_site.register(Category, CategoryAdmin)
admin_site.register(Tag, TagAdmin)
admin_site.register(Links, LinksAdmin)
admin_site.register(SideBar, SideBarAdmin)
admin_site.register(BlogSettings, BlogSettingsAdmin)

admin_site.register(commands, CommandsAdmin)
admin_site.register(EmailSendLog, EmailSendLogAdmin)

admin_site.register(BlogUser, BlogUserAdmin)

admin_site.register(Comment, CommentAdmin)

admin_site.register(OAuthUser, OAuthUserAdmin)
admin_site.register(OAuthConfig, OAuthConfigAdmin)

admin_site.register(OwnTrackLog, OwnTrackLogsAdmin)

admin_site.register(Album, AlbumAdmin)
admin_site.register(Photo, PhotoAdmin)
admin_site.register(Song, SongAdmin)

admin_site.register(Site, SiteAdmin)

admin_site.register(LogEntry, LogEntryAdmin)

# [PHASE4] 背景图片 + 默认封面 + 地图标记
admin_site.register(BackgroundImage, BackgroundImageAdmin)
admin_site.register(DefaultCover, DefaultCoverAdmin)
admin_site.register(MapMarker, MapMarkerAdmin)

# [PHASE5] 桌宠状态
admin_site.register(PetState, PetStateAdmin)

# [2.0 Batch 3] 动画 + 电影
admin_site.register(Anime, AnimeAdmin)
admin_site.register(Movie, MovieAdmin)

# [2.0 Batch 4] 人物 + 艺术画
admin_site.register(Person, PersonAdmin)
admin_site.register(Art, ArtAdmin)

# [2.0 Batch 5] 天气背景 + 音乐卡片背景
admin_site.register(WeatherBackground, WeatherBackgroundAdmin)
admin_site.register(MusicBackground, MusicBackgroundAdmin)

admin_site.register(GuestbookMessage, GuestbookMessageAdmin)
