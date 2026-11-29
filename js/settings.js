/**
 * 媒体設定ダイアログの描画とイベント処理を行うモジュール。
 */

/**
 * 媒体ごとのチェックボックスを描画する。
 * @param {HTMLElement} listEl チェックボックスを入れる要素（fieldset）
 * @param {Array<{id: string, name: string}>} sources 媒体一覧
 * @param {Set<string>} disabled 無効にした媒体 ID
 */
function renderCheckboxes(listEl, sources, disabled) {
  const legend = listEl.querySelector("legend");
  const rows = sources.map((source) => {
    const label = document.createElement("label");
    label.className = "settings__item";

    const input = document.createElement("input");
    input.type = "checkbox";
    input.value = source.id;
    input.checked = !disabled.has(source.id);

    const badge = document.createElement("span");
    badge.className = `badge badge--${source.id}`;
    badge.textContent = source.name;

    label.append(input, badge);
    return label;
  });
  listEl.replaceChildren(...(legend ? [legend] : []), ...rows);
}

/**
 * 媒体設定ダイアログを初期化する。
 * @param {object} options
 * @param {HTMLButtonElement} options.openButton ダイアログを開くボタン
 * @param {HTMLDialogElement} options.dialog ダイアログ要素
 * @param {HTMLElement} options.listEl チェックボックスを入れる要素
 * @param {HTMLButtonElement} options.allOnButton 「すべて ON」ボタン
 * @param {() => Array<{id: string, name: string}>} options.getSources 現在の媒体一覧を返す関数
 * @param {() => Set<string>} options.getDisabled 現在の無効媒体を返す関数
 * @param {(disabled: Set<string>) => void} options.onChange 設定変更時に呼ばれる関数
 */
export function setupSettings({ openButton, dialog, listEl, allOnButton, getSources, getDisabled, onChange }) {
  // --- 開くボタン：最新の状態でチェックボックスを描画して表示 ---
  openButton.addEventListener("click", () => {
    renderCheckboxes(listEl, getSources(), getDisabled());
    dialog.showModal();
  });

  // --- チェックボックスの変更：OFF の媒体を集めて通知 ---
  listEl.addEventListener("change", () => {
    const disabled = new Set(
      [...listEl.querySelectorAll("input[type=checkbox]")]
        .filter((input) => !input.checked)
        .map((input) => input.value),
    );
    onChange(disabled);
  });

  // --- 「すべて ON」：全チェックを付けて通知 ---
  allOnButton.addEventListener("click", () => {
    listEl.querySelectorAll("input[type=checkbox]").forEach((input) => { input.checked = true; });
    onChange(new Set());
  });

  // --- 背景（ダイアログ外）をタップしたら閉じる ---
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}
