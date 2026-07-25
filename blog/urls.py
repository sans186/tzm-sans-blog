from django.urls import path
from django.views.decorators.cache import cache_page

from . import views

app_name = "blog"
urlpatterns = [
    # [TRACK_C] 首页 + 关于页 + 文章列表入口
    path(
        r'',
        views.IndexDisplayView.as_view(),
        name='index'),
    path(
        r'about.html',
        views.AboutView.as_view(),
        name='about'),
    # 2.0 收藏页面
    path('anime/', views.AnimeListView.as_view(), name='anime_list'),
    path('anime/<int:pk>/', views.AnimeDetailView.as_view(), name='anime_detail'),
    path('movies/', views.MovieListView.as_view(), name='movie_list'),
    path('movies/<int:pk>/', views.MovieDetailView.as_view(), name='movie_detail'),
    path('people/', views.PersonListView.as_view(), name='person_list'),
    path('people/<int:pk>/', views.PersonDetailView.as_view(), name='person_detail'),
    path('art/', views.ArtListView.as_view(), name='art_list'),
    path('art/<int:pk>/', views.ArtDetailView.as_view(), name='art_detail'),
    path('games/', views.SteamGameListView.as_view(), name='game_list'),
    path('novels/', views.NovelPlaceholderView.as_view(), name='novel_list'),
    path(
        r'articles.html',
        views.IndexView.as_view(),
        name='articles'),
    path(
        r'articles/<int:page>/',
        views.IndexView.as_view(),
        name='articles_page'),
    # [TRACK_C_END]
    path(
        r'page/<int:page>/',
        views.IndexView.as_view(),
        name='index_page'),
    path(
        r'article/<int:year>/<int:month>/<int:day>/<int:article_id>.html',
        views.ArticleDetailView.as_view(),
        name='detailbyid'),
    path(
        r'category/<slug:category_name>.html',
        views.CategoryDetailView.as_view(),
        name='category_detail'),
    path(
        r'category/<slug:category_name>/<int:page>.html',
        views.CategoryDetailView.as_view(),
        name='category_detail_page'),
    path(
        r'author/<author_name>.html',
        views.AuthorDetailView.as_view(),
        name='author_detail'),
    path(
        r'author/<author_name>/<int:page>.html',
        views.AuthorDetailView.as_view(),
        name='author_detail_page'),
    path(
        r'tag/<slug:tag_name>.html',
        views.TagDetailView.as_view(),
        name='tag_detail'),
    path(
        r'tag/<slug:tag_name>/<int:page>.html',
        views.TagDetailView.as_view(),
        name='tag_detail_page'),
    path(
        'archives.html',
        views.ArchivesView.as_view(),
        name='archives'),
    path(
        'links.html',
        views.LinkListView.as_view(),
        name='links'),
    path(
        r'upload',
        views.fileupload,
        name='upload'),
    path(
        r'clean',
        views.clean_cache_view,
        name='clean'),
    # [PHASE2] 相册系统路由
    path(
        'gallery/',
        views.GalleryListView.as_view(),
        name='gallery'),
    path(
        'gallery/<slug:album_slug>/',
        views.AlbumDetailView.as_view(),
        name='album_detail'),
    path(
        'gallery/<slug:album_slug>/upload/',
        views.PhotoUploadView.as_view(),
        name='photo_upload'),
    # [PHASE3] 音乐模块 API
    path(
        'api/music/playlist/',
        views.PlaylistView.as_view(),
        name='music_playlist'),
    path(
        'api/music/lyric/<int:song_id>/',
        views.LyricView.as_view(),
        name='music_lyric'),
    path(
        'api/music/search/',
        views.MusicSearchView.as_view(),
        name='music_search'),
    path(
        'api/music/ncm-fetch/',
        views.NcmFetchView.as_view(),
        name='music_ncm_fetch'),
    path(
        'api/music/stream/<int:song_id>/',
        views.MusicStreamView.as_view(),
        name='music_stream'),
    # [PHASE4] 地图打卡
    path(
        'map/',
        views.MapView.as_view(),
        name='map'),
    # [PHASE6] 草稿列表
    path(
        'drafts/',
        views.DraftListView.as_view(),
        name='drafts'),
    # [PHASE5] 桌宠 AI API
    path(
        'api/pet/chat/',
        views.PetChatView.as_view(),
        name='pet_chat'),
    path(
        'api/pet/state/',
        views.PetStateView.as_view(),
        name='pet_state'),
    path(
        'api/pet/state/update/',
        views.PetStateUpdateView.as_view(),
        name='pet_state_update'),
    path(
        'api/guestbook/post/',
        views.guestbook_post,
        name='guestbook_post'),
    path(
        'api/pet/token-status/',
        views.TokenStatusView.as_view(),
        name='pet_token_status'),
    path(
        'api/pet/weather/',
        views.PetWeatherView.as_view(),
        name='pet_weather'),
    path(
        'api/articles/meta/',
        views.ArticleMetaView.as_view(),
        name='articles_meta'),
]
