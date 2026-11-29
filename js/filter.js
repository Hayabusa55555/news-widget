/**
 * 媒体設定と検索キーワードで記事を絞り込むモジュール。
 */

/**
 * 比較用に文字列を正規化する（全角半角の統一・小文字化）。
 * @param {string} text
 * @returns {string}
 */
function normalize(text) {
  return (text ?? "").normalize("NFKC").toLowerCase();
}

/**
 * 検索キーワードを空白で区切った語の配列にする。
 * @param {string} keyword 入力されたキーワード
 * @returns {string[]} 正規化済みの検索語（空なら空配列）
 */
export function parseKeywords(keyword) {
  return normalize(keyword).split(/\s+/).filter(Boolean);
}

/**
 * 記事を絞り込む。
 * - 無効にした媒体の記事を除く
 * - すべての検索語が「見出し・抜粋・媒体名」のいずれかに含まれる記事だけを残す（AND 検索）
 * @param {Array<object>} items 記事一覧
 * @param {Set<string>} disabledSources 無効にした媒体 ID
 * @param {string} keyword 検索キーワード
 * @returns {Array<object>} 絞り込み後の記事一覧
 */
export function filterItems(items, disabledSources, keyword) {
  const words = parseKeywords(keyword);

  return items.filter((item) => {
    // --- 媒体による絞り込み ---
    if (disabledSources.has(item.source)) return false;

    // --- キーワードによる絞り込み ---
    if (words.length === 0) return true;
    const haystack = normalize(`${item.title} ${item.summary} ${item.source_name}`);
    return words.every((word) => haystack.includes(word));
  });
}
