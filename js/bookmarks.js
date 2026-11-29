/**
 * 記事の保存（ブックマーク）を管理するモジュール。
 * news.json は毎日入れ替わるため、保存時に記事の表示用データ（見出し・媒体・日時・URL・抜粋）を
 * そのまま localStorage に控えておき、元データから消えても「保存済み」に表示できるようにする。
 */

import { readJSON, STORAGE_KEYS, writeJSON } from "./storage.js";

/** 保存できる最大件数（超えたら古い保存から削除） */
const MAX_BOOKMARKS = 200;

/**
 * 保存済み記事の一覧を読み込む。
 * @returns {Array<object>} 各要素は記事データ + saved_at（保存日時）
 */
export function loadBookmarks() {
  const list = readJSON(STORAGE_KEYS.bookmarks, []);
  return Array.isArray(list) ? list.filter((b) => b && b.id && b.url) : [];
}

/**
 * 保存済み記事の一覧を保存する。
 * @param {Array<object>} bookmarks
 */
export function saveBookmarks(bookmarks) {
  writeJSON(STORAGE_KEYS.bookmarks, bookmarks);
}

/**
 * 保存済みの記事 ID の集合を返す（カードの保存ボタン表示用）。
 * @param {Array<object>} bookmarks
 * @returns {Set<string>}
 */
export function bookmarkIds(bookmarks) {
  return new Set(bookmarks.map((b) => b.id));
}

/**
 * 記事の保存／保存解除を切り替えた新しい一覧を返す（元の配列は変更しない）。
 * @param {Array<object>} bookmarks 現在の一覧
 * @param {object} item 対象の記事データ
 * @returns {Array<object>}
 */
export function toggleBookmark(bookmarks, item) {
  // --- 保存済みなら解除 ---
  if (bookmarks.some((b) => b.id === item.id)) {
    return bookmarks.filter((b) => b.id !== item.id);
  }

  // --- 未保存なら表示に必要な項目だけを控えて先頭に追加 ---
  const entry = {
    id: item.id,
    source: item.source,
    source_name: item.source_name,
    title: item.title,
    url: item.url,
    published: item.published,
    summary: item.summary ?? "",
    saved_at: new Date().toISOString(),
  };
  return [entry, ...bookmarks].slice(0, MAX_BOOKMARKS);
}

/**
 * 保存済み記事を保存日時の新しい順に並べて返す。
 * @param {Array<object>} bookmarks
 * @returns {Array<object>}
 */
export function sortBookmarks(bookmarks) {
  return [...bookmarks].sort((a, b) => (b.saved_at ?? "").localeCompare(a.saved_at ?? ""));
}
