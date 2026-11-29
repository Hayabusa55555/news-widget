/**
 * 「Myニュース」のキーワード管理パネル（追加フォーム・キーワードチップ）の描画とイベント処理。
 */

import { el } from "./dom.js";
import { addKeyword, removeKeyword } from "./keywords.js";

/**
 * 登録キーワードをチップとして描画する（各チップに一致件数と削除ボタン付き）。
 * @param {HTMLElement} chipsEl チップを入れる要素
 * @param {string[]} keywords 登録キーワード
 * @param {Record<string, number>} counts キーワードごとの一致件数
 */
export function renderKeywordChips(chipsEl, keywords, counts) {
  const chips = keywords.map((word) => {
    const chip = el("li", "chip");
    chip.append(el("span", "chip__label", word), el("span", "chip__count", String(counts[word] ?? 0)));

    const remove = el("button", "chip__remove", "×");
    remove.type = "button";
    remove.dataset.removeKeyword = word;
    remove.setAttribute("aria-label", `「${word}」を削除`);
    chip.append(remove);
    return chip;
  });
  chipsEl.replaceChildren(...chips);
}

/**
 * キーワード管理パネルのイベントを設定する。
 * @param {object} options
 * @param {HTMLFormElement} options.formEl 追加フォーム
 * @param {HTMLInputElement} options.inputEl キーワード入力欄
 * @param {HTMLElement} options.chipsEl チップの親要素
 * @param {HTMLElement} options.errorEl エラーメッセージ表示先
 * @param {() => string[]} options.getKeywords 現在のキーワード一覧を返す関数
 * @param {(keywords: string[]) => void} options.onChange 一覧が変わったときに呼ばれる関数
 */
export function setupMyNewsPanel({ formEl, inputEl, chipsEl, errorEl, getKeywords, onChange }) {
  // --- 追加：入力チェックに通れば一覧へ追加 ---
  formEl.addEventListener("submit", (event) => {
    event.preventDefault();
    const { list, error } = addKeyword(getKeywords(), inputEl.value);
    errorEl.textContent = error;
    errorEl.hidden = !error;
    if (error) return;
    inputEl.value = "";
    onChange(list);
  });

  // --- 削除：チップの「×」ボタン（イベント委譲） ---
  chipsEl.addEventListener("click", (event) => {
    const button = event.target.closest("[data-remove-keyword]");
    if (!button) return;
    errorEl.hidden = true;
    onChange(removeKeyword(getKeywords(), button.dataset.removeKeyword));
  });
}
