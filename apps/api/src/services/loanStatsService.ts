/**
 * 貸出統計サービス
 * ユーザー別・全体の貸出統計を集計
 */

import { db, books, bookCopies, loans, isMockMode } from "../db/index.js";
import { eq, sql, count } from "drizzle-orm";
import { mockDb } from "../db/mock.js";

export interface LoansByCategory {
  category: string;
  loanCount: number;
}

export interface BookLoanCount {
  bookId: string;
  title: string;
  author: string | null;
  category: string | null;
  loanCount: number;
}

export interface UserLoanStats {
  loansByCategory: LoansByCategory[];
  bookLoanCounts: BookLoanCount[];
  totalLoans: number;
  activeLoans: number;
}

export interface UserLoansByCategory {
  discordUserId: string;
  discordUsername: string | null;
  category: string;
  loanCount: number;
}

export interface AllLoanStats {
  userLoansByCategory: UserLoansByCategory[];
  bookLoanCounts: BookLoanCount[];
}

/**
 * ユーザー別貸出統計を取得（モック）
 */
function getUserLoanStatsMock(discordUserId: string): UserLoanStats {
  const userLoans = mockDb.loans.filter(
    (l) => l.discordUserId === discordUserId && l.deletedAt === null
  );

  const categoryMap = new Map<string, number>();
  const bookMap = new Map<
    string,
    { title: string; author: string | null; category: string | null; count: number }
  >();

  for (const loan of userLoans) {
    const copy = mockDb.copies.find((c) => c.id === loan.copyId);
    if (!copy) continue;
    const book = mockDb.books.find((b) => b.id === copy.bookId);
    if (!book || book.deletedAt !== null) continue;

    const cat = book.category || "未分類";
    categoryMap.set(cat, (categoryMap.get(cat) || 0) + 1);

    const existing = bookMap.get(book.id);
    if (existing) {
      existing.count++;
    } else {
      bookMap.set(book.id, {
        title: book.title,
        author: book.author,
        category: book.category,
        count: 1,
      });
    }
  }

  const loansByCategory = Array.from(categoryMap.entries())
    .map(([category, loanCount]) => ({ category, loanCount }))
    .sort((a, b) => b.loanCount - a.loanCount);

  const bookLoanCounts = Array.from(bookMap.entries())
    .map(([bookId, data]) => ({
      bookId,
      title: data.title,
      author: data.author,
      category: data.category,
      loanCount: data.count,
    }))
    .sort((a, b) => b.loanCount - a.loanCount);

  const activeLoans = userLoans.filter((l) => l.returnedAt === null).length;

  return {
    loansByCategory,
    bookLoanCounts,
    totalLoans: userLoans.length,
    activeLoans,
  };
}

/**
 * 全体貸出統計を取得（モック）
 */
function getAllLoanStatsMock(): AllLoanStats {
  const activeLoans = mockDb.loans.filter((l) => l.deletedAt === null);

  const userCategoryMap = new Map<string, { username: string | null; count: number }>();
  const bookMap = new Map<
    string,
    { title: string; author: string | null; category: string | null; count: number }
  >();

  for (const loan of activeLoans) {
    const copy = mockDb.copies.find((c) => c.id === loan.copyId);
    if (!copy) continue;
    const book = mockDb.books.find((b) => b.id === copy.bookId);
    if (!book || book.deletedAt !== null) continue;

    const cat = book.category || "未分類";
    const key = `${loan.discordUserId}::${cat}`;
    const existing = userCategoryMap.get(key);
    if (existing) {
      existing.count++;
    } else {
      userCategoryMap.set(key, { username: loan.discordUsername, count: 1 });
    }

    const bookExisting = bookMap.get(book.id);
    if (bookExisting) {
      bookExisting.count++;
    } else {
      bookMap.set(book.id, {
        title: book.title,
        author: book.author,
        category: book.category,
        count: 1,
      });
    }
  }

  const userLoansByCategory = Array.from(userCategoryMap.entries())
    .map(([key, data]) => {
      const [discordUserId, category] = key.split("::");
      return {
        discordUserId,
        discordUsername: data.username,
        category,
        loanCount: data.count,
      };
    })
    .sort((a, b) => b.loanCount - a.loanCount);

  const bookLoanCounts = Array.from(bookMap.entries())
    .map(([bookId, data]) => ({
      bookId,
      title: data.title,
      author: data.author,
      category: data.category,
      loanCount: data.count,
    }))
    .sort((a, b) => b.loanCount - a.loanCount);

  return { userLoansByCategory, bookLoanCounts };
}

