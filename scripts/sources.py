"""媒体（ニュースソース）の定義モジュール。

ここに載っている媒体だけを取得対象とする「許可媒体リスト方式」。
媒体を追加・変更する場合はこのファイルだけを編集する。
"""

from dataclasses import dataclass, field
from urllib.parse import quote


# Google ニュース検索 RSS のベース URL（日本語・日本向け）
GOOGLE_NEWS_SEARCH = "https://news.google.com/rss/search?q={query}&hl=ja&gl=JP&ceid=JP:ja"


def google_news_url(query: str) -> str:
    """Google ニュース検索 RSS の URL を組み立てる。

    Args:
        query: 検索クエリ（例: "site:asahi.com 国際"）
    Returns:
        URL エンコード済みの RSS URL
    """
    return GOOGLE_NEWS_SEARCH.format(query=quote(query))


@dataclass(frozen=True)
class Source:
    """1 つの媒体の設定を表す。

    Attributes:
        id: 媒体 ID（画面の設定・バッジ色の識別に使う）
        name: 表示用の媒体名
        feeds: RSS URL の候補。先頭から順に試し、有効な記事が取れた最初の 1 つを使う
               （公式 RSS → Google ニュース検索 RSS の順に並べ、後者を予備とする）
        domains: 許可するドメイン（記事 URL / Google ニュースの配信元 URL と照合）
        aliases: タイトル末尾の「 - 媒体名」除去に使う別名
    """

    id: str
    name: str
    feeds: tuple[str, ...]
    domains: tuple[str, ...]
    aliases: tuple[str, ...] = field(default_factory=tuple)


# 国際・経済ニュースに絞るための共通キーワード（Google ニュース検索用）
WORLD_TERMS = "国際 OR 世界 OR 米国 OR 中国 OR 欧州 OR 中東 OR ウクライナ OR 為替"

# --- 取得対象の媒体一覧（画面の表示順もこの順） ---
SOURCES: tuple[Source, ...] = (
    Source(
        id="nikkei",
        name="日本経済新聞",
        feeds=(google_news_url("site:nikkei.com 国際 OR 世界経済 OR 米国 OR 中国 OR 欧州 when:2d"),),
        domains=("nikkei.com",),
        aliases=("日本経済新聞", "日経"),
    ),
    Source(
        id="nhk",
        name="NHK",
        feeds=(
            "https://news.web.nhk/n-data/conf/na/rss/cat6.xml",  # NHK 公式 RSS（国際）
            google_news_url(f"site:news.web.nhk {WORLD_TERMS} when:2d"),  # 予備
        ),
        domains=("news.web.nhk", "nhk.or.jp"),
        aliases=("NHK", "NHKニュース"),
    ),
    Source(
        id="asahi",
        name="朝日新聞",
        feeds=(
            "https://www.asahi.com/rss/asahi/international.rdf",  # 朝日新聞 公式 RSS（国際）
            google_news_url(f"site:asahi.com {WORLD_TERMS} when:2d"),  # 予備
        ),
        domains=("asahi.com",),
        aliases=("朝日新聞", "朝日新聞デジタル"),
    ),
    Source(
        id="mainichi",
        name="毎日新聞",
        feeds=(google_news_url(f"site:mainichi.jp {WORLD_TERMS} when:2d"),),
        domains=("mainichi.jp",),
        aliases=("毎日新聞",),
    ),
    Source(
        id="yomiuri",
        name="読売新聞",
        # 読売は URL に /world/・/economy/ のカテゴリが入るためパス指定で絞り込む
        feeds=(
            google_news_url("site:yomiuri.co.jp/world OR site:yomiuri.co.jp/economy when:2d"),
            google_news_url("site:yomiuri.co.jp 国際 when:2d"),  # 予備
        ),
        domains=("yomiuri.co.jp",),
        aliases=("読売新聞", "読売新聞オンライン"),
    ),
)


# --- 出力件数・鮮度の設定 ---
MAX_ITEMS_TOTAL = 50  # news.json / feed.xml に書き出す最大件数
MAX_ITEMS_PER_SOURCE = 12  # 1 媒体あたりの最大件数（特定媒体への偏りを防ぐ）
MAX_AGE_DAYS = 3  # これより古い記事は除外（更新が止まった RSS を検知する役割も兼ねる）
SUMMARY_MAX_CHARS = 80  # 抜粋の最大文字数（著作権配慮のため短く）

# --- 公開サイト情報（feed.xml のチャンネル情報に使う） ---
SITE_URL = "https://hayabusa55555.github.io/news-widget/"
SITE_TITLE = "国際・経済ニュース一覧"
SITE_DESCRIPTION = "日経・NHK・朝日・毎日・読売の国際・経済ニュースの見出し一覧"
