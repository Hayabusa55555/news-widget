/**
 * ビュー切り替えタブ（すべて / 注目10本 / Myニュース / 保存済み）の描画とイベント処理。
 */

import { el } from "./dom.js";

/**
 * タブのボタンを描画する。
 * @param {HTMLElement} navEl タブを入れる要素（role="tablist"）
 * @param {Array<{id: string, label: string, icon: string}>} views ビュー定義
 */
export function renderTabs(navEl, views) {
  const buttons = views.map((view) => {
    const button = el("button", "tab");
    button.type = "button";
    button.id = `tab-${view.id}`;
    button.dataset.view = view.id;
    button.setAttribute("role", "tab");
    button.setAttribute("aria-controls", "news-list");

    const icon = el("span", "tab__icon", view.icon);
    icon.setAttribute("aria-hidden", "true");
    button.append(icon, el("span", "tab__label", view.label), el("span", "tab__count"));
    return button;
  });
  navEl.replaceChildren(...buttons);
}

/**
 * タブのクリックを受け取り、選ばれたビュー ID を通知する。
 * 左右キーでタブ間を移動できるようにする（キーボード操作対応）。
 * @param {HTMLElement} navEl タブの親要素
 * @param {(viewId: string) => void} onSelect タブ選択時に呼ばれる関数
 */
export function setupTabs(navEl, onSelect) {
  // --- クリック（イベント委譲） ---
  navEl.addEventListener("click", (event) => {
    const button = event.target.closest(".tab");
    if (button) onSelect(button.dataset.view);
  });

  // --- 左右キーで隣のタブへ ---
  navEl.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const tabs = [...navEl.querySelectorAll(".tab")];
    const current = tabs.indexOf(document.activeElement);
    if (current < 0) return;
    const next = tabs[(current + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    next.focus();
    onSelect(next.dataset.view);
  });
}

/**
 * 選択中のタブの見た目と aria 属性を更新する。
 * @param {HTMLElement} navEl タブの親要素
 * @param {string} viewId 選択中のビュー ID
 */
export function setActiveTab(navEl, viewId) {
  for (const tab of navEl.querySelectorAll(".tab")) {
    const active = tab.dataset.view === viewId;
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
  }
}

/**
 * 各タブに件数を表示する。
 * @param {HTMLElement} navEl タブの親要素
 * @param {Record<string, number>} counts ビュー ID ごとの件数
 */
export function renderTabCounts(navEl, counts) {
  for (const tab of navEl.querySelectorAll(".tab")) {
    tab.querySelector(".tab__count").textContent = String(counts[tab.dataset.view] ?? 0);
  }
}
