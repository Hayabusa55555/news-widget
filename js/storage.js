/**
 * localStorage の読み書きをまとめるモジュール。
 * プライベートブラウズ等で localStorage が使えない環境でも例外で画面が止まらないようにする。
 */

/** localStorage のキー名（他モジュールからも参照する） */
export const STORAGE_KEYS = {
  disabledSources: "newsWidget.disabledSources",
  myKeywords: "newsWidget.myKeywords",
  bookmarks: "newsWidget.bookmarks",
  lastView: "newsWidget.lastView",
};

/**
 * JSON 形式で保存された値を読み込む。
 * @param {string} key キー名
 * @param {*} fallback 未保存・読込失敗時に返す値
 * @returns {*}
 */
export function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/**
 * 値を JSON 形式で保存する（保存できない環境では何もしない）。
 * @param {string} key キー名
 * @param {*} value 保存する値
 */
export function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 保存できない環境では、その画面を開いている間だけ設定が有効になる
  }
}

/**
 * 無効にした媒体 ID の集合を読み込む。
 * 「無効にした媒体」を保存するため、未保存時はすべての媒体が ON になる。
 * @returns {Set<string>}
 */
export function loadDisabledSources() {
  const list = readJSON(STORAGE_KEYS.disabledSources, []);
  return new Set(Array.isArray(list) ? list : []);
}

/**
 * 無効にした媒体 ID の集合を保存する。
 * @param {Set<string>} disabled
 */
export function saveDisabledSources(disabled) {
  writeJSON(STORAGE_KEYS.disabledSources, [...disabled]);
}
