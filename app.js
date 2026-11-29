/**
 * 画面ロジックの入口。
 * news.json を読み込み、媒体設定（localStorage）と検索キーワードで絞り込んで描画する。
 * 実際の処理は js/ 配下の各モジュールに分割している。
 */

import { loadNews } from "./js/data.js";
import { filterItems } from "./js/filter.js";
import { renderCount, renderList, renderUpdatedAt, showMessage } from "./js/render.js";
import { setupSettings } from "./js/settings.js";
import { loadDisabledSources, saveDisabledSources } from "./js/storage.js";

/** 画面の状態（読み込んだデータ・無効媒体・検索語） */
const state = {
  sources: [],
  items: [],
  disabled: loadDisabledSources(),
  keyword: "",
};

/** よく使う DOM 要素 */
const elements = {
  list: document.getElementById("news-list"),
  message: document.getElementById("message"),
  updatedAt: document.getElementById("updated-at"),
  count: document.getElementById("result-count"),
  search: document.getElementById("search-input"),
  settingsButton: document.getElementById("settings-button"),
  settingsDialog: document.getElementById("settings-dialog"),
  settingsList: document.getElementById("settings-list"),
  settingsAllOn: document.getElementById("settings-all-on"),
};

/**
 * 現在の状態で一覧を描画し直す。
 */
function refresh() {
  const shown = filterItems(state.items, state.disabled, state.keyword);
  renderList(elements.list, elements.message, shown);
  renderCount(elements.count, shown.length, state.items.length);
}

/**
 * 検索バーの入力イベントを設定する。
 * URL の ?q= で初期キーワードを指定できる（ウィジェットやショートカットからの起動用）。
 */
function setupSearch() {
  const initial = new URLSearchParams(location.search).get("q") ?? "";
  elements.search.value = initial;
  state.keyword = initial;

  elements.search.addEventListener("input", () => {
    state.keyword = elements.search.value;
    refresh();
  });
}

/**
 * 媒体設定ダイアログを設定する。変更は即時に保存・反映する。
 */
function setupSourceSettings() {
  setupSettings({
    openButton: elements.settingsButton,
    dialog: elements.settingsDialog,
    listEl: elements.settingsList,
    allOnButton: elements.settingsAllOn,
    getSources: () => state.sources,
    getDisabled: () => state.disabled,
    onChange: (disabled) => {
      state.disabled = disabled;
      saveDisabledSources(disabled);
      refresh();
    },
  });
}

/**
 * アプリを起動する：イベント設定 → データ読込 → 描画。
 */
async function main() {
  setupSearch();
  setupSourceSettings();

  try {
    const data = await loadNews();
    state.sources = data.sources;
    state.items = data.items;
    renderUpdatedAt(elements.updatedAt, data.updated_at);
    refresh();
  } catch (error) {
    // --- 読み込み失敗時：エラーメッセージを表示 ---
    console.error(error);
    elements.updatedAt.textContent = "更新日時を取得できませんでした";
    showMessage(elements.message, "ニュースを読み込めませんでした。通信環境を確認して再読み込みしてください。");
  }
}

main();
