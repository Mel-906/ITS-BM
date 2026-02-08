import { eq, and, isNull, desc, sql, SQL } from "drizzle-orm";
import type { PgTransaction } from "drizzle-orm/pg-core";
import { db, loans, bookCopies, books, auditLogs, isMockMode } from "../db/index.js";
import type { Loan, NewLoan, NewAuditLog } from "../db/schema.js";
import * as mockRepo from "../db/mockRepositories.js";

/**
 * データベース接続型（通常のdbまたはトランザクション）
 */
type DbConnection = typeof db | PgTransaction<any, any, any>;

/**
 * 貸出情報と書籍情報を含む型
 */
export interface LoanWithBook extends Loan {
  copy: {
    id: string;
    copyNumber: number;
    book: {
      id: string;
      title: string;
      author: string | null;
      isbn: string | null;
    };
  };
}

/**
 * 貸出検索パラメータ
 */
export interface FindLoansParams {
  status?: "active" | "returned" | "all";
  discordUserId?: string;
  limit?: number;
  offset?: number;
}

/**
 * 貸出一覧を取得
 */
export async function findLoans(params: FindLoansParams): Promise<LoanWithBook[]> {
  if (isMockMode) {
    return mockRepo.mockFindLoans(params) as any;
  }

  const { status = "all", discordUserId, limit = 20, offset = 0 } = params;

  const conditions: SQL[] = [isNull(loans.deletedAt)];

  if (status === "active") {
    conditions.push(isNull(loans.returnedAt));
  } else if (status === "returned") {
    conditions.push(sql`${loans.returnedAt} IS NOT NULL`);
  }

  if (discordUserId) {
    conditions.push(eq(loans.discordUserId, discordUserId));
  }

  const result = await db!
    .select({
      loan: loans,
      copy: {
        id: bookCopies.id,
        copyNumber: bookCopies.copyNumber,
      },
      book: {
        id: books.id,
        title: books.title,
        author: books.author,
        isbn: books.isbn,
      },
    })
    .from(loans)
    .innerJoin(bookCopies, eq(loans.copyId, bookCopies.id))
    .innerJoin(books, eq(bookCopies.bookId, books.id))
    .where(and(...conditions))
    .orderBy(desc(loans.borrowedAt))
    .limit(limit)
    .offset(offset);

  return result.map((row) => ({
    ...row.loan,
    copy: {
      ...row.copy,
      book: row.book,
    },
  }));
}

/**
 * コピーIDで現在貸出中のレコードを取得
 */
export async function findActiveLoanByCopyId(copyId: string): Promise<LoanWithBook | null> {
  if (isMockMode) {
    return mockRepo.mockFindActiveLoanByCopyId(copyId) as any;
  }

  const result = await db!
    .select({
      loan: loans,
      copy: {
        id: bookCopies.id,
        copyNumber: bookCopies.copyNumber,
      },
      book: {
        id: books.id,
        title: books.title,
        author: books.author,
        isbn: books.isbn,
      },
    })
    .from(loans)
    .innerJoin(bookCopies, eq(loans.copyId, bookCopies.id))
    .innerJoin(books, eq(bookCopies.bookId, books.id))
    .where(
      and(
        eq(loans.copyId, copyId),
        isNull(loans.returnedAt),
        isNull(loans.deletedAt)
      )
    )
    .limit(1);

  if (result.length === 0) {
    return null;
  }

  const row = result[0];
  return {
    ...row.loan,
    copy: {
      ...row.copy,
      book: row.book,
    },
  };
}

/**
 * ユーザーの貸出履歴を取得
 */
export async function findLoansByUserId(
  discordUserId: string,
  limit = 20,
  offset = 0
): Promise<LoanWithBook[]> {
  return findLoans({ discordUserId, limit, offset });
}

/**
 * 貸出レコードを作成
 */
export async function insertLoan(data: NewLoan, conn: DbConnection = db): Promise<Loan> {
  if (isMockMode) {
    return mockRepo.mockInsertLoan({
      copyId: data.copyId,
      discordUserId: data.discordUserId,
      discordUsername: data.discordUsername ?? null,
      borrowedAt: new Date(),
      dueDate: data.dueDate ?? null,
      returnedAt: null,
      notes: data.notes ?? null,
    }) as any;
  }

  const result = await conn!.insert(loans).values(data).returning();
  return result[0];
}

/**
 * 貸出レコードを更新
 */
export async function updateLoan(
  id: string,
  data: Partial<Pick<Loan, "returnedAt" | "notes">>,
  conn: DbConnection = db
): Promise<Loan> {
  if (isMockMode) {
    return mockRepo.mockUpdateLoan(id, data as any) as any;
  }

  const result = await conn!
    .update(loans)
    .set(data)
    .where(eq(loans.id, id))
    .returning();
  return result[0];
}

/**
 * 貸出件数をカウント
 */
export async function countLoans(params: Omit<FindLoansParams, "limit" | "offset">): Promise<number> {
  if (isMockMode) {
    return mockRepo.mockCountLoans(params);
  }

  const { status = "all", discordUserId } = params;

  const conditions: SQL[] = [isNull(loans.deletedAt)];

  if (status === "active") {
    conditions.push(isNull(loans.returnedAt));
  } else if (status === "returned") {
    conditions.push(sql`${loans.returnedAt} IS NOT NULL`);
  }

  if (discordUserId) {
    conditions.push(eq(loans.discordUserId, discordUserId));
  }

  const result = await db!
    .select({ count: sql<number>`count(*)::int` })
    .from(loans)
    .where(and(...conditions));

  return result[0].count;
}

/**
 * コピーのステータスを更新
 */
export async function updateCopyStatus(
  copyId: string,
  status: string,
  conn: DbConnection = db
): Promise<void> {
  if (isMockMode) {
    return mockRepo.mockUpdateCopyStatus(copyId, status);
  }

  await conn!
    .update(bookCopies)
    .set({ status })
    .where(eq(bookCopies.id, copyId));
}

/**
 * コピー情報を取得（書籍情報付き）
 */
export async function findCopyWithBook(copyId: string) {
  if (isMockMode) {
    return mockRepo.mockFindCopyWithBook(copyId);
  }

  const result = await db!
    .select({
      copy: bookCopies,
      book: {
        id: books.id,
        title: books.title,
        author: books.author,
        isbn: books.isbn,
      },
    })
    .from(bookCopies)
    .innerJoin(books, eq(bookCopies.bookId, books.id))
    .where(and(eq(bookCopies.id, copyId), isNull(bookCopies.deletedAt)))
    .limit(1);

  if (result.length === 0) {
    return null;
  }

  return {
    ...result[0].copy,
    book: result[0].book,
  };
}

/**
 * 監査ログを記録
 */
export async function insertAuditLog(data: NewAuditLog, conn: DbConnection = db): Promise<void> {
  if (isMockMode) {
    return mockRepo.mockInsertAuditLog(data);
  }

  await conn!.insert(auditLogs).values(data);
}
