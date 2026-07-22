import logging
from django.utils.translation import gettext_lazy as _
from django.conf import settings
from django.contrib import auth
from django.contrib.auth import REDIRECT_FIELD_NAME
from django.contrib.auth import get_user_model
from django.contrib.auth import logout
from django.contrib.auth.forms import AuthenticationForm
from django.contrib.auth.hashers import make_password
from django.db import models
from django.http import HttpResponseRedirect, HttpResponseForbidden
from django.http.request import HttpRequest
from django.http.response import HttpResponse
from django.shortcuts import get_object_or_404
from django.shortcuts import render
from django.urls import reverse
from django.utils.http import url_has_allowed_host_and_scheme
from django.views import View

from djangoblog.utils import send_email, get_sha256, get_current_site, generate_code, delete_sidebar_cache
from djangoblog.base_views import SecureFormView, LoginFormView, LogoutRedirectView
from . import utils
from .forms import RegisterForm, LoginForm, ForgetPasswordForm, ForgetPasswordCodeForm
from .models import BlogUser

logger = logging.getLogger(__name__)


# Create your views here.

class RegisterView(SecureFormView):
    """
    用户注册视图（重构版）

    使用 SecureFormView 基类，自动提供 CSRF 保护
    """
    form_class = RegisterForm
    template_name = 'account/registration_form.html'

    def form_valid(self, form):
        if form.is_valid():
            # 清理同邮箱/用户名的未激活账号，允许用户重新注册
            email = form.cleaned_data['email']
            username = form.cleaned_data['username']
            BlogUser.objects.filter(
                models.Q(email=email) | models.Q(username=username),
                is_active=False,
            ).delete()

            user = form.save(False)
            user.is_active = False
            user.source = 'Register'
            user.save(True)
            site = get_current_site().domain
            sign = get_sha256(get_sha256(settings.SECRET_KEY + str(user.id)))

            if settings.DEBUG:
                site = '127.0.0.1:8000'
                protocol = 'http'
            else:
                protocol = 'https'
            path = reverse('account:result')
            url = "{protocol}://{site}{path}?type=validation&id={id}&sign={sign}".format(
                protocol=protocol, site=site, path=path, id=user.id, sign=sign)

            content = """
                            <p>请点击下面链接验证您的邮箱</p>

                            <a href="{url}" rel="bookmark">{url}</a>

                            再次感谢您！
                            <br />
                            如果上面链接无法打开，请将此链接复制至浏览器。
                            {url}
                            """.format(url=url)
            send_email(
                emailto=[
                    user.email,
                ],
                title='验证您的电子邮箱',
                content=content)

            url = reverse('accounts:result') + \
                  '?type=register&id=' + str(user.id)
            return HttpResponseRedirect(url)
        else:
            return self.render_to_response({
                'form': form
            })


class LogoutView(LogoutRedirectView):
    """
    用户登出视图（重构版）

    使用 LogoutRedirectView 基类，自动禁用缓存
    """
    url = '/login/'

    def get(self, request, *args, **kwargs):
        logout(request)
        delete_sidebar_cache()
        # 获取响应对象并删除登录标记 cookie
        response = super(LogoutView, self).get(request, *args, **kwargs)
        response.delete_cookie('logged_user')
        return response


class LoginView(LoginFormView):
    """
    用户登录视图（重构版）

    使用 LoginFormView 基类，自动提供：
    - 敏感参数保护（password）
    - CSRF 保护
    - 禁用缓存
    """
    form_class = LoginForm
    template_name = 'account/login.html'
    success_url = '/'
    redirect_field_name = REDIRECT_FIELD_NAME

    def get_context_data(self, **kwargs):
        redirect_to = self.request.GET.get(self.redirect_field_name)
        if redirect_to is None:
            redirect_to = '/'
        kwargs['redirect_to'] = redirect_to

        return super(LoginView, self).get_context_data(**kwargs)

    def form_valid(self, form):
        form = AuthenticationForm(data=self.request.POST, request=self.request)

        if form.is_valid():
            delete_sidebar_cache()
            logger.info(self.redirect_field_name)

            auth.login(self.request, form.get_user())
            # 设置登录有效期
            if self.request.POST.get("remember"):
                self.request.session.set_expiry(settings.REMEMBER_ME_LOGIN_TTL)
                cookie_max_age = settings.REMEMBER_ME_LOGIN_TTL
            else:
                # 使用Django默认的2周
                self.request.session.set_expiry(settings.SESSION_COOKIE_AGE)
                cookie_max_age = settings.SESSION_COOKIE_AGE

            # 获取响应对象并设置登录标记 cookie
            response = super(LoginView, self).form_valid(form)
            response.set_cookie(
                'logged_user',
                'true',
                max_age=cookie_max_age,
                httponly=False,  # 允许 JavaScript 访问
                samesite='Lax'
            )
            return response
            # return HttpResponseRedirect('/')
        else:
            return self.render_to_response({
                'form': form
            })

    def get_success_url(self):

        redirect_to = self.request.POST.get(self.redirect_field_name)
        if not url_has_allowed_host_and_scheme(
                url=redirect_to, allowed_hosts=[
                    self.request.get_host()]):
            redirect_to = self.success_url
        return redirect_to


