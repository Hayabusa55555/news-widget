/**
 * ニュースデータ（news.json）の読み込みモジュール。
 */

/** news.json の場所（index.html からの相対パス） */
const NEWS_URL = "news.json";

/**
 * news.json を取得して返す。
 * GitHub Pages のキャッシュで古いデータが出ないよう、キャッシュを使わず取得する。
 * @returns {Promise<{updated_at: string, sources: Array<{id: string, name: string}>, items: Array<object>}>}
 * @throws {Error} 取得または JSON 解析に失敗した場合
 */
export async function loadNews() {
  const response = await fetch(NEWS_URL, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`news.json の取得に失敗しました（HTTP ${response.status}）`);
  }
  const data = await response.json();

  // --- 想定外の形式でも画面が壊れないよう最低限の形に整える ---
  return {
    updated_at: data.updated_at ?? "",
    sources: Array.isArray(data.sources) ? data.sources : [],
    items: Array.isArray(data.items) ? data.items : [],
  };
}
