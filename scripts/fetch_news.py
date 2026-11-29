"""国際・経済ニュースを RSS から取得し、news.json と feed.xml を生成する入口スクリプト。

使い方:
    python scripts/fetch_news.py

フォールバック:
    - ある媒体の取得に失敗した場合、前回の news.json にあるその媒体の記事で補う。
    - 全媒体で 1 件も取得できなかった場合は、既存ファイルを上書きせずに終了する。
"""

import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

from filters import dedupe, is_allowed, sort_newest, to_item
from rss_fetcher import fetch_bytes
from rss_parser import parse_feed
from sources import MAX_ITEMS_PER_SOURCE, MAX_ITEMS_TOTAL, SOURCES, Source
from writers import load_previous, write_json, write_rss

ROOT = Path(__file__).resolve().parent.parent  # リポジトリのルート（公開ディレクトリ）
NEWS_JSON = ROOT / "news.json"
FEED_XML = ROOT / "feed.xml"
JST = timezone(timedelta(hours=9), "JST")


def fetch_source(source: Source) -> list[dict]:
    """1 媒体ぶんの記事を取得・整形する。

    feeds の候補を先頭から試し、許可された記事が 1 件以上取れた時点で採用する。
    Raises:
        RuntimeError: すべての候補で記事が取得できなかった場合
    """
    errors = []
    for url in source.feeds:
        try:
            entries = parse_feed(fetch_bytes(url))
        except (OSError, ValueError) as error:
            errors.append(str(error))
            continue

        # --- 許可・除外フィルタを通し、出力形式に変換 ---
        items = [to_item(e, source) for e in entries if is_allowed(e, source)]
        items = sort_newest(dedupe(items))[:MAX_ITEMS_PER_SOURCE]
        if items:
            return items
        errors.append(f"有効な記事がありません: {url}")

    raise RuntimeError(" / ".join(errors))


def collect(previous: dict) -> tuple[list[dict], dict[str, str]]:
    """全媒体の記事を集める。失敗した媒体は前回データで補う。

    Returns:
        (記事リスト, 媒体 ID ごとの状態 "ok" / "fallback" / "error")
    """
    previous_items = previous.get("items", [])
    all_items: list[dict] = []
    status: dict[str, str] = {}

    for source in SOURCES:
        try:
            items = fetch_source(source)
            status[source.id] = "ok"
            print(f"[OK]   {source.name}: {len(items)} 件")
        except RuntimeError as error:
            # --- フォールバック：前回の同媒体の記事を再利用 ---
            items = [i for i in previous_items if i.get("source") == source.id]
            status[source.id] = "fallback" if items else "error"
            print(f"[FAIL] {source.name}: {error}（前回データ {len(items)} 件で補完）", file=sys.stderr)
        all_items.extend(items)

    return sort_newest(dedupe(all_items))[:MAX_ITEMS_TOTAL], status


def main() -> int:
    """取得処理全体を実行し、終了コードを返す。"""
    previous = load_previous(NEWS_JSON)
    items, status = collect(previous)

    # --- 全滅時は既存ファイルを残す ---
    if not any(state == "ok" for state in status.values()):
        print("すべての媒体で取得に失敗したため、既存ファイルを更新しません。", file=sys.stderr)
        return 0

    updated_at = datetime.now(JST).replace(microsecond=0)
    data = {
        "updated_at": updated_at.isoformat(),
        "sources": [{"id": s.id, "name": s.name} for s in SOURCES],
        "status": status,
        "items": items,
    }
    write_json(NEWS_JSON, data)
    write_rss(FEED_XML, data, updated_at)
    print(f"書き出し完了: {len(items)} 件 → {NEWS_JSON.name}, {FEED_XML.name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
