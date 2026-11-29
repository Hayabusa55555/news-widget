/**
 * ニュース一覧・更新日時・件数を描画するモジュール。
 * 外部データは必ず textContent で挿入し、innerHTML は使わない（XSS 対策）。
 */

import { formatDateTime, formatRelative } from "./format.js";

/**
 * 安全なリンク先（http/https）か判定する。
 * @param {string} url
 * @returns {boolean}
 */
function isSafeUrl(url) {
  try {
    return ["http:", "https:"].includes(new URL(url).protocol);
  } catch {
    return false;
  }
}

/**
 * 指定タグの要素を作り、クラス名と文字列を設定する。
 * @param {string} tag タグ名
 * @param {string} className クラス名
 * @param {string} [text] 表示する文字列
 * @returns {HTMLElement}
 */
function createElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

/**
 * 記事 1 件ぶんのカード要素（li）を作る。
 * @param {object} item 記事データ
 * @returns {HTMLLIElement}
 */
function createCard(item) {
  const li = createElement("li", "news-card");
  const link = createElement("a", "news-card__link");
  link.href = isSafeUrl(item.url) ? item.url : "#";
  link.target = "_blank";
  link.rel = "noopener noreferrer";

  // --- 媒体バッジと公開日時 ---
  const meta = createElement("div", "news-card__meta");
  meta.append(createElement("span", `badge badge--${item.source}`, item.source_name));
  const time = createElement("time", "news-card__time", formatRelative(item.published));
  time.dateTime = item.published;
  time.title = formatDateTime(item.published);
  meta.append(time);

  // --- 見出しと抜粋 ---
  link.append(meta, createElement("h2", "news-card__title", item.title));
  if (item.summary) {
    link.append(createElement("p", "news-card__summary", item.summary));
  }

  li.append(link);
  return li;
}

/**
 * 記事一覧を描画する。0 件の場合はメッセージを表示する。
 * @param {HTMLElement} listEl 一覧を入れる ul 要素
 * @param {HTMLElement} messageEl メッセージ表示用の要素
 * @param {Array<object>} items 表示する記事
 */
export function renderList(listEl, messageEl, items) {
  listEl.replaceChildren(...items.map(createCard));
  showMessage(messageEl, items.length === 0 ? "条件に合うニュースはありません。" : "");
}

/**
 * 更新日時を描画する。
 * @param {HTMLElement} el 表示先
 * @param {string} iso 更新日時（ISO 8601）
 */
export function renderUpdatedAt(el, iso) {
  const text = formatDateTime(iso);
  el.textContent = text ? `更新：${text}（毎朝 7:00 頃に自動更新）` : "更新日時不明";
}

/**
 * 表示件数を描画する。
 * @param {HTMLElement} el 表示先
 * @param {number} shown 表示中の件数
 * @param {number} total 全件数
 */
export function renderCount(el, shown, total) {
  el.textContent = shown === total ? `${total} 件` : `${shown} / ${total} 件`;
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
