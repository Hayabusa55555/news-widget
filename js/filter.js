/**
 * 媒体設定と検索キーワードで記事を絞り込むモジュール。
 */

import { itemSearchText, normalize } from "./text.js";

/**
 * 検索キーワードを空白で区切った語の配列にする。
 * @param {string} keyword 入力されたキーワード
 * @returns {string[]} 正規化済みの検索語（空なら空配列）
 */
export function parseKeywords(keyword) {
  return normalize(keyword).split(/\s+/).filter(Boolean);
}

/**
 * 無効にした媒体の記事を除く。
 * @param {Array<object>} items 記事一覧
 * @param {Set<string>} disabledSources 無効にした媒体 ID
 * @returns {Array<object>}
 */
export function filterBySources(items, disabledSources) {
  return items.filter((item) => !disabledSources.has(item.source));
}

/**
 * すべての検索語が「見出し・抜粋・媒体名」のいずれかに含まれるか判定する（AND 検索）。
 * @param {object} item 記事データ
 * @param {string[]} words parseKeywords で分割済みの検索語
 * @returns {boolean} 検索語が空なら常に true
 */
export function matchesAllWords(item, words) {
  if (words.length === 0) return true;
  const text = itemSearchText(item);
  return words.every((word) => text.includes(word));
}
