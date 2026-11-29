/**
 * 記事カード（1 件ぶんの li 要素）を作るモジュール。
 * 外部データは必ず textContent で挿入し、innerHTML は使わない（XSS 対策）。
 */

import { el } from "./dom.js";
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
 * 媒体バッジ・公開日時（注目ビューでは順位も）の行を作る。
 * @param {object} item 記事データ
 * @param {number} [rank] 注目記事の順位
 * @returns {HTMLElement}
 */
function createMeta(item, rank) {
  const meta = el("div", "news-card__meta");
  if (rank) meta.append(el("span", "rank", String(rank)));
  meta.append(el("span", `badge badge--${item.source}`, item.source_name));
  const time = el("time", "news-card__time", formatRelative(item.published));
  time.dateTime = item.published;
  time.title = formatDateTime(item.published);
  meta.append(time);
  return meta;
}

/**
 * 付加情報のタグ行（「他2媒体も報道」「#AI」など）を作る。表示するものが無ければ null。
 * @param {string[]} [related] 同じ話題を報じている他媒体名
 * @param {string[]} [matched] 一致した Myニュースのキーワード
 * @returns {HTMLElement|null}
 */
function createTags(related, matched) {
  const tags = [];
  if (related?.length) {
    const tag = el("span", "tag tag--related", `他${related.length}媒体も報道`);
    tag.title = related.join("・");
    tags.push(tag);
  }
  for (const word of matched ?? []) tags.push(el("span", "tag", `#${word}`));
  if (tags.length === 0) return null;

  const row = el("div", "news-card__tags");
  row.append(...tags);
  return row;
}

/**
 * 保存（ブックマーク）ボタンを作る。押下処理は一覧側でまとめて受け取る（イベント委譲）。
 * @param {string} id 記事 ID
 * @param {boolean} saved 保存済みか
 * @returns {HTMLButtonElement}
 */
function createSaveButton(id, saved) {
  const button = el("button", "save-button", saved ? "★" : "☆");
  button.type = "button";
  button.dataset.saveId = id;
  button.setAttribute("aria-pressed", String(saved));
  button.setAttribute("aria-label", saved ? "保存を解除" : "保存");
  button.title = saved ? "保存を解除" : "保存";
  return button;
}

/**
 * 記事カードを作る。
 * @param {{item: object, rank?: number, related?: string[], matched?: string[]}} entry 表示エントリー
 * @param {boolean} saved 保存済みか
 * @returns {HTMLLIElement}
 */
export function createCard({ item, rank, related, matched }, saved) {
  const li = el("li", rank ? "news-card news-card--featured" : "news-card");

  // --- カード本体（全体が元記事へのリンク） ---
  const link = el("a", "news-card__link");
  link.href = isSafeUrl(item.url) ? item.url : "#";
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.append(createMeta(item, rank), el("h2", "news-card__title", item.title));
  if (item.summary) link.append(el("p", "news-card__summary", item.summary));
  const tags = createTags(related, matched);
  if (tags) link.append(tags);

  // --- 保存ボタン（リンクの外に置き、押してもページ移動しないようにする） ---
  li.append(link, createSaveButton(item.id, saved));
  return li;
}
