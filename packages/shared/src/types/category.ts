/**
 * デフォルトカテゴリ一覧
 */
export const DEFAULT_CATEGORIES = [
  'プログラミング',
  'ネットワーク',
  'セキュリティ',
  'データベース',
  'AI・機械学習',
  '数学',
  'ハードウェア',
  'デザイン',
  'ビジネス',
  'その他',
] as const;

/**
 * カテゴリ型（デフォルトカテゴリまたは任意の文字列）
 */
export type Category = (typeof DEFAULT_CATEGORIES)[number] | string;
