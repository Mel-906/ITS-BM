/**
 * ISBN バリデーションユーティリティ
 */

/**
 * ISBN文字列からハイフンを除去して正規化する
 */
export function normalizeIsbn(isbn: string): string {
  return isbn.replace(/-/g, "").trim();
}

/**
 * ISBN-10 のチェックディジットを検証
 */
export function isValidIsbn10(isbn: string): boolean {
  if (!/^\d{9}[\dXx]$/.test(isbn)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(isbn[i], 10) * (10 - i);
  }

  const lastChar = isbn[9].toUpperCase();
  const checkDigit = lastChar === "X" ? 10 : parseInt(lastChar, 10);
  sum += checkDigit;

  return sum % 11 === 0;
}

/**
 * ISBN-13 のチェックディジットを検証
 */
export function isValidIsbn13(isbn: string): boolean {
  if (!/^\d{13}$/.test(isbn)) return false;

  let sum = 0;
  for (let i = 0; i < 13; i++) {
    sum += parseInt(isbn[i], 10) * (i % 2 === 0 ? 1 : 3);
  }

  return sum % 10 === 0;
}

/**
 * ISBN を検証し、結果を返す
 * @returns null if valid, error message string if invalid
 */
export function validateIsbn(isbn: string): string | null {
  const normalized = normalizeIsbn(isbn);

  if (normalized.length === 10) {
    if (!isValidIsbn10(normalized)) {
      return "ISBN-10 のチェックディジットが不正です";
    }
    return null;
  }

  if (normalized.length === 13) {
    if (!isValidIsbn13(normalized)) {
      return "ISBN-13 のチェックディジットが不正です";
    }
    return null;
  }

  return "ISBN は 10桁 または 13桁 の数字で指定してください";
}
