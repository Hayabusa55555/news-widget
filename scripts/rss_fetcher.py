"""RSS を HTTP で取得するモジュール（標準ライブラリの urllib のみ使用）。"""

import time
import urllib.error
import urllib.request

# 取得時の User-Agent（個人情報を含まない汎用的な名前）
USER_AGENT = "Mozilla/5.0 (compatible; news-widget-bot/1.0)"
TIMEOUT_SEC = 20  # 1 リクエストのタイムアウト秒数
RETRY_COUNT = 2  # 失敗時の再試行回数
RETRY_WAIT_SEC = 3  # 再試行までの待ち秒数


def fetch_bytes(url: str) -> bytes:
    """指定 URL の内容をバイト列で取得する。失敗時は再試行する。

    Args:
        url: 取得する RSS の URL
    Returns:
        レスポンス本文（バイト列）
    Raises:
        OSError: 再試行してもすべて失敗した場合（最後の例外を送出）
    """
    request = urllib.request.Request(
        url,
        headers={"User-Agent": USER_AGENT, "Accept": "application/rss+xml, application/xml, text/xml, */*"},
    )
    last_error: Exception | None = None

    # --- 初回 + 再試行回数ぶんループ ---
    for attempt in range(RETRY_COUNT + 1):
        try:
            with urllib.request.urlopen(request, timeout=TIMEOUT_SEC) as response:
                return response.read()
        except (urllib.error.URLError, TimeoutError, OSError) as error:
            last_error = error
            if attempt < RETRY_COUNT:
                time.sleep(RETRY_WAIT_SEC)

    raise OSError(f"取得に失敗しました: {url} ({last_error})")
