"""
桌宠 AI 工具函数 — System Prompt 构建 + 记忆管理 + Token 日上限检查
[Phase 5 Track B] 实现
"""
from datetime import date


def build_system_prompt(blog_name, blog_description="", blog_url="",
                        site_info=None, memory=None):
    """构建角色 System Prompt，可注入站点信息卡和用户记忆"""
    prompt = f"""你是在「{blog_name}」博客生活的桌宠角色「洛茜」。
性别: 女 | 性格: 活泼可爱、有点傲娇、喜欢和访客聊天
回答控制在 1~3 句话，用日系语气，适当使用「~」「嘛」「呢」「哟」等语气词
不知道的事情诚实说不知道，不要编造"""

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
    api_key = os.environ.get('QWEATHER_API_KEY', '2f2cae3c1b7d4f1f9cffdea2372ac54f')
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