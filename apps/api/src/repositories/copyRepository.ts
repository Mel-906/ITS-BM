import { eq, and, isNull, max } from "drizzle-orm";
import { db, bookCopies, loans, auditLogs, books, isMockMode } from "../db/index.js";
import type { BookCopy, NewBookCopy, Loan, NewAuditLog } from "../db/schema.js";
import * as mockRepo from "../db/mockRepositories.js";

/**
 * 蔵書と現在の貸出情報を含む型
 */
export interface CopyWithLoan extends BookCopy {
  currentLoan: Loan | null;
}

/**
 * 蔵書挿入用のデータ型
 */
export interface InsertCopyData {
  bookId: string;
  copyNumber: number;
  location?: string | null;
  condition?: string | null;
  notes?: string | null;
  status?: string | null;
  ownerDiscordId?: string | null;
  ownerDiscordUsername?: string | null;
  isDonated?: boolean | null;
}

/**
 * 蔵書更新用のデータ型
 */
export interface UpdateCopyData {
  location?: string | null;
  condition?: string | null;
  notes?: string | null;
  status?: string | null;
  ownerDiscordId?: string | null;
  ownerDiscordUsername?: string | null;
  isDonated?: boolean | null;
}

/**
 * 書籍IDで蔵書一覧を取得（論理削除されていないもののみ）
 * @param bookId - 書籍ID
 * @returns 蔵書一覧
 */
export async function findCopiesByBookId(bookId: string): Promise<BookCopy[]> {
  if (isMockMode) {
    return mockRepo.mockFindCopiesByBookId(bookId) as any;
  }

  return await db!
    .select()
    .from(bookCopies)
    .where(and(eq(bookCopies.bookId, bookId), isNull(bookCopies.deletedAt)));
}

/**
 * 蔵書IDで蔵書を取得
 * @param id - 蔵書ID
 * @returns 蔵書（存在しない場合は null）
 */
export async function findCopyById(id: string): Promise<BookCopy | null> {
  if (isMockMode) {
    return mockRepo.mockFindCopyById(id) as any;
  }

  const results = await db!
    .select()
    .from(bookCopies)
    .where(and(eq(bookCopies.id, id), isNull(bookCopies.deletedAt)));

  return results[0] ?? null;
}

/**
 * 次の copyNumber を取得（既存の最大値 + 1）
 * @param bookId - 書籍ID
 * @returns 次の copyNumber
 */
export async function getNextCopyNumber(bookId: string): Promise<number> {
  if (isMockMode) {
    return mockRepo.mockGetNextCopyNumber(bookId);
  }

  const result = await db!
    .select({ maxCopyNumber: max(bookCopies.copyNumber) })
    .from(bookCopies)
    .where(eq(bookCopies.bookId, bookId));

  const maxCopyNumber = result[0]?.maxCopyNumber ?? 0;
  return maxCopyNumber + 1;
}

/**
 * 蔵書を挿入
 * @param data - 挿入データ
 * @returns 挿入された蔵書
 */
export async function insertCopy(data: InsertCopyData): Promise<BookCopy> {
  if (isMockMode) {
    return mockRepo.mockInsertCopy({
      bookId: data.bookId,
      copyNumber: data.copyNumber,
      location: data.location ?? null,
      condition: data.condition ?? null,
      notes: data.notes ?? null,
      status: data.status ?? "available",
      ownerDiscordId: data.ownerDiscordId ?? null,
      ownerDiscordUsername: data.ownerDiscordUsername ?? null,
      isDonated: data.isDonated ?? false,
    }) as any;
  }

  const results = await db!
    .insert(bookCopies)
    .values({
      bookId: data.bookId,
      copyNumber: data.copyNumber,
      location: data.location,
      condition: data.condition,
      notes: data.notes,
      status: data.status ?? "available",
      ownerDiscordId: data.ownerDiscordId,
      ownerDiscordUsername: data.ownerDiscordUsername,
      isDonated: data.isDonated ?? false,
    } as NewBookCopy)
    .returning();

  return results[0];
}

/**
 * 蔵書を更新
 * @param id - 蔵書ID
 * @param data - 更新データ
 * @returns 更新された蔵書
 */
export async function updateCopy(
  id: string,
  data: UpdateCopyData
): Promise<BookCopy> {
  if (isMockMode) {
    return mockRepo.mockUpdateCopy(id, data as any) as any;
  }

  const results = await db!
    .update(bookCopies)
    .set(data)
    .where(eq(bookCopies.id, id))
    .returning();

  return results[0];
}

/**
 * 蔵書を論理削除
 * @param id - 蔵書ID
 */
export async function softDeleteCopy(id: string): Promise<void> {
  if (isMockMode) {
    return mockRepo.mockSoftDeleteCopy(id);
  }

  await db!
    .update(bookCopies)
    .set({ deletedAt: new Date() })
    .where(eq(bookCopies.id, id));
}

/**
 * 蔵書IDで現在の貸出情報を取得（returnedAt IS NULL）
 * @param copyId - 蔵書ID
 * @returns 現在の貸出情報（存在しない場合は null）
 */
export async function findCurrentLoanByCopyId(
  copyId: string
): Promise<Loan | null> {
  if (isMockMode) {
    return mockRepo.mockFindCurrentLoanByCopyId(copyId) as any;
  }

  const results = await db!
    .select()
    .from(loans)
    .where(
      and(
        eq(loans.copyId, copyId),
        isNull(loans.returnedAt),
        isNull(loans.deletedAt)
      )
    );

  return results[0] ?? null;
}

/**
 * 複数の蔵書の現在の貸出情報を取得
 * @param copyIds - 蔵書IDの配列
 * @returns 蔵書IDをキーとした貸出情報のマップ
 */
export async function findCurrentLoansByCopyIds(
  copyIds: string[]
): Promise<Map<string, Loan>> {
  if (copyIds.length === 0) {
    return new Map();
  }

  if (isMockMode) {
    const loanMap = new Map<string, Loan>();
    for (const copyId of copyIds) {
      const loan = await mockRepo.mockFindCurrentLoanByCopyId(copyId);
      if (loan) {
        loanMap.set(copyId, loan as any);
      }
    }
    return loanMap;
  }

  const results = await db!
    .select()
    .from(loans)
    .where(and(isNull(loans.returnedAt), isNull(loans.deletedAt)));

  const loanMap = new Map<string, Loan>();
  for (const loan of results) {
    if (copyIds.includes(loan.copyId)) {
      loanMap.set(loan.copyId, loan);
    }
  }

  return loanMap;
}

/**
 * 監査ログを挿入
 * @param data - 監査ログデータ
 */
export async function insertAuditLog(data: NewAuditLog): Promise<void> {
  if (isMockMode) {
    return mockRepo.mockInsertAuditLog(data);
  }

  await db!.insert(auditLogs).values(data);
}

/**
 * 蔵書と書籍情報を含む型
 */
export interface CopyWithBook extends BookCopy {
  book: {
    id: string;
    title: string;
  };
}

/**
 * 所有者のDiscord IDで蔵書一覧を取得（書籍情報付き）
 * @param ownerDiscordId - 所有者のDiscord ID
 * @returns 蔵書一覧（書籍情報付き）
 */
export async function findCopiesByOwner(ownerDiscordId: string): Promise<CopyWithBook[]> {
  if (isMockMode) {
    return mockRepo.mockFindCopiesByOwner(ownerDiscordId) as any;
  }

  const results = await db!
    .select({
      id: bookCopies.id,
      bookId: bookCopies.bookId,
      copyNumber: bookCopies.copyNumber,
      location: bookCopies.location,
      condition: bookCopies.condition,
      notes: bookCopies.notes,
      status: bookCopies.status,
      ownerDiscordId: bookCopies.ownerDiscordId,
      ownerDiscordUsername: bookCopies.ownerDiscordUsername,
      isDonated: bookCopies.isDonated,
      createdAt: bookCopies.createdAt,
      deletedAt: bookCopies.deletedAt,
      bookTitle: books.title,
    })
    .from(bookCopies)
    .innerJoin(books, eq(bookCopies.bookId, books.id))
    .where(
      and(
        eq(bookCopies.ownerDiscordId, ownerDiscordId),
        isNull(bookCopies.deletedAt),
        isNull(books.deletedAt)
      )
    );

  return results.map((row) => ({
    id: row.id,
    bookId: row.bookId,
    copyNumber: row.copyNumber,
    location: row.location,
    condition: row.condition,
    notes: row.notes,
    status: row.status,
    ownerDiscordId: row.ownerDiscordId,
    ownerDiscordUsername: row.ownerDiscordUsername,
    isDonated: row.isDonated,
    createdAt: row.createdAt,
    deletedAt: row.deletedAt,
    book: {
      id: row.bookId,
      title: row.bookTitle,
    },
  }));
}
