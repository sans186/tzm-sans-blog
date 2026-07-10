"""NeteaseCloudMusicApi 服务层 — 封装 NCM API 调用"""
import logging
import requests

logger = logging.getLogger(__name__)

NCM_API_BASE = "http://localhost:3000"
REQUEST_TIMEOUT = 8  # seconds


def _is_available():
    """检测 NCM API 是否可达"""
    try:
        r = requests.get(f"{NCM_API_BASE}/search", params={"keywords": "test", "limit": 1},
                         timeout=REQUEST_TIMEOUT)
        return r.status_code == 200
    except requests.RequestException:
        return False


def search_songs(keyword: str, limit: int = 10) -> list[dict]:
    """搜索网易云歌曲，返回候选列表

    Returns: [{"ncm_id": int, "name": str, "artist": str, "album": str, "cover": str, "duration": int}, ...]
    """
    if not keyword.strip():
        return []
    try:
        r = requests.get(f"{NCM_API_BASE}/search", params={"keywords": keyword, "limit": limit},
                         timeout=REQUEST_TIMEOUT)
        r.raise_for_status()
        data = r.json()
        songs = data.get("result", {}).get("songs", [])
        results = []
        for s in songs:
            artists = "/".join(ar.get("name", "") for ar in s.get("ar", []))
            album_info = s.get("al", {})
            results.append({
                "ncm_id": s["id"],
                "name": s.get("name", ""),
                "artist": artists,
                "album": album_info.get("name", ""),
                "cover": album_info.get("picUrl", ""),
                "duration": int(s.get("dt", 0) / 1000),
            })
        return results
    except requests.RequestException as e:
        logger.warning(f"NCM search failed: {e}")
        return []


def get_song_detail(ncm_id: int) -> dict | None:
    """获取单首歌曲详情"""
    try:
        r = requests.get(f"{NCM_API_BASE}/song/detail", params={"ids": str(ncm_id)},
                         timeout=REQUEST_TIMEOUT)
        r.raise_for_status()
        data = r.json()
        songs = data.get("songs", [])
        if not songs:
            return None
        s = songs[0]
        artists = "/".join(ar.get("name", "") for ar in s.get("ar", []))
        album_info = s.get("al", {})
        return {
            "ncm_id": s["id"],
            "name": s.get("name", ""),
            "artist": artists,
            "album": album_info.get("name", ""),
            "cover": album_info.get("picUrl", ""),
            "duration": int(s.get("dt", 0) / 1000),
        }
    except requests.RequestException as e:
        logger.warning(f"NCM detail fetch failed: {e}")
        return None


def get_lyric(ncm_id: int) -> dict:
    """获取 LRC 歌词

    Returns: {"lrc": str, "tlyric": str}
    """
    try:
        r = requests.get(f"{NCM_API_BASE}/lyric", params={"id": ncm_id},
                         timeout=REQUEST_TIMEOUT)
        r.raise_for_status()
        data = r.json()
        return {
            "lrc": data.get("lrc", {}).get("lyric", "") or "",
            "tlyric": data.get("tlyric", {}).get("lyric", "") or "",
        }
    except requests.RequestException as e:
        logger.warning(f"NCM lyric fetch failed: {e}")
        return {"lrc": "", "tlyric": ""}