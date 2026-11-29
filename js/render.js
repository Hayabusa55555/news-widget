/**
 * ニュース一覧・更新日時・件数・メッセージを描画するモジュール。
 */

import { createCard } from "./card.js";
import { formatDateTime } from "./format.js";

/**
 * 記事一覧を描画する。0 件の場合はメッセージを表示する。
 * @param {HTMLElement} listEl 一覧を入れる ul 要素
 * @param {HTMLElement} messageEl メッセージ表示用の要素
 * @param {{entries: Array<object>, empty: string}} view buildView の結果
 * @param {Set<string>} savedIds 保存済み記事 ID
 */
export function renderList(listEl, messageEl, view, savedIds) {
  listEl.replaceChildren(...view.entries.map((entry) => createCard(entry, savedIds.has(entry.item.id))));
  showMessage(messageEl, view.entries.length === 0 ? view.empty : "");
}

/**
 * 更新日時を描画する。
 * @param {HTMLElement} el 表示先
 * @param {string} iso 更新日時（ISO 8601）
 */
export function renderUpdatedAt(el, iso) {
  const text = formatDateTime(iso);
  el.textContent = text ? `${text} 更新` : "更新日時不明";
  el.title = "毎朝 7:00 頃に自動更新";
}

/**
 * 表示件数を描画する。
 * @param {HTMLElement} el 表示先
 * @param {number} count 表示中の件数
 * @param {string} label 現在のビュー名
 */
export function renderCount(el, count, label) {
  el.textContent = `${label}：${count} 件`;
}

/**
 * メッセージを表示する（空文字なら非表示）。
 * @param {HTMLElement} el 表示先
 * @param {string} text メッセージ
 */
export function showMessage(el, text) {
  el.textContent = text;
  el.hidden = !text;
}
