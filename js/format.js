/**
 * 日時などの表示用文字列を作るモジュール。
 */

/** 日本時間での「11/29 07:00」形式の書式 */
const DATE_TIME_FORMAT = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * ISO 8601 文字列を Date に変換する（不正な値は null）。
 * @param {string} iso
 * @returns {Date|null}
 */
function toDate(iso) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * 日時を「11/29 07:00」形式（日本時間）で返す。
 * @param {string} iso ISO 8601 文字列
 * @returns {string} 変換できない場合は空文字
 */
export function formatDateTime(iso) {
  const date = toDate(iso);
  return date ? DATE_TIME_FORMAT.format(date) : "";
}

/**
 * 記事の公開日時を「3時間前」のような相対表記で返す（1 日以上前は日時表記）。
 * @param {string} iso ISO 8601 文字列
 * @param {Date} [now] 基準時刻（テスト用に差し替え可能）
 * @returns {string}
 */
export function formatRelative(iso, now = new Date()) {
  const date = toDate(iso);
  if (!date) return "";

  const minutes = Math.floor((now.getTime() - date.getTime()) / 60000);
  if (minutes < 1) return "たった今";
  if (minutes < 60) return `${minutes}分前`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}時間前`;
  return formatDateTime(iso);
}
