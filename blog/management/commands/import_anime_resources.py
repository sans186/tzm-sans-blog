"""
批量导入 static/anime_resources/ 下的所有动画到数据库
用法: python manage.py import_anime_resources [--dry-run] [--overwrite]
"""
import json
import os

from django.conf import settings
from django.core.files import File
from django.core.management.base import BaseCommand, CommandError

from blog.models import Anime, AnimeCharacter


class Command(BaseCommand):
    help = '批量导入 static/anime_resources/ 下的动画数据'

    def add_arguments(self, parser):
        parser.add_argument('--dry-run', action='store_true',
                            help='仅预览，不实际写入数据库')
        parser.add_argument('--overwrite', action='store_true',
                            help='覆盖已存在的动漫（默认跳过）')

    def handle(self, *args, **options):
        dry_run = options['dry_run']
        overwrite = options['overwrite']

        base_dir = os.path.join(settings.BASE_DIR, 'static', 'anime_resources')
        if not os.path.isdir(base_dir):
            raise CommandError(f'目录不存在: {base_dir}')

        stats = {'created': 0, 'skipped': 0, 'errors': 0, 'chars': 0}

        for entry in sorted(os.listdir(base_dir)):
            entry_path = os.path.join(base_dir, entry)
            if not os.path.isdir(entry_path):
                continue

            info_path = os.path.join(entry_path, 'info.json')
            if not os.path.exists(info_path):
                self.stdout.write(self.style.WARNING(f'跳过（无 info.json）: {entry}'))
                continue

            try:
                with open(info_path, 'r', encoding='utf-8') as f:
                    info = json.load(f)
            except json.JSONDecodeError as e:
                self.stdout.write(self.style.ERROR(f'JSON 解析失败: {entry} — {e}'))
                stats['errors'] += 1
                continue

            name = info.get('name', entry)
            source_dir = entry

            if Anime.objects.filter(source_dir=source_dir).exists():
                if overwrite:
                    Anime.objects.filter(source_dir=source_dir).delete()
                    self.stdout.write(f'覆盖: {name}')
                else:
                    self.stdout.write(f'跳过（已存在）: {name}')
                    stats['skipped'] += 1
                    continue

            if dry_run:
                char_count = len(info.get('characters', {}))
                self.stdout.write(f'[DRY RUN] {name} ({info.get("num", "?")}集, {char_count}角色)')
                stats['created'] += 1
                stats['chars'] += char_count
                continue

            try:
                anime = Anime(
                    name=name,
                    eps=info.get('num', ''),
                    air_date=info.get('time', ''),
                    description=info.get('description', ''),
                    source_dir=source_dir,
                )

                for ext in ['.jpg', '.jpeg', '.png', '.webp']:
                    cover_path = os.path.join(entry_path, f'cover{ext}')
                    if os.path.exists(cover_path):
                        safe_name = name.replace('/', '_').replace('\\', '_')
                        with open(cover_path, 'rb') as cf:
                            anime.cover.save(f'{safe_name}_cover{ext}', File(cf), save=False)
                        break
                else:
                    self.stdout.write(self.style.WARNING(f'无封面: {name}'))

                anime.save()

                characters = info.get('characters', {})
                char_order = 0
                for key in sorted(characters.keys(),
                                  key=lambda k: int(k) if k.isdigit() else float('inf')):
                    char_data = characters[key]
                    char_name = char_data.get('name', '')
                    char = AnimeCharacter(
                        anime=anime,
                        name=char_name,
                        cv_info=char_data.get('cv_info', ''),
                        order=char_order,
                    )
                    for ext in ['.jpg', '.jpeg', '.png', '.webp']:
                        char_img = os.path.join(entry_path, f'{char_name}{ext}')
                        if os.path.exists(char_img):
                            safe_char = char_name.replace('/', '_').replace('\\', '_')
                            with open(char_img, 'rb') as cf:
                                char.image.save(f'{safe_char}{ext}', File(cf), save=False)
                            break
                    char.save()
                    char_order += 1
                    stats['chars'] += 1

                stats['created'] += 1
                self.stdout.write(self.style.SUCCESS(f'OK: {name} ({char_order}角色)'))

            except Exception as e:
                self.stdout.write(self.style.ERROR(f'导入失败: {name} — {e}'))
                stats['errors'] += 1

        self.stdout.write('\n' + '=' * 50)
        self.stdout.write(f'新建: {stats["created"]}  跳过: {stats["skipped"]}  '
                          f'角色: {stats["chars"]}  错误: {stats["errors"]}')
        if dry_run:
            self.stdout.write(self.style.WARNING('DRY RUN — 未实际写入'))
