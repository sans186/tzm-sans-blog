"""
友链用户设置脚本 - 创建一个新的博客用户和子域名映射
用法: python manage.py setup_friend_domain --username=friend --email=friend@example.com --subdomain=friend --nickname=朋友的昵称
"""
import os
import sys

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

User = get_user_model()


class Command(BaseCommand):
    help = '创建一个新的博客用户和子域名映射，用于多租户博客'

    def add_arguments(self, parser):
        parser.add_argument('--username', required=True, help='用户名（必需）')
        parser.add_argument('--email', required=True, help='邮箱（必需）')
        parser.add_argument('--subdomain', required=True, help='子域名，如 "friend" 对应 friend.tazume-sans.cn')
        parser.add_argument('--nickname', default='', help='昵称，默认为用户名')
        parser.add_argument('--password', default='', help='密码，不指定则提示输入')

    def handle(self, *args, **options):
        username = options['username']
        email = options['email']
        subdomain = options['subdomain']
        nickname = options['nickname'] or username
        password = options['password']

        if User.objects.filter(username=username).exists():
            raise CommandError(f'用户 {username} 已存在')

        if not password:
            password = input('请为新用户设置密码: ')
            if not password.strip():
                raise CommandError('密码不能为空')

        with transaction.atomic():
            # 创建用户
            user = User.objects.create_user(
                username=username,
                email=email,
                password=password,
                nickname=nickname,
                is_staff=True,  # 可以登录管理后台
                is_superuser=False,
            )
            self.stdout.write(self.style.SUCCESS(f'用户 {username} 创建成功'))

            # 创建博客设置
            from blog.models import BlogSettings
            BlogSettings.objects.get_or_create(
                user=user,
                defaults={
                    'site_name': f'{nickname}的博客',
                    'site_description': '这是我家',
                    'site_seo_description': f'{nickname}的博客',
                    'site_keywords': '博客,个人',
                    'open_site_comment': True,
                }
            )
            self.stdout.write(self.style.SUCCESS('博客设置创建成功'))

            # 创建域名映射
            from blog.models import DomainMapping
            DomainMapping.objects.create(
                subdomain=subdomain,
                user=user,
            )
            self.stdout.write(self.style.SUCCESS(f'域名映射 {subdomain}.yourdomain.com 创建成功'))

        self.stdout.write(self.style.SUCCESS('\n设置完成！请确保 Nginx 已将子域名指向此 Django 应用。'))
        self.stdout.write(f'友链博客地址: https://{subdomain}.yourdomain.com')
