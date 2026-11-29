"""記事の整形・除外フィルタ・重複排除・並べ替えを行うモジュール。"""

import hashlib
import re
import unicodedata
from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse

from sources import MAX_AGE_DAYS, SUMMARY_MAX_CHARS, Source

# --- スポーツ紙・ゴシップ系の除外キーワード（タイトル・媒体名に含まれたら除外） ---
BLOCK_KEYWORDS = (
    "スポーツ", "スポニチ", "日刊スポーツ", "サンスポ", "サンケイスポーツ", "報知",
    "デイリー", "東スポ", "東京スポーツ", "中日スポーツ", "ゴシップ", "芸能",
    "女性自身", "週刊女性", "女性セブン", "FRIDAY", "フライデー",
)

# --- 国際・経済ニュース以外の記事を弾くキーワード（PR 配信・芸能転載・競技結果・一覧ページ等） ---
OFF_TOPIC_KEYWORDS = (
    "プレスリリース", "PR TIMES", "オリコンニュース", "記事一覧", "ニュースサイト",
    "地域ニュース", "写真特集", "点字毎日", "ランキング", "ページ目", "CROSSWORD", "ファンド",
    "世界選手権", "W杯", "GPファイナル", "ラグビー", "サッカー", "野球", "ボクシング", "NHK杯",
)

MIN_TITLE_CHARS = 12  # これより短いタイトルはセクションページ等とみなして除外
# 地方版記事（毎日新聞などの末尾「／広島」形式。NFKC 後は「/広島」になる）
LOCAL_EDITION_RE = re.compile(r"/\s*[^\s/]{2,4}$")

# --- 除外ドメイン（URL・配信元 URL に含まれたら除外） ---
BLOCK_DOMAINS = (
    "nikkansports.com", "sponichi.co.jp", "sanspo.com", "hochi.news", "daily.co.jp",
    "tokyo-sports.co.jp", "chunichi.co.jp/chuspo", "jisin.jp", "friday.kodansha.co.jp",
)

# NFKC 正規化済みのキーワード（全角・半角の揺れを吸収して比較するため事前に変換）
_BLOCK_WORDS = tuple(unicodedata.normalize("NFKC", w) for w in BLOCK_KEYWORDS + OFF_TOPIC_KEYWORDS)

PUNCT_RE = re.compile(r"[\s\W_]+", re.UNICODE)  # 正規化時に除去する記号・空白


def normalize_title(title: str) -> str:
    """重複判定用にタイトルを正規化する（全角半角統一・小文字化・記号空白除去）。"""
    text = unicodedata.normalize("NFKC", title).lower()
    return PUNCT_RE.sub("", text)


def strip_source_suffix(title: str, source: Source, feed_source_name: str) -> str:
    """タイトル末尾に付く媒体名を取り除く。

    例: 「見出し - 読売新聞」「見出し | NHKニュース | 中東 - NHKニュース」→「見出し」
    """
    names = {source.name, feed_source_name, *source.aliases} - {""}
    for name in sorted(names, key=len, reverse=True):
        # --- 「 | 媒体名」以降（カテゴリ名などを含む）をまとめて削除 ---
        position = title.find(f" | {name}")
        if position > 0:
            title = title[:position]
        # --- 末尾の「 - 媒体名」を削除 ---
        suffix = f" - {name}"
        if title.endswith(suffix):
            title = title[: -len(suffix)]
    return title.strip()


def _domain_matches(url: str, domains: tuple[str, ...]) -> bool:
    """URL のホスト名が許可ドメイン（またはそのサブドメイン）か判定する。"""
    host = (urlparse(url).hostname or "").lower()
    return any(host == d or host.endswith("." + d) for d in domains)


def _is_fresh(published: datetime | None, now: datetime) -> bool:
    """公開日時が MAX_AGE_DAYS 以内か判定する（日時不明は除外）。"""
    if published is None:
        return False
    return now - published <= timedelta(days=MAX_AGE_DAYS)


def is_allowed(entry: dict, source: Source, now: datetime | None = None) -> bool:
    """記事が許可媒体の新しい記事であり、除外対象でないかを判定する。"""
    now = now or datetime.now(timezone.utc)
    url = entry.get("url", "")
    title = entry.get("title", "")
    feed_name = entry.get("feed_source_name", "")
    feed_url = entry.get("feed_source_url", "")

    # --- 必須項目・鮮度のチェック ---
    if not title or not url.startswith(("http://", "https://")):
        return False
    if not _is_fresh(entry.get("published"), now):
        return False

    # --- 除外キーワード（タイトル・媒体名） ---
    target_text = unicodedata.normalize("NFKC", f"{title} {feed_name}")
    if any(word in target_text for word in _BLOCK_WORDS):
        return False

    # --- セクションページ・地方版の除外（媒体名を除いたタイトルで判定） ---
    bare_title = unicodedata.normalize("NFKC", strip_source_suffix(title, source, feed_name))
    if len(bare_title) < MIN_TITLE_CHARS or LOCAL_EDITION_RE.search(bare_title):
        return False

    # --- 除外ドメイン ---
    joined_urls = f"{url} {feed_url}".lower()
    if any(domain in joined_urls for domain in BLOCK_DOMAINS):
        return False

    # --- 許可媒体チェック：Google ニュースは配信元 URL、公式 RSS は記事 URL で照合 ---
    check_url = feed_url or url
    return _domain_matches(check_url, source.domains)


def shorten(text: str, limit: int = SUMMARY_MAX_CHARS) -> str:
    """抜粋を指定文字数以内に切り詰める（超えた場合は末尾に「…」）。"""
    if len(text) <= limit:
        return text
    return text[: limit - 1].rstrip() + "…"


def _make_summary(entry: dict, title: str) -> str:
    """公式 RSS の概要から短い抜粋を作る。

    Google ニュースの概要は見出しと媒体名の繰り返しなので使わない。
    """
    summary = entry.get("summary", "")
    if entry.get("feed_source_url") or not summary or summary.startswith(title):
        return ""
    return shorten(summary)


def to_item(entry: dict, source: Source) -> dict:
    """解析済みの記事辞書を news.json 用の出力形式に変換する。"""
    title = strip_source_suffix(entry["title"], source, entry.get("feed_source_name", ""))
    published = entry.get("published")
    return {
        "id": hashlib.sha1(entry["url"].encode("utf-8")).hexdigest()[:16],
        "source": source.id,
        "source_name": source.name,
        "title": title,
        "url": entry["url"],
        "published": published.isoformat() if published else "",
        "summary": _make_summary(entry, title),
    }


def dedupe(items: list[dict]) -> list[dict]:
    """URL または正規化タイトルが同じ記事を除外する（先に出た記事を残す）。"""
    seen_urls: set[str] = set()
    seen_titles: set[str] = set()
    result = []
    for item in items:
        key_title = normalize_title(item["title"])
        if item["url"] in seen_urls or key_title in seen_titles:
            continue
        seen_urls.add(item["url"])
        seen_titles.add(key_title)
        result.append(item)
    return result


def sort_newest(items: list[dict]) -> list[dict]:
    """公開日時の新しい順に並べる（日時不明の記事は末尾）。

    published はすべて UTC の ISO 8601 文字列なので、文字列比較で時系列順になる。
    """
    return sorted(items, key=lambda item: item.get("published") or "", reverse=True)
