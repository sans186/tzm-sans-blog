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