"""news.json と feed.xml（RSS 2.0）を書き出すモジュール。"""

import json
import xml.etree.ElementTree as ET
from datetime import datetime
from email.utils import format_datetime
from pathlib import Path

from sources import SITE_DESCRIPTION, SITE_TITLE, SITE_URL

ATOM_NS = "http://www.w3.org/2005/Atom"


def load_previous(path: Path) -> dict:
    """前回出力した news.json を読み込む（存在しない・壊れている場合は空の辞書）。"""
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def write_json(path: Path, data: dict) -> None:
    """news.json を UTF-8・整形済みで書き出す。"""
    text = json.dumps(data, ensure_ascii=False, indent=2)
    path.write_text(text + "\n", encoding="utf-8", newline="\n")


def _to_rfc822(iso_text: str, fallback: datetime) -> str:
    """ISO 8601 文字列を RSS の pubDate 形式（RFC 822）に変換する。"""
    try:
        return format_datetime(datetime.fromisoformat(iso_text))
    except ValueError:
        return format_datetime(fallback)


def build_rss(data: dict, updated_at: datetime) -> ET.ElementTree:
    """news.json と同じ内容から RSS 2.0 の XML ツリーを組み立てる。"""
    ET.register_namespace("atom", ATOM_NS)
    rss = ET.Element("rss", {"version": "2.0"})
    channel = ET.SubElement(rss, "channel")

    # --- チャンネル情報 ---
    ET.SubElement(channel, "title").text = SITE_TITLE
    ET.SubElement(channel, "link").text = SITE_URL
    ET.SubElement(channel, "description").text = SITE_DESCRIPTION
    ET.SubElement(channel, "language").text = "ja"
    ET.SubElement(channel, "lastBuildDate").text = format_datetime(updated_at)
    ET.SubElement(channel, f"{{{ATOM_NS}}}link", {
        "href": SITE_URL + "feed.xml", "rel": "self", "type": "application/rss+xml",
    })

    # --- 記事ごとの item ---
    for item in data["items"]:
        node = ET.SubElement(channel, "item")
        ET.SubElement(node, "title").text = f"[{item['source_name']}] {item['title']}"
        ET.SubElement(node, "link").text = item["url"]
        ET.SubElement(node, "guid", {"isPermaLink": "false"}).text = item["id"]
        ET.SubElement(node, "pubDate").text = _to_rfc822(item["published"], updated_at)
        ET.SubElement(node, "category").text = item["source_name"]
        if item["summary"]:
            ET.SubElement(node, "description").text = item["summary"]

    tree = ET.ElementTree(rss)
    ET.indent(tree, space="  ")
    return tree


def write_rss(path: Path, data: dict, updated_at: datetime) -> None:
    """feed.xml を UTF-8 で書き出す。"""
    tree = build_rss(data, updated_at)
    with path.open("wb") as file:
        tree.write(file, encoding="utf-8", xml_declaration=True)
        file.write(b"\n")
