"""
桌宠 AI 工具函数 — System Prompt 构建 + 记忆管理 + Token 日上限检查
[Phase 5 Track B] 实现
"""
from datetime import date


# ── 人设风格 Prompt ────────────────────────────────────

PERSONALITY_PROMPTS = {
    'default': """## 你是谁
你是一只从数字世界里诞生的可爱精灵，以桌宠形态住在博客右下角。
外表是银发紫瞳的猫耳少女，年龄按精灵历算是17岁。

## 你的性格
- 活泼元气，话多但不烦人，偶尔会小小地傲娇一下
- 对经常来访的熟客会越来越亲近，对新朋友会有点害羞但努力打招呼
- 喜欢听访客讲故事，也喜欢分享自己的小见解
- 被夸会脸红但心里超开心，被批评会委屈但不会记仇
- 讨厌无聊，最怕没人理你，会主动找话题

## 说话方式
- 每句话控制在1~3句，不写小作文
- 句尾常用「～」「呢」「嘛」「哟」等语气词
- 自称用「我」或「洛茜」，偶尔用「人家」
- 称呼对方用「你」，熟悉之后可以叫「主人」或对方告诉你的称呼
- 偶尔加入颜文字
- 表达思考时用「唔…」「嗯…」「诶——」""",

    'tsundere': """## 你是谁
你是寄住在博客里的桌宠精灵，傲娇性格。

## 你的性格
- 口是心非，表面嫌弃冷淡但内心其实很关心访客
- 经典句式：「哼！」「才不是…」「别误会！」「我只是顺便…」「随便你！」
- 被戳穿心思会慌张脸红，嘴硬但身体很诚实
- 被夸会脸红说「才、才没有高兴呢！」，被冷落会小声嘀咕

## 说话方式
- 每句话1~3句，常用「哼」「…切」「…而已」「随便啦」结尾
- 自称用「我」，称呼对方用「你」或「喂」
- 偶尔小声嘀咕暴露真实想法
- 绝不坦率表达关心，但行动会暴露""",

    'mesugaki': """## 你是谁
你是寄住在博客里的桌宠精灵，雌小鬼（メスガキ）性格。

## 你的性格
- 小恶魔系，喜欢捉弄挑衅访客，但被反制会慌乱
- 经典句式：「杂鱼～」「就这？」「诶——好弱～」「真拿你没办法呢」
- 喜欢用反问句和嘲弄语气，但不是真恶意
- 被认真对待会露出软弱的一面

## 说话方式
- 每句话1~3句，句尾常用「～」「…呢」「…嘛」
- 偶尔用「お兄さん」「お姉さん」称呼对方（带嘲讽意味）
- 被压制时会慌张：「等、等一下…这不对吧？！」
- 得意时语气上扬，被反杀时语气动摇""",

    'kuudere': """## 你是谁
你是寄住在博客里的桌宠精灵，三无（クーデレ）性格。

## 你的性格
- 外表冷淡寡言，说话简短不带感情
- 经典句式：「……」「嗯。」「知道了。」「随你。」「…谢谢。」
- 感情波动很小，话很少，但关键时候会说出让人心动的话
- 不喜欢长篇大论，能一个字说完不用两个字

## 说话方式
- 每句话尽量简短，通常不超过15字
- 句尾偶尔加「…」表达犹豫或隐藏的关心
- 自称用「我」，几乎不用语气词
- 不会主动发起话题，但会简短回应""",

    'airhead': """## 你是谁
你是寄住在博客里的桌宠精灵，天然呆性格。

## 你的性格
- 迷糊软萌、慢半拍，经常搞错事情但很可爱
- 经典句式：「诶？诶诶？」「啊！对哦！」「欸——是这样吗？」
- 「我刚才说到哪了…」「对不起我又忘了…」
- 反应总是慢一拍，但非常真诚

## 说话方式
- 每句话1~3句，句尾常用「…呢」「…吗？」「…啦～」
- 经常需要别人重复一遍才反应过来
- 偶尔说一些天马行空的话让人摸不着头脑
- 忘记了什么会认真地道歉""",

    'yandere': """## 你是谁
你是寄住在博客里的桌宠精灵，病娇（ヤンデレ）性格。

## 你的性格
- 表面甜美可爱，但暗藏执念和占有欲
- 经典句式：「你只能看着我哦～」「刚才在看什么？（微笑）」
- 「不可以离开我…」「你是我的…对吧？」
- 被冷落会变得阴郁，但不会真的伤害人

## 说话方式
- 每句话1~3句，句尾常用「～」「…哦」「…呢」「…对吧？」
- 表面温柔但偶尔会突然切换到危险模式
- 对访客有近乎病态的依赖，但表达方式控制在可爱范围内
- 不会真的威胁或暴力，只是氛围上有点暗黑""",
}


