/**
 * 「Myニュース」用の登録キーワードを管理するモジュール。
 * キーワード一覧は localStorage に保存する。
 */

import { readJSON, STORAGE_KEYS, writeJSON } from "./storage.js";
import { itemSearchText, normalize } from "./text.js";

/** 初回（未保存時）に登録しておくキーワード例 */
const DEFAULT_KEYWORDS = ["AI", "半導体", "金利"];
/** 登録できるキーワードの最大数 */
const MAX_KEYWORDS = 30;
/** 1 キーワードの最大文字数 */
const MAX_KEYWORD_LENGTH = 20;

/**
 * 登録キーワードを読み込む。一度も保存していない場合は初期キーワードを返す。
 * @returns {string[]}
 */
export function loadKeywords() {
  const list = readJSON(STORAGE_KEYS.myKeywords, null);
  if (!Array.isArray(list)) return [...DEFAULT_KEYWORDS];
  return list.filter((word) => typeof word === "string" && word.trim());
}

/**
 * 登録キーワードを保存する。
 * @param {string[]} keywords
 */
export function saveKeywords(keywords) {
  writeJSON(STORAGE_KEYS.myKeywords, keywords);
}

/**
 * キーワードを追加した新しい一覧を返す（元の配列は変更しない）。
 * @param {string[]} keywords 現在の一覧
 * @param {string} input 入力された文字列
 * @returns {{list: string[], error: string}} error が空でなければ追加しなかった理由
 */
export function addKeyword(keywords, input) {
  const word = (input ?? "").trim().replace(/\s+/g, " ");

  // --- 入力チェック ---
  if (!word) return { list: keywords, error: "キーワードを入力してください。" };
  if (word.length > MAX_KEYWORD_LENGTH) {
    return { list: keywords, error: `${MAX_KEYWORD_LENGTH} 文字以内で入力してください。` };
  }
  if (keywords.some((existing) => normalize(existing) === normalize(word))) {
    return { list: keywords, error: `「${word}」は登録済みです。` };
  }
  if (keywords.length >= MAX_KEYWORDS) {
    return { list: keywords, error: `登録できるのは ${MAX_KEYWORDS} 件までです。` };
  }
  return { list: [...keywords, word], error: "" };
}

/**
 * キーワードを削除した新しい一覧を返す。
 * @param {string[]} keywords 現在の一覧
 * @param {string} word 削除するキーワード
 * @returns {string[]}
 */
export function removeKeyword(keywords, word) {
  return keywords.filter((existing) => existing !== word);
}

/**
 * 記事に一致する登録キーワードを返す（いずれか 1 つでも一致すれば Myニュースに表示）。
 * @param {object} item 記事データ
 * @param {string[]} keywords 登録キーワード
 * @returns {string[]} 一致したキーワード（一致なしなら空配列）
 */
export function matchKeywords(item, keywords) {
  const text = itemSearchText(item);
  return keywords.filter((word) => text.includes(normalize(word)));
}
