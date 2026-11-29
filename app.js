/**
 * 画面ロジックの入口。
 * news.json を読み込み、4 つのビュー（すべて / 注目10本 / Myニュース / 保存済み）を切り替えて描画する。
 * 実際の処理は js/ 配下の各モジュールに分割しており、このファイルは状態管理と組み立てだけを担う。
 */

import { bookmarkIds, loadBookmarks, saveBookmarks, toggleBookmark } from "./js/bookmarks.js";
import { loadNews } from "./js/data.js";
import { filterBySources } from "./js/filter.js";
import { loadKeywords, matchKeywords, saveKeywords } from "./js/keywords.js";
import { renderKeywordChips, setupMyNewsPanel } from "./js/mynews-panel.js";
import { renderCount, renderList, renderUpdatedAt, showMessage } from "./js/render.js";
import { setupSettings } from "./js/settings.js";
import { loadDisabledSources, readJSON, saveDisabledSources, STORAGE_KEYS, writeJSON } from "./js/storage.js";
import { renderTabCounts, renderTabs, setActiveTab, setupTabs } from "./js/tabs.js";
import { buildView, countViews, isValidView, VIEWS } from "./js/views.js";

/** 画面の状態 */
const state = {
  sources: [], // 媒体一覧（news.json の sources）
  items: [], // 記事一覧（news.json の items）
  disabled: loadDisabledSources(), // 無効にした媒体 ID
  keyword: "", // 検索キーワード
  view: "all", // 表示中のビュー ID
  myKeywords: loadKeywords(), // Myニュースの登録キーワード
  bookmarks: loadBookmarks(), // 保存済み記事
};

/** よく使う DOM 要素 */
const $ = (id) => document.getElementById(id);
const elements = {
  list: $("news-list"),
  message: $("message"),
  updatedAt: $("updated-at"),
  count: $("result-count"),
  search: $("search-input"),
  tabs: $("view-tabs"),
  myNewsPanel: $("mynews-panel"),
  keywordForm: $("keyword-form"),
  keywordInput: $("keyword-input"),
  keywordChips: $("keyword-chips"),
  keywordError: $("keyword-error"),
  settingsButton: $("settings-button"),
  settingsDialog: $("settings-dialog"),
  settingsList: $("settings-list"),
  settingsAllOn: $("settings-all-on"),
};

/**
 * Myニュースの各キーワードに一致する記事数を数える（チップの件数表示用）。
 * @returns {Record<string, number>}
 */
function countKeywordMatches() {
  const counts = Object.fromEntries(state.myKeywords.map((word) => [word, 0]));
  for (const item of filterBySources(state.items, state.disabled)) {
    for (const word of matchKeywords(item, state.myKeywords)) counts[word] += 1;
  }
  return counts;
}

/**
 * 現在の状態で画面全体（一覧・件数・タブ・Myニュースパネル）を描画し直す。
 */
function refresh() {
  const view = buildView(state.view, state);
  const label = VIEWS.find((v) => v.id === state.view).label;

  renderList(elements.list, elements.message, view, bookmarkIds(state.bookmarks));
  renderCount(elements.count, view.entries.length, label);
  setActiveTab(elements.tabs, state.view);
  renderTabCounts(elements.tabs, countViews(state));

  // --- Myニュースのときだけキーワード管理パネルを表示 ---
  elements.myNewsPanel.hidden = state.view !== "mynews";
  if (state.view === "mynews") renderKeywordChips(elements.keywordChips, state.myKeywords, countKeywordMatches());
}

/**
 * ビューを切り替える。最後に開いたビューは次回起動時にも復元する。
 * @param {string} viewId
 */
function selectView(viewId) {
  if (!isValidView(viewId) || viewId === state.view) return;
  state.view = viewId;
  writeJSON(STORAGE_KEYS.lastView, viewId);
  window.scrollTo({ top: 0 });
  refresh();
}

/**
 * 起動時のビューを決める。
 * 優先順：URL の ?view=（ウィジェット・ショートカットから直接開く用）→ 前回のビュー → すべて
 * @param {URLSearchParams} params
 * @returns {string}
 */
function initialView(params) {
  const candidates = [params.get("view"), readJSON(STORAGE_KEYS.lastView, "")];
  return candidates.find((id) => isValidView(id)) ?? "all";
}

/**
 * 検索バーを設定する。URL の ?q= で初期キーワードを指定できる。
 * @param {URLSearchParams} params
 */
function setupSearch(params) {
  state.keyword = params.get("q") ?? "";
  elements.search.value = state.keyword;
  elements.search.addEventListener("input", () => {
    state.keyword = elements.search.value;
    refresh();
  });
}

/**
 * 記事カードの保存ボタンを設定する（一覧へのイベント委譲で全カード分をまとめて処理）。
 */
function setupBookmarkButtons() {
  elements.list.addEventListener("click", (event) => {
    const button = event.target.closest("[data-save-id]");
    if (!button) return;
    const id = button.dataset.saveId;
    const item = state.items.find((i) => i.id === id) ?? state.bookmarks.find((b) => b.id === id);
    if (!item) return;
    state.bookmarks = toggleBookmark(state.bookmarks, item);
    saveBookmarks(state.bookmarks);
    refresh();
  });
}

/**
 * Myニュースのキーワード管理パネルを設定する。変更は即時に保存・反映する。
 */
function setupMyNews() {
  setupMyNewsPanel({
    formEl: elements.keywordForm,
    inputEl: elements.keywordInput,
    chipsEl: elements.keywordChips,
    errorEl: elements.keywordError,
    getKeywords: () => state.myKeywords,
    onChange: (keywords) => {
      state.myKeywords = keywords;
      saveKeywords(keywords);
      refresh();
    },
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
 * アプリを起動する：UI の準備 → データ読込 → 描画。
 */
async function main() {
  const params = new URLSearchParams(location.search);

  // --- UI の準備（データ読込前でも保存済みビューは表示できる） ---
  renderTabs(elements.tabs, VIEWS);
  setupTabs(elements.tabs, selectView);
  state.view = initialView(params);
  setupSearch(params);
  setupBookmarkButtons();
  setupMyNews();
  setupSourceSettings();

  try {
    const data = await loadNews();
    state.sources = data.sources;
    state.items = data.items;
    renderUpdatedAt(elements.updatedAt, data.updated_at);
    refresh();
  } catch (error) {
    // --- 読み込み失敗時：保存済み記事は表示しつつエラーを知らせる ---
    console.error(error);
    elements.updatedAt.textContent = "更新日時を取得できませんでした";
    refresh();
    if (state.view !== "saved") {
      showMessage(elements.message, "ニュースを読み込めませんでした。通信環境を確認して再読み込みしてください。");
    }
  }
}

main();
