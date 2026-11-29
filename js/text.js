/**
 * 文字列の正規化など、複数モジュールで共通に使うテキスト処理。
 */

/**
 * 比較用に文字列を正規化する（全角半角の統一・小文字化）。
 * 例: 「ＡＩ」→「ai」、「半導体」→「半導体」
 * @param {string} text
 * @returns {string}
 */
export function normalize(text) {
  return (text ?? "").normalize("NFKC").toLowerCase();
}

/**
 * 検索・キーワード照合の対象となる記事の文字列（見出し・抜粋・媒体名）を正規化して返す。
 * @param {object} item 記事データ
 * @returns {string}
 */
export function itemSearchText(item) {
  return normalize(`${item.title} ${item.summary ?? ""} ${item.source_name}`);
}
