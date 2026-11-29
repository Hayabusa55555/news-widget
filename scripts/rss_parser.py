"""RSS 2.0 / RSS 1.0 (RDF) / Atom を共通形式の辞書に変換するモジュール。"""

import html
import re
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime

# --- 名前空間 ---
NS = {
    "atom": "http://www.w3.org/2005/Atom",
    "rss1": "http://purl.org/rss/1.0/",
    "dc": "http://purl.org/dc/elements/1.1/",
}

TAG_RE = re.compile(r"<[^>]+>")  # HTML タグ除去用
SPACE_RE = re.compile(r"\s+")  # 連続空白の圧縮用


def clean_text(value: str | None) -> str:
    """HTML タグと実体参照を取り除き、空白を整えた文字列を返す。"""
    if not value:
        return ""
    text = TAG_RE.sub(" ", value)
    text = html.unescape(text)
    return SPACE_RE.sub(" ", text).strip()


def parse_date(value: str | None) -> datetime | None:
    """RFC 822 形式または ISO 8601 形式の日時文字列を UTC の datetime に変換する。

    解析できない場合は None を返す。
    """
    if not value:
        return None
    value = value.strip()

    # --- RSS 2.0 の pubDate（RFC 822）を試す ---
    try:
        parsed = parsedate_to_datetime(value)
    except (TypeError, ValueError, IndexError):
        parsed = None

    # --- Atom / dc:date（ISO 8601）を試す ---
    if parsed is None:
        try:
            parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return None

    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def _text(element: ET.Element, path: str) -> str:
    """子要素のテキストを取得する（存在しなければ空文字）。"""
    child = element.find(path, NS)
    return (child.text or "").strip() if child is not None else ""


def _parse_rss2(root: ET.Element) -> list[dict]:
    """RSS 2.0 の item 要素を共通形式に変換する。"""
    entries = []
    for item in root.iter("item"):
        source_el = item.find("source")  # Google ニュースは <source url="...">媒体名</source> を持つ
        entries.append({
            "title": clean_text(_text(item, "title")),
            "url": _text(item, "link"),
            "published": parse_date(_text(item, "pubDate") or _text(item, "dc:date")),
            "summary": clean_text(_text(item, "description")),
            "feed_source_name": (source_el.text or "").strip() if source_el is not None else "",
            "feed_source_url": source_el.get("url", "") if source_el is not None else "",
        })
    return entries


def _parse_rss1(root: ET.Element) -> list[dict]:
    """RSS 1.0 (RDF) の item 要素を共通形式に変換する。"""
    entries = []
    for item in root.findall("rss1:item", NS):
        entries.append({
            "title": clean_text(_text(item, "rss1:title")),
            "url": _text(item, "rss1:link"),
            "published": parse_date(_text(item, "dc:date")),
            "summary": clean_text(_text(item, "rss1:description")),
            "feed_source_name": "",
            "feed_source_url": "",
        })
    return entries


def _parse_atom(root: ET.Element) -> list[dict]:
    """Atom の entry 要素を共通形式に変換する。"""
    entries = []
    for entry in root.findall("atom:entry", NS):
        # Element は子要素が無いと偽と評価されるため、`or` ではなく None で判定する
        link_el = entry.find("atom:link[@rel='alternate']", NS)
        if link_el is None:
            link_el = entry.find("atom:link", NS)
        entries.append({
            "title": clean_text(_text(entry, "atom:title")),
            "url": link_el.get("href", "") if link_el is not None else "",
            "published": parse_date(_text(entry, "atom:published") or _text(entry, "atom:updated")),
            "summary": clean_text(_text(entry, "atom:summary")),
            "feed_source_name": "",
            "feed_source_url": "",
        })
    return entries


def parse_feed(data: bytes) -> list[dict]:
    """RSS / Atom のバイト列を解析し、記事辞書のリストを返す。

    Returns:
        各要素は title / url / published / summary / feed_source_name / feed_source_url を持つ辞書
    Raises:
        ValueError: XML として解析できない、または未知の形式の場合
    """
    try:
        root = ET.fromstring(data)
    except ET.ParseError as error:
        raise ValueError(f"XML の解析に失敗しました: {error}") from error

    # --- ルート要素の種類で形式を判定 ---
    tag = root.tag.lower()
    if tag == "rss":
        return _parse_rss2(root)
    if tag.endswith("}rdf"):
        return _parse_rss1(root)
    if tag == f"{{{NS['atom']}}}feed":
        return _parse_atom(root)
    raise ValueError(f"未対応のフィード形式です: {root.tag}")
