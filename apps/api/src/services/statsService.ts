/**
 * 統計サービス
 * システム全体の統計情報を取得
 */

import { db, books, bookCopies, isMockMode } from "../db/index.js";
import { isNull, sql, countDistinct, count } from "drizzle-orm";
import { mockDb } from "../db/mock.js";

/**
 * 統計情報の型
 */
export interface Stats {
  totalBooks: number;
  totalCopies: number;
  borrowedCopies: number;
  uniqueRegistrants: number;
}

/**
 * システム統計情報を取得（モックモード対応）
 */
async function getStatsMock(): Promise<Stats> {
  const activeBooks = mockDb.books.filter((b) => b.deletedAt === null);
  const activeCopies = mockDb.copies.filter((c) => c.deletedAt === null);

  const totalBooks = activeBooks.length;
  const totalCopies = activeCopies.length;
  const borrowedCopies = activeCopies.filter((c) => c.status === "borrowed").length;
  const uniqueRegistrants = new Set(activeBooks.map((b) => b.registeredByDiscordId)).size;

  return {
    totalBooks,
    totalCopies,
    borrowedCopies,
    uniqueRegistrants,
  };
}

/**
 * システム統計情報を取得
 * @returns 統計情報
 */
export async function getStats(): Promise<Stats> {
  if (isMockMode) {
    return getStatsMock();
  }

  // 総書籍数（論理削除されていないもの）
  const booksCountResult = await db!
    .select({ count: count() })
    .from(books)
    .where(isNull(books.deletedAt));
  const totalBooks = booksCountResult[0]?.count ?? 0;

  // 総蔵書数（論理削除されていないもの）
  const copiesCountResult = await db!
    .select({ count: count() })
    .from(bookCopies)
    .where(isNull(bookCopies.deletedAt));
  const totalCopies = copiesCountResult[0]?.count ?? 0;

  // 貸出中の数（status が 'borrowed' のもの）
  const borrowedCountResult = await db!
    .select({ count: count() })
    .from(bookCopies)
    .where(
      sql`${bookCopies.deletedAt} IS NULL AND ${bookCopies.status} = 'borrowed'`
    );
  const borrowedCopies = borrowedCountResult[0]?.count ?? 0;

  // 登録者数（ユニーク）
  const registrantsResult = await db!
    .select({ count: countDistinct(books.registeredByDiscordId) })
    .from(books)
    .where(isNull(books.deletedAt));
  const uniqueRegistrants = registrantsResult[0]?.count ?? 0;

  return {
    totalBooks,
    totalCopies,
    borrowedCopies,
    uniqueRegistrants,
  };
}