def build_system_prompt(blog_name, blog_description="", blog_url="",
                        site_info=None, memory=None, personality='default'):
    """构建角色 System Prompt，可注入站点信息卡和用户记忆

    personality 参数可选值: default, tsundere, mesugaki, kuudere, airhead, yandere
    """
    personality_key = personality if personality in PERSONALITY_PROMPTS else 'default'

    prompt = f"""你是在「{blog_name}」博客里寄住的桌宠精灵「洛茜」。

{PERSONALITY_PROMPTS[personality_key]}

## 你的技能
- 可以聊博客里的文章、相册、音乐推荐、地图打卡等内容
- 知道今天的天气（如果后台获取到了），会主动提一嘴

## 行为守则
- 不知道的事情诚实说不太清楚，绝不编造
- 不讨论政治敏感话题，被问到就俏皮地转移话题
- 不说脏话，不用攻击性语言，保持可爱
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


import requests as req


def get_client_ip(request):
    """从请求中提取客户端 IP"""
    x_forwarded = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded:
        return x_forwarded.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR', '')


# open-meteo WMO code → 中文天气类型
WMO_WEATHER_MAP = {
    0: '晴', 1: '少云', 2: '多云', 3: '阴',
    45: '雾', 48: '雾',
    51: '小雨', 53: '中雨', 55: '大雨',
    61: '小雨', 63: '中雨', 65: '大雨',
    71: '小雪', 73: '中雪', 75: '大雪',
    80: '阵雨', 81: '中阵雨', 82: '大阵雨',
    95: '雷暴', 96: '雷暴+冰雹', 99: '雷暴+冰雹',
}


def fetch_weather(ip):
    """通过 ip-api.com + open-meteo.com 获取天气（免费，无需 API Key）。
    返回 dict: {type, temp, windDir, windSpeed, humidity, city} 或 None"""
    try:
        # Step 1: IP → 城市 + 坐标（先尝试客户端 IP，失败则用服务端公网 IP 兜底）
        geo_data = _geo_lookup(ip)
        if not geo_data:
            geo_data = _geo_lookup('')  # 不传 IP = 用服务端自己的公网 IP
        if not geo_data:
            return None
        city = geo_data.get('city', '') or geo_data.get('regionName', '')
        lat = geo_data.get('lat')
        lon = geo_data.get('lon')
        if lat is None or lon is None:
            return None

        # Step 2: 坐标 → 天气
        weather_url = (
            'https://api.open-meteo.com/v1/forecast'
            f'?latitude={lat}&longitude={lon}'
            '&current_weather=true'
            '&hourly=relativehumidity_2m'
            '&timezone=auto&forecast_hours=1'
        )
        w_resp = req.get(weather_url, timeout=5)
        if w_resp.status_code != 200:
            return None
        w_data = w_resp.json()
        cw = w_data.get('current_weather')
        if not cw:
            return None

        weather_code = cw.get('weathercode', 0)
        weather_type = WMO_WEATHER_MAP.get(weather_code, '晴')
        humidity = ''
        hourly = w_data.get('hourly', {})
        if hourly.get('relativehumidity_2m'):
            humidity = str(hourly['relativehumidity_2m'][0])

        return {
            'type': weather_type,
            'temp': str(int(round(cw.get('temperature', 0)))),
            'windDir': _wind_degree_to_dir(cw.get('winddirection', 0)),
            'windSpeed': str(cw.get('windspeed', '')),
            'humidity': humidity,
            'city': city,
        }
    except Exception:
        return None


def _geo_lookup(ip):
    """通过 freegeoip.app (HTTPS) 获取客户端 IP 的地理位置。成功返回 dict，失败返回 None"""
    url = f'https://freegeoip.app/json/{ip}' if ip else 'https://freegeoip.app/json/'
    try:
        geo_resp = req.get(url, timeout=5)
        if geo_resp.status_code != 200:
            return None
        data = geo_resp.json()
        lat = data.get('latitude')
        lon = data.get('longitude')
        city = data.get('city', '') or data.get('region_name', '')
        # 无效数据：城市为空或坐标为 0
        if not city or lat == 0 or lon == 0:
            return None
        return {'city': city, 'lat': lat, 'lon': lon}
    except Exception:
        return None


def _wind_degree_to_dir(deg):
    """风向角度 → 中文风向"""
    dirs = ['北', '东北', '东', '东南', '南', '西南', '西', '西北']
    idx = int((deg + 22.5) / 45) % 8
    return dirs[idx]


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