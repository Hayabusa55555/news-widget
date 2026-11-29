/**
 * 媒体設定を localStorage に保存・読込するモジュール。
 * 「無効にした媒体 ID」を保存するため、初期値（未保存）はすべての媒体が ON になる。
 * 新しい媒体が追加された場合も自動的に ON で表示される。
 */

/** localStorage のキー名 */
const STORAGE_KEY = "newsWidget.disabledSources";

/**
 * 無効にした媒体 ID の集合を読み込む。
 * プライベートブラウズ等で localStorage が使えない場合は空集合を返す。
 * @returns {Set<string>}
 */
export function loadDisabledSources() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(list) ? list : []);
  } catch {
    return new Set();
  }
}

/**
 * 無効にした媒体 ID の集合を保存する。
 * @param {Set<string>} disabled 無効にした媒体 ID
 */
export function saveDisabledSources(disabled) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...disabled]));
  } catch {
    // 保存できない環境では、その画面を開いている間だけ設定が有効になる
  }
}
