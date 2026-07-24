import logging

from django import forms
from django.utils.translation import gettext_lazy as _
from haystack.forms import SearchForm

from .models import GuestbookMessage, Photo

logger = logging.getLogger(__name__)


class BlogSearchForm(SearchForm):
    querydata = forms.CharField(required=True)

    def search(self):
        datas = super(BlogSearchForm, self).search()
        if not self.is_valid():
            return self.no_query_found()

        if self.cleaned_data['querydata']:
            logger.info(self.cleaned_data['querydata'])
        return datas


class PhotoUploadForm(forms.ModelForm):
    """照片上传表单 — 仅限站长/管理员上传"""

    class Meta:
        model = Photo
        fields = ['image', 'caption', 'order']

    def __init__(self, *args, **kwargs):
        self._album = kwargs.pop('album', None)
        self._user = kwargs.pop('user', None)
        super().__init__(*args, **kwargs)

    def clean(self):
        cleaned_data = super().clean()
        if not self._album:
            raise forms.ValidationError(_('No album specified.'))
        return cleaned_data

    def save(self, commit=True):
        instance = super().save(commit=False)
        if not self._album:
            raise ValueError("Photo must be associated with an album.")
        instance.album = self._album
        if self._user:
            instance.uploaded_by = self._user
        if commit:
            instance.save()
        return instance


class GuestbookForm(forms.ModelForm):
    """关于页留言表单 — 需登录"""

    class Meta:
        model = GuestbookMessage
        fields = ['body']
        widgets = {
            'body': forms.Textarea(attrs={
                'rows': 3,
                'placeholder': '说点什么吧...',
            }),
        }