def account_result(request):
    type = request.GET.get('type')
    id = request.GET.get('id')

    user = get_object_or_404(get_user_model(), id=id)
    logger.info(type)
    if user.is_active:
        return HttpResponseRedirect('/')
    if type and type in ['register', 'validation']:
        if type == 'register':
            content = '''
    恭喜您注册成功，一封验证邮件已经发送到您的邮箱，请验证您的邮箱后登录本站。
    '''
            title = '注册成功'
        else:
            c_sign = get_sha256(get_sha256(settings.SECRET_KEY + str(user.id)))
            sign = request.GET.get('sign')
            if sign != c_sign:
                return HttpResponseForbidden()
            user.is_active = True
            user.save()
            content = '''
            恭喜您已经成功的完成邮箱验证，您现在可以使用您的账号来登录本站。
            '''
            title = '验证成功'
        return render(request, 'account/result.html', {
            'title': title,
            'content': content
        })
    else:
        return HttpResponseRedirect('/')


class ForgetPasswordView(SecureFormView):
    """
    忘记密码视图（重构版）

    使用 SecureFormView 基类，自动提供 CSRF 保护
    """
    form_class = ForgetPasswordForm
    template_name = 'account/forget_password.html'

    def form_valid(self, form):
        if form.is_valid():
            blog_user = BlogUser.objects.filter(email=form.cleaned_data.get("email")).get()
            blog_user.password = make_password(form.cleaned_data["new_password2"])
            blog_user.save()
            return HttpResponseRedirect('/login/')
        else:
            return self.render_to_response({'form': form})


class ForgetPasswordEmailCode(View):

    def post(self, request: HttpRequest):
        form = ForgetPasswordCodeForm(request.POST)
        if not form.is_valid():
            return HttpResponse("错误的邮箱")
        to_email = form.cleaned_data["email"]

        code = generate_code()
        utils.send_verify_email(to_email, code)
        utils.set_code(to_email, code)

        return HttpResponse("ok")


class ResendVerificationView(View):
    """
    重新发送验证邮件视图

    用户注册后若未收到验证邮件，可通过此视图请求重发。
    只允许对未激活的账号重发，已激活账号直接提示登录。
    """

    def get(self, request: HttpRequest):
        return render(request, 'account/resend_verification.html')

    def post(self, request: HttpRequest):
        email = request.POST.get('email', '').strip()
        if not email:
            return render(request, 'account/resend_verification.html', {
                'error': '请输入邮箱地址'
            })

        try:
            user = BlogUser.objects.get(email=email)
        except BlogUser.DoesNotExist:
            return render(request, 'account/resend_verification.html', {
                'error': '该邮箱未注册，请先注册账号'
            })

        if user.is_active:
            return render(request, 'account/resend_verification.html', {
                'success': '该账号已激活，请直接登录',
            })

        # 重新生成签名并发送邮件
        site = get_current_site().domain
        sign = get_sha256(get_sha256(settings.SECRET_KEY + str(user.id)))
        protocol = 'http' if settings.DEBUG else 'https'
        if settings.DEBUG:
            site = '127.0.0.1:8000'
        path = reverse('account:result')
        url = "{protocol}://{site}{path}?type=validation&id={id}&sign={sign}".format(
            protocol=protocol, site=site, path=path, id=user.id, sign=sign)

        content = """
                        <p>请点击下面链接验证您的邮箱</p>

                        <a href="{url}" rel="bookmark">{url}</a>

                        再次感谢您！
                        <br />
                        如果上面链接无法打开，请将此链接复制至浏览器。
                        {url}
                        """.format(url=url)
        send_email(
            emailto=[user.email],
            title='验证您的电子邮箱',
            content=content)

        return render(request, 'account/resend_verification.html', {
            'success': '验证邮件已重新发送，请检查您的邮箱（包括垃圾邮件箱）',
        })


class ProfileView(View):
    """个人中心 — 展示用户基本信息、桌宠等级、活跃数据"""
    def get(self, request):
        if not request.user.is_authenticated:
            from django.contrib.auth.views import redirect_to_login
            return redirect_to_login(request.get_full_path())

        from blog.models import Article, PetState, BlogSettings
        from comments.models import Comment
        from django.db.models import Sum

        user = request.user
        article_count = Article.objects.filter(author=user, type='a', status='p').count()
        total_views = Article.objects.filter(author=user, type='a', status='p').aggregate(
            s=Sum('views'))['s'] or 0
        total_comments = Comment.objects.filter(author=user).count()

        pet_state, _ = PetState.objects.get_or_create(user=user)
        settings = BlogSettings.objects.first()

        # Token 额度
        base = settings.daily_token_base if settings else 5000
        per_level = settings.daily_token_per_level if settings else 500
        cap = settings.daily_token_cap if settings else 20000
        daily_token_limit = min(base + (pet_state.level - 1) * per_level, cap)
        daily_token_remaining = max(0, daily_token_limit - pet_state.daily_token_used)

        # 等级和经验计算
        level = pet_state.level
        exp = pet_state.exp
        exp_current_level = 10 * (level - 1) ** 2
        exp_next_level = 10 * level ** 2
        exp_needed = exp_next_level - exp
        exp_progress = (exp - exp_current_level) / (exp_next_level - exp_current_level) * 100

        ctx = {
            'profile_user': user,
            'article_count': article_count,
            'total_views': total_views,
            'total_comments': total_comments,
            'pet_state': pet_state,
            'daily_token_limit': daily_token_limit,
            'daily_token_remaining': daily_token_remaining,
            'exp_needed': exp_needed,
            'exp_next_level': exp_next_level,
            'exp_progress': int(exp_progress),
        }
        return render(request, 'account/profile.html', ctx)