/**
 * ユーザー別貸出統計を取得
 */
export async function getUserLoanStats(discordUserId: string): Promise<UserLoanStats> {
  if (isMockMode) {
    return getUserLoanStatsMock(discordUserId);
  }

  // カテゴリ別貸出回数
  const categoryResult = await db!
    .select({
      category: sql<string>`COALESCE(${books.category}, '未分類')`,
      loanCount: count(),
    })
    .from(loans)
    .innerJoin(bookCopies, eq(loans.copyId, bookCopies.id))
    .innerJoin(books, eq(bookCopies.bookId, books.id))
    .where(
      sql`${loans.discordUserId} = ${discordUserId} AND ${loans.deletedAt} IS NULL AND ${books.deletedAt} IS NULL`
    )
    .groupBy(sql`COALESCE(${books.category}, '未分類')`)
    .orderBy(sql`count(*) DESC`);

  // 本別貸出回数
  const bookResult = await db!
    .select({
      bookId: books.id,
      title: books.title,
      author: books.author,
      category: books.category,
      loanCount: count(),
    })
    .from(loans)
    .innerJoin(bookCopies, eq(loans.copyId, bookCopies.id))
    .innerJoin(books, eq(bookCopies.bookId, books.id))
    .where(
      sql`${loans.discordUserId} = ${discordUserId} AND ${loans.deletedAt} IS NULL AND ${books.deletedAt} IS NULL`
    )
    .groupBy(books.id, books.title, books.author, books.category)
    .orderBy(sql`count(*) DESC`);

  // 総貸出回数
  const totalResult = await db!
    .select({ count: count() })
    .from(loans)
    .where(
      sql`${loans.discordUserId} = ${discordUserId} AND ${loans.deletedAt} IS NULL`
    );

  // 現在の貸出中数
  const activeResult = await db!
    .select({ count: count() })
    .from(loans)
    .where(
      sql`${loans.discordUserId} = ${discordUserId} AND ${loans.deletedAt} IS NULL AND ${loans.returnedAt} IS NULL`
    );

  return {
    loansByCategory: categoryResult.map((r) => ({
      category: r.category,
      loanCount: r.loanCount,
    })),
    bookLoanCounts: bookResult.map((r) => ({
      bookId: r.bookId,
      title: r.title,
      author: r.author,
      category: r.category,
      loanCount: r.loanCount,
    })),
    totalLoans: totalResult[0]?.count ?? 0,
    activeLoans: activeResult[0]?.count ?? 0,
  };
}

/**
 * 全体貸出統計を取得
 */
export async function getAllLoanStats(): Promise<AllLoanStats> {
  if (isMockMode) {
    return getAllLoanStatsMock();
  }

  // ユーザー別カテゴリ別貸出回数
  const userCategoryResult = await db!
    .select({
      discordUserId: loans.discordUserId,
      discordUsername: loans.discordUsername,
      category: sql<string>`COALESCE(${books.category}, '未分類')`,
      loanCount: count(),
    })
    .from(loans)
    .innerJoin(bookCopies, eq(loans.copyId, bookCopies.id))
    .innerJoin(books, eq(bookCopies.bookId, books.id))
    .where(
      sql`${loans.deletedAt} IS NULL AND ${books.deletedAt} IS NULL`
    )
    .groupBy(
      loans.discordUserId,
      loans.discordUsername,
      sql`COALESCE(${books.category}, '未分類')`
    )
    .orderBy(sql`count(*) DESC`);

  // 本別貸出回数
  const bookResult = await db!
    .select({
      bookId: books.id,
      title: books.title,
      author: books.author,
      category: books.category,
      loanCount: count(),
    })
    .from(loans)
    .innerJoin(bookCopies, eq(loans.copyId, bookCopies.id))
    .innerJoin(books, eq(bookCopies.bookId, books.id))
    .where(
      sql`${loans.deletedAt} IS NULL AND ${books.deletedAt} IS NULL`
    )
    .groupBy(books.id, books.title, books.author, books.category)
    .orderBy(sql`count(*) DESC`);

  return {
    userLoansByCategory: userCategoryResult.map((r) => ({
      discordUserId: r.discordUserId,
      discordUsername: r.discordUsername,
      category: r.category,
      loanCount: r.loanCount,
    })),
    bookLoanCounts: bookResult.map((r) => ({
      bookId: r.bookId,
      title: r.title,
      author: r.author,
      category: r.category,
      loanCount: r.loanCount,
    })),
  };
}
