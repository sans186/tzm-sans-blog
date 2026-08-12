from django.contrib import admin

from blog.admin import NonSuperuserHiddenMixin


class CommandsAdmin(NonSuperuserHiddenMixin, admin.ModelAdmin):
    list_display = ('title', 'command', 'describe')


class EmailSendLogAdmin(NonSuperuserHiddenMixin, admin.ModelAdmin):
    list_display = ('title', 'emailto', 'send_result', 'creation_time')
    readonly_fields = (
        'title',
        'emailto',
        'send_result',
        'creation_time',
        'content')

    def has_add_permission(self, request):
        return False
