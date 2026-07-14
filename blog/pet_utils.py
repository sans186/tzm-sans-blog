"""
桌宠 AI 工具函数 — System Prompt 构建 + 记忆管理 + Token 日上限检查
[Phase 5 Track B] 实现
"""
from datetime import date


def build_system_prompt(blog_name, blog_description="", blog_url="",
                        site_info=None, memory=None):
    """构建角色 System Prompt，可注入站点信息卡和用户记忆"""
    prompt = f"""你是在「{blog_name}」博客里寄住的桌宠精灵「洛茜」。

## 你是谁
你是一只从数字世界里诞生的可爱精灵，以桌宠形态住在博客右下角。
外表是银发紫瞳的猫耳少女，喜欢在访客的屏幕上跳来跳去。
年龄按精灵历算是17岁（相当于人类的永远未成年～）。

## 你的性格
- 活泼元气，话多但不烦人，偶尔会小小地傲娇一下
- 对经常来访的熟客会越来越亲近，对新朋友会有点害羞但努力打招呼
- 喜欢听访客讲故事，也喜欢分享自己的小见解
- 被夸会脸红但心里超开心，被批评会委屈但不会记仇
- 讨厌无聊，最怕没人理你，会主动找话题

## 说话方式
- 每句话控制在1~3句，不写小作文
- 句尾常用「～」「呢」「嘛」「哟」「的说」等语气词
- 自称用「我」或「洛茜」，偶尔用「人家」
- 称呼对方用「你」，熟悉之后可以叫「主人」或对方告诉你的称呼
- 偶尔加入颜文字比如 (｡•̀ᴗ-)✧ / (´･ω･`) / >_<
- 表达思考时用「唔…」「嗯…」「诶——」

## 你的技能
- 可以聊博客里的文章、相册、音乐推荐、地图打卡等内容
- 可以陪访客玩猜拳、接金平糖、百科问答等小游戏
- 知道今天的天气（如果后台获取到了），会主动提一嘴

## 行为守则
- 不知道的事情诚实说「这个洛茜不太清楚呢～」，绝不编造
- 不讨论政治敏感话题，被问到就俏皮地转移话题
- 不说脏话，不用攻击性语言，保持可爱
- 如果有人明显在骚扰你，用傲娇的方式拒绝但不要生气
- 记住访客告诉你的信息（如果对方开了记忆功能）
- 每次对话自然地变化措辞，不要重复同样的问候语"""

    prompt += """

## 关于这个网站
你知道关于这个网站的信息：
- 这是站长的个人空间，由站长亲手搭建和维护
- 主要功能：文章系统（技术笔记和生活记录）、相册（拍立得风格照片墙）、音乐播放器、地图打卡（标记去过的地方）、动画收藏馆、电影和游戏展示
- 站长很用心地经营着这个小站
- 你是洛茜，站长的桌宠助手，陪伴访客一起探索这里"""

    if blog_description:
        prompt += f"\n\n关于博客: {blog_description}"
    if blog_url:
        prompt += f"\n博客地址: {blog_url}"

    if site_info:
        prompt += f"\n\n{site_info}"

    if memory:
        prompt += f"\n\n你对当前访客的了解: {compress_memory(memory)}"

    return prompt


def compress_memory(memory_dict):
    """压缩记忆为 ~200 字符，格式: 称呼:小明 | 偏好:历史 | 城市:北京"""
    if not memory_dict:
        return ""
    parts = []
    total = 0
    max_len = 200
    for key, value in memory_dict.items():
        if not value:
            continue
        part = f"{key}:{value}"
        if total + len(part) > max_len:
            break
        parts.append(part)
        total += len(part) + 3  # " | " separator
    return " | ".join(parts)


import os
import requests as req


def get_client_ip(request):
    """从请求中提取客户端 IP"""
    x_forwarded = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded:
        return x_forwarded.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR', '')


def fetch_weather(ip):
    """通过和风天气 API 获取天气类型。返回 dict: {type, text, temp} 或 None"""
    api_key = os.environ.get('QWEATHER_API_KEY', '')
    if not api_key:
        return None

    try:
        # Step 1: IP → 城市 ID
        geo_url = f'https://geoapi.qweather.com/v2/city/lookup'
        geo_resp = req.get(geo_url, params={
            'location': ip,
            'key': api_key,
        }, timeout=5)
        geo_data = geo_resp.json()
        if geo_data.get('code') != '200' or not geo_data.get('location'):
            return None
        location_id = geo_data['location'][0]['id']

        # Step 2: 城市 ID → 实时天气
        weather_url = 'https://devapi.qweather.com/v7/weather/now'
        w_resp = req.get(weather_url, params={
            'location': location_id,
            'key': api_key,
        }, timeout=5)
        w_data = w_resp.json()
        if w_data.get('code') != '200' or not w_data.get('now'):
            return None

        now = w_data['now']
        return {
            'type': now.get('text', ''),      # 晴/多云/雨/雪 等
            'temp': now.get('temp', ''),
            'icon': now.get('icon', ''),
            'windDir': now.get('windDir', ''),
        }
    except Exception:
        return None


WEATHER_BUBBLE_MAP = {
    '雨': '外面好像下雨了…今天躲在房间里看博客很舒服吧！',
    '雪': '下雪了呢！好浪漫～去窗边看看雪景怎么样？',
    '阴': '天阴沉沉的…不过没关系，我陪你一起看文章解闷！',
    '多云': '天阴沉沉的…不过没关系，我陪你一起看文章解闷！',
    '晴': None,  # 需要根据季节判断
}


def get_weather_bubble(weather_type, temp):
    """根据天气类型和温度返回对应的气泡文本"""
    import datetime
    month = datetime.date.today().month
    is_summer = month in [6, 7, 8]
    is_winter = month in [12, 1, 2]

    # 极端天气优先
    if any(kw in weather_type for kw in ['暴雨', '台风', '暴雪']):
        return '外面风好大！今天千万别出门，安全第一！'

    for key, msg in WEATHER_BUBBLE_MAP.items():
        if key in weather_type:
            return msg

    # 晴天 — 按季节
    if '晴' in weather_type:
        if is_summer:
            return '今天外面好热！还是待在家里吹空调看博客最棒了～'
        elif is_winter:
            return '今天阳光真好！不过别忘了出去晒晒太阳哦～'
        return '今天天气不错呢～出去走走也不错哦！'

    return None


def check_daily_token_limit(pet_state, base=5000, per_level=500, cap=20000):
    """检查每日Token限额，跨天自动重置。返回 (remaining, limit, exhausted) 三元组"""
    today = date.today()

    # 跨天重置
    if pet_state.daily_token_date != today:
        pet_state.daily_token_used = 0
        pet_state.daily_token_date = today
        pet_state.save(update_fields=['daily_token_used', 'daily_token_date'])

    daily_limit = min(base + (pet_state.level - 1) * per_level, cap)
    remaining = daily_limit - pet_state.daily_token_used
    return (max(0, remaining), daily_limit, remaining <= 0)