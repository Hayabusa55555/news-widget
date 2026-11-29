/**
 * DOM 要素作成の小さなヘルパー。
 */

/**
 * 指定タグの要素を作り、クラス名と文字列を設定する。
 * 文字列は textContent で入れるため、外部データを渡しても HTML として解釈されない。
 * @param {string} tag タグ名
 * @param {string} className クラス名
 * @param {string} [text] 表示する文字列
 * @returns {HTMLElement}
 */
export function el(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}
