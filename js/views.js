/**
 * 4 つのビュー（すべて / 注目10本 / Myニュース / 保存済み）の表示内容を組み立てるモジュール。
 * 各ビューは「表示エントリー（記事 + 付加情報）の配列」と「0 件時のメッセージ」を返す。
 */

import { sortBookmarks } from "./bookmarks.js";
import { selectFeatured } from "./featured.js";
import { filterBySources, matchesAllWords, parseKeywords } from "./filter.js";
import { matchKeywords } from "./keywords.js";

/** ビューの定義（タブの表示順） */
export const VIEWS = [
  { id: "all", label: "すべて", icon: "☰" },
  { id: "featured", label: "注目10本", icon: "◎" },
  { id: "mynews", label: "Myニュース", icon: "＃" },
  { id: "saved", label: "保存済み", icon: "★" },
];

/** 注目記事の本数 */
const FEATURED_LIMIT = 10;

/**
 * ビュー ID が有効か判定する。
 * @param {string} id
 * @returns {boolean}
 */
export function isValidView(id) {
  return VIEWS.some((view) => view.id === id);
}

/**
 * 指定ビューの表示内容を組み立てる。
 * 共通ルール：検索キーワード（AND）はすべてのビューに適用。
 *             媒体 ON/OFF は「保存済み」以外に適用（自分で保存した記事は常に見られるようにする）。
 * @param {string} viewId ビュー ID
 * @param {object} state 画面の状態（items, disabled, keyword, myKeywords, bookmarks）
 * @returns {{entries: Array<{item: object, rank?: number, related?: string[], matched?: string[]}>, empty: string}}
 */
export function buildView(viewId, state) {
  const words = parseKeywords(state.keyword);
  const bySearch = (entry) => matchesAllWords(entry.item, words);
  const enabledItems = filterBySources(state.items, state.disabled);
  const searchHint = words.length ? "検索条件に合う" : "";

  switch (viewId) {
    // --- 注目10本：媒体設定を反映した記事から選定し、その中で検索 ---
    case "featured":
      return {
        entries: selectFeatured(enabledItems, FEATURED_LIMIT).filter(bySearch),
        empty: `${searchHint}注目記事はありません。`,
      };

    // --- Myニュース：登録キーワードのいずれかに一致する記事 ---
    case "mynews":
      if (state.myKeywords.length === 0) {
        return { entries: [], empty: "上の欄から気になるキーワードを追加すると、一致する記事がここに集まります。" };
      }
      return {
        entries: enabledItems
          .map((item) => ({ item, matched: matchKeywords(item, state.myKeywords) }))
          .filter((entry) => entry.matched.length > 0)
          .filter(bySearch),
        empty: `登録キーワードに${searchHint ? "一致し、検索条件に合う" : "一致する"}記事はありません。`,
      };

    // --- 保存済み：保存日時の新しい順（媒体設定は適用しない） ---
    case "saved":
      return {
        entries: sortBookmarks(state.bookmarks).map((item) => ({ item })).filter(bySearch),
        empty: words.length ? "検索条件に合う保存済み記事はありません。" : "記事の「☆」を押すと、ここに保存されます。",
      };

    // --- すべて：媒体設定 + 検索 ---
    default:
      return {
        entries: enabledItems.map((item) => ({ item })).filter(bySearch),
        empty: "条件に合うニュースはありません。",
      };
  }
}

/**
 * 全ビューの件数をまとめて数える（タブの件数表示用）。
 * @param {object} state 画面の状態
 * @returns {Record<string, number>}
 */
export function countViews(state) {
  return Object.fromEntries(VIEWS.map((view) => [view.id, buildView(view.id, state).entries.length]));
}
