/**
 * 「注目10本」の選定ロジック。
 *
 * 考え方：「複数の媒体が同じ話題を報じている記事ほど重要」とみなす。
 *   1. 見出しから漢字・カタカナ・英数字の連続部分を取り出し、2 文字ずつの組（バイグラム）に分解する。
 *      （日本語は単語の区切りが無いため、形態素解析の代わりにバイグラムの重なりで似ているかを測る）
 *   2. 他媒体の記事と見出しのバイグラムが十分重なれば「同じ話題」と判定し、
 *      同じ話題を報じている「他媒体の数」を数える。
 *   3. スコア = 他媒体数 × 10 点 + 新しさ（0〜5 点、48 時間で 0 点まで減る）
 *   4. スコア順に選ぶ。ただし既に選んだ記事と同じ話題の記事は飛ばし（話題の重複防止）、
 *      1 媒体あたり 3 本までに抑える（足りない場合は上限を外して補充）。
 */

import { normalize } from "./text.js";

/** 見出しから取り出す文字の連続（漢字・カタカナ・長音・英数字。ひらがなや記号は区切りとして扱う） */
const TOKEN_RUN_RE = /[\p{Script=Han}\p{Script=Katakana}ー々A-Za-z0-9]+/gu;
/** 「同じ話題」とみなす類似度のしきい値（重なり係数） */
const SIMILARITY_THRESHOLD = 0.3;
/** 「同じ話題」とみなすのに最低限必要な共通トークン数 */
const MIN_SHARED_TOKENS = 2;
/** 他媒体 1 つあたりの加点 */
const SCORE_PER_SOURCE = 10;
/** 新しさの最大加点と、加点が 0 になるまでの時間 */
const FRESHNESS_MAX = 5;
const FRESHNESS_HOURS = 48;
/** 1 媒体あたりの最大選出数（偏り防止） */
const MAX_PER_SOURCE = 3;

/**
 * 見出しを比較用のトークン集合に変換する。
 * - 英数字だけの連続（AI、ICC など）はそのまま 1 トークン
 * - 漢字・カタカナの連続は 2 文字ずつのバイグラムに分解（例：「台湾統一」→ 台湾・湾統・統一）
 * @param {string} title 見出し
 * @returns {Set<string>}
 */
export function titleTokens(title) {
  const tokens = new Set();
  for (const run of normalize(title).match(TOKEN_RUN_RE) ?? []) {
    if (/^\d+$/.test(run)) continue; // 数字だけ（日付・人数など）は話題の判定に使わない
    if (/^[a-z0-9]+$/.test(run)) {
      tokens.add(run);
      continue;
    }
    for (let i = 0; i < run.length - 1; i += 1) {
      const bigram = run.slice(i, i + 2);
      if (!/^\d+$/.test(bigram)) tokens.add(bigram);
    }
  }
  return tokens;
}

/**
 * 2 つのトークン集合の類似度（重なり係数 = 共通数 ÷ 小さい方の要素数）を返す。
 * 共通トークンが少なすぎる場合は偶然の一致とみなして 0 を返す。
 * @param {Set<string>} a
 * @param {Set<string>} b
 * @returns {number} 0〜1
 */
export function similarity(a, b) {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const token of a) if (b.has(token)) shared += 1;
  if (shared < MIN_SHARED_TOKENS) return 0;
  return shared / Math.min(a.size, b.size);
}

/**
 * 新しさの加点（公開直後が最大、FRESHNESS_HOURS 経過で 0）を返す。
 * @param {string} published ISO 8601 文字列
 * @param {Date} now 基準時刻
 * @returns {number}
 */
function freshnessScore(published, now) {
  const time = new Date(published).getTime();
  if (Number.isNaN(time)) return 0;
  const hours = (now.getTime() - time) / 3600000;
  return FRESHNESS_MAX * Math.max(0, 1 - hours / FRESHNESS_HOURS);
}

/**
 * 各記事にスコアと「同じ話題を報じている他媒体名」を付ける。
 * @param {Array<object>} items 記事一覧
 * @param {Array<Set<string>>} tokens 各記事のトークン集合（items と同じ並び）
 * @param {Date} now 基準時刻
 * @returns {Array<{item: object, index: number, related: string[], score: number}>}
 */
function scoreItems(items, tokens, now) {
  return items.map((item, index) => {
    // --- 同じ話題を報じている他媒体を集める（同じ媒体の続報は数えない） ---
    const related = new Map();
    items.forEach((other, j) => {
      if (j === index || other.source === item.source || related.has(other.source)) return;
      if (similarity(tokens[index], tokens[j]) >= SIMILARITY_THRESHOLD) {
        related.set(other.source, other.source_name);
      }
    });
    const score = related.size * SCORE_PER_SOURCE + freshnessScore(item.published, now);
    return { item, index, related: [...related.values()], score };
  });
}

/**
 * 注目記事を選ぶ。
 * @param {Array<object>} items 記事一覧（媒体設定で絞り込み済みのもの）
 * @param {number} [limit=10] 選ぶ本数
 * @param {Date} [now] 基準時刻（テスト用に差し替え可能）
 * @returns {Array<{item: object, rank: number, related: string[]}>} 順位付きの注目記事
 */
export function selectFeatured(items, limit = 10, now = new Date()) {
  const tokens = items.map((item) => titleTokens(item.title));

  // --- スコアの高い順（同点なら新しい順）に並べる ---
  const candidates = scoreItems(items, tokens, now).sort(
    (a, b) => b.score - a.score || (b.item.published ?? "").localeCompare(a.item.published ?? ""),
  );

  const picked = [];
  const perSource = new Map();
  /** 既に選んだ記事と同じ話題か判定する */
  const isSameTopic = (c) => picked.some((p) => similarity(tokens[p.index], tokens[c.index]) >= SIMILARITY_THRESHOLD);

  // --- 1 周目は媒体ごとの上限あり、2 周目は上限なしで残り枠を埋める ---
  for (const useSourceLimit of [true, false]) {
    for (const candidate of candidates) {
      if (picked.length >= limit) break;
      if (picked.includes(candidate) || isSameTopic(candidate)) continue;
      const count = perSource.get(candidate.item.source) ?? 0;
      if (useSourceLimit && count >= MAX_PER_SOURCE) continue;
      picked.push(candidate);
      perSource.set(candidate.item.source, count + 1);
    }
  }

  return picked.map((c, i) => ({ item: c.item, rank: i + 1, related: c.related }));
}
