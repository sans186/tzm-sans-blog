from django.contrib import admin

from blog.admin import NonSuperuserHiddenMixin


class OwnTrackLogsAdmin(NonSuperuserHiddenMixin, admin.ModelAdmin):
    pass
