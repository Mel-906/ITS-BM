import { eq, and, isNull, or, ilike, desc, asc, sql, count } from "drizzle-orm";
import { db, books, bookCopies, loans, auditLogs, isMockMode } from "../db/index.js";
import type { Book, NewBook, BookCopy, NewBookCopy, NewAuditLog } from "../db/schema.js";
import * as mockRepo from "../db/mockRepositories.js";

// ============================================================================
// Types
// ============================================================================

export type SortableBookField = "id" | "isbn" | "title" | "author" | "publisher" | "publishedDate" | "category" | "pageCount" | "language" | "createdAt" | "updatedAt";

export interface FindBooksParams {
  page?: number;
  limit?: number;
  sort?: SortableBookField;
  order?: "asc" | "desc";
  category?: string;
  q?: string;
  registeredBy?: string;
}

export interface BookWithCopiesCount extends Book {
  totalCopies: number;
  availableCopies: number;
}

export interface CopyWithLoan extends BookCopy {
  currentLoan: {
    id: string;
    discordUserId: string;
    discordUsername: string | null;
    borrowedAt: Date | null;
    dueDate: string | null;
  } | null;
}

export interface BookWithCopies extends Book {
  copies: CopyWithLoan[];
}

// ============================================================================
// Book Repository Functions
// ============================================================================

/**
 * 書籍一覧を取得（ページネーション・フィルタリング対応）
 */
export async function findBooks(params: FindBooksParams): Promise<BookWithCopiesCount[]> {
  if (isMockMode) {
    return mockRepo.mockFindBooks(params) as any;
  }

  const {
    page = 1,
    limit = 20,
    sort = "createdAt",
    order = "desc",
    category,
    q,
    registeredBy,
  } = params;

  const offset = (page - 1) * limit;

  // 基本条件: 削除されていない書籍
  const conditions = [isNull(books.deletedAt)];

  // カテゴリフィルタ
  if (category) {
    conditions.push(eq(books.category, category));
  }

  // 登録者フィルタ
  if (registeredBy) {
    conditions.push(eq(books.registeredByDiscordId, registeredBy));
  }

  // 検索クエリ（タイトル・著者・出版社）
  if (q) {
    conditions.push(
      or(
        ilike(books.title, `%${q}%`),
        ilike(books.author, `%${q}%`),
        ilike(books.publisher, `%${q}%`)
      )!
    );
  }

  // ソート方向
  const orderFn = order === "asc" ? asc : desc;

  // ソートカラムの取得
  const sortColumnMap = {
    id: books.id,
    isbn: books.isbn,
    title: books.title,
    author: books.author,
    publisher: books.publisher,
    publishedDate: books.publishedDate,
    category: books.category,
    pageCount: books.pageCount,
    language: books.language,
    createdAt: books.createdAt,
    updatedAt: books.updatedAt,
  } as const;

  const sortColumn = (sort && sort in sortColumnMap)
    ? sortColumnMap[sort as keyof typeof sortColumnMap]
    : books.createdAt;

  // 書籍を取得
  const booksResult = await db!
    .select()
    .from(books)
    .where(and(...conditions))
    .orderBy(orderFn(sortColumn))
    .limit(limit)
    .offset(offset);

  // 各書籍のコピー数をカウント
  const booksWithCounts: BookWithCopiesCount[] = await Promise.all(
    booksResult.map(async (book) => {
      const copiesResult = await db!
        .select({
          total: count(),
          available: sql<number>`COUNT(*) FILTER (WHERE ${bookCopies.status} = 'available')`,
        })
        .from(bookCopies)
        .where(and(eq(bookCopies.bookId, book.id), isNull(bookCopies.deletedAt)));

      return {
        ...book,
        totalCopies: Number(copiesResult[0]?.total ?? 0),
        availableCopies: Number(copiesResult[0]?.available ?? 0),
      };
    })
  );

  return booksWithCounts;
}

/**
 * 書籍の総数をカウント
 */
export async function countBooks(params: FindBooksParams): Promise<number> {
  if (isMockMode) {
    return mockRepo.mockCountBooks(params);
  }

  const { category, q, registeredBy } = params;

  const conditions = [isNull(books.deletedAt)];

  if (category) {
    conditions.push(eq(books.category, category));
  }

  if (registeredBy) {
    conditions.push(eq(books.registeredByDiscordId, registeredBy));
  }

  if (q) {
    conditions.push(
      or(
        ilike(books.title, `%${q}%`),
        ilike(books.author, `%${q}%`),
        ilike(books.publisher, `%${q}%`)
      )!
    );
  }

  const result = await db!
    .select({ count: count() })
    .from(books)
    .where(and(...conditions));

  return Number(result[0]?.count ?? 0);
}

/**
 * IDで書籍を取得
 */
export async function findBookById(id: string): Promise<Book | null> {
  if (isMockMode) {
    return mockRepo.mockFindBookById(id) as any;
  }

  const result = await db!
    .select()
    .from(books)
    .where(and(eq(books.id, id), isNull(books.deletedAt)))
    .limit(1);

  return result[0] ?? null;
}

/**
 * IDで書籍を取得（コピーと貸出情報を含む）
 */
export async function findBookByIdWithCopies(id: string): Promise<BookWithCopies | null> {
  if (isMockMode) {
    return mockRepo.mockFindBookByIdWithCopies(id) as any;
  }

  const book = await findBookById(id);
  if (!book) return null;

  // コピーを取得
  const copiesResult = await db!
    .select()
    .from(bookCopies)
    .where(and(eq(bookCopies.bookId, id), isNull(bookCopies.deletedAt)))
    .orderBy(asc(bookCopies.copyNumber));

  // 各コピーの現在の貸出情報を取得
  const copiesWithLoans: CopyWithLoan[] = await Promise.all(
    copiesResult.map(async (copy) => {
      const loanResult = await db!
        .select({
          id: loans.id,
          discordUserId: loans.discordUserId,
          discordUsername: loans.discordUsername,
          borrowedAt: loans.borrowedAt,
          dueDate: loans.dueDate,
        })
        .from(loans)
        .where(
          and(
            eq(loans.copyId, copy.id),
            isNull(loans.returnedAt),
            isNull(loans.deletedAt)
          )
        )
        .limit(1);

      return {
        ...copy,
        currentLoan: loanResult[0] ?? null,
      };
    })
  );

  return {
    ...book,
    copies: copiesWithLoans,
  };
}

/**
 * ISBNで書籍を検索
 */
export async function findBookByIsbn(isbn: string): Promise<Book | null> {
  if (isMockMode) {
    return mockRepo.mockFindBookByIsbn(isbn) as any;
  }

  const result = await db!
    .select()
    .from(books)
    .where(and(eq(books.isbn, isbn), isNull(books.deletedAt)))
    .limit(1);

  return result[0] ?? null;
}

/**
 * 書籍を登録
 */
export async function insertBook(data: NewBook): Promise<Book> {
  if (isMockMode) {
    return mockRepo.mockInsertBook(data as any) as any;
  }

  const result = await db!.insert(books).values(data).returning();
  return result[0];
}

/**
 * 書籍を更新
 */
export async function updateBook(
  id: string,
  data: Partial<Omit<Book, "id" | "createdAt">>
): Promise<Book> {
  if (isMockMode) {
    return mockRepo.mockUpdateBook(id, data as any) as any;
  }

  const result = await db!
    .update(books)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(books.id, id))
    .returning();

  return result[0];
}

/**
 * 書籍を論理削除
 */
export async function softDeleteBook(id: string): Promise<void> {
  if (isMockMode) {
    return mockRepo.mockSoftDeleteBook(id);
  }

  const now = new Date();

  await db!
    .update(books)
    .set({ deletedAt: now, updatedAt: now })
    .where(eq(books.id, id));

  // 関連するコピーも論理削除
  await db!
    .update(bookCopies)
    .set({ deletedAt: now })
    .where(eq(bookCopies.bookId, id));
}

/**
 * 書籍の次のコピー番号を取得
 */
export async function getNextCopyNumber(bookId: string): Promise<number> {
  if (isMockMode) {
    return mockRepo.mockGetNextCopyNumber(bookId);
  }

  const result = await db!
    .select({ maxCopyNumber: sql<number>`COALESCE(MAX(${bookCopies.copyNumber}), 0)` })
    .from(bookCopies)
    .where(eq(bookCopies.bookId, bookId));

  return Number(result[0]?.maxCopyNumber ?? 0) + 1;
}

/**
 * コピーを追加
 */
export async function insertCopy(data: NewBookCopy): Promise<BookCopy> {
  if (isMockMode) {
    return mockRepo.mockInsertCopy(data as any) as any;
  }

  const result = await db!.insert(bookCopies).values(data).returning();
  return result[0];
}

/**
 * 複数コピーを追加
 */
export async function insertCopies(data: NewBookCopy[]): Promise<BookCopy[]> {
  if (isMockMode) {
    return mockRepo.mockInsertCopies(data as any) as any;
  }

  if (data.length === 0) return [];
  const result = await db!.insert(bookCopies).values(data).returning();
  return result;
}

// ============================================================================
// Search Functions
// ============================================================================

/**
 * キーワード検索
 */
export async function searchBooks(
  query: string,
  params: { page?: number; limit?: number }
): Promise<BookWithCopiesCount[]> {
  if (isMockMode) {
    return mockRepo.mockSearchBooks(query, params) as any;
  }

  const { page = 1, limit = 20 } = params;
  const offset = (page - 1) * limit;

  const searchCondition = or(
    ilike(books.title, `%${query}%`),
    ilike(books.author, `%${query}%`),
    ilike(books.publisher, `%${query}%`),
    ilike(books.description, `%${query}%`),
    sql`${query} = ANY(${books.tags})`
  );

  const booksResult = await db!
    .select()
    .from(books)
    .where(and(isNull(books.deletedAt), searchCondition!))
    .orderBy(desc(books.createdAt))
    .limit(limit)
    .offset(offset);

  // 各書籍のコピー数をカウント
  const booksWithCounts: BookWithCopiesCount[] = await Promise.all(
    booksResult.map(async (book) => {
      const copiesResult = await db!
        .select({
          total: count(),
          available: sql<number>`COUNT(*) FILTER (WHERE ${bookCopies.status} = 'available')`,
        })
        .from(bookCopies)
        .where(and(eq(bookCopies.bookId, book.id), isNull(bookCopies.deletedAt)));

      return {
        ...book,
        totalCopies: Number(copiesResult[0]?.total ?? 0),
        availableCopies: Number(copiesResult[0]?.available ?? 0),
      };
    })
  );

  return booksWithCounts;
}

/**
 * 検索結果の総数をカウント
 */
export async function countSearchBooks(query: string): Promise<number> {
  if (isMockMode) {
    return mockRepo.mockCountSearchBooks(query);
  }

  const searchCondition = or(
    ilike(books.title, `%${query}%`),
    ilike(books.author, `%${query}%`),
    ilike(books.publisher, `%${query}%`),
    ilike(books.description, `%${query}%`),
    sql`${query} = ANY(${books.tags})`
  );

  const result = await db!
    .select({ count: count() })
    .from(books)
    .where(and(isNull(books.deletedAt), searchCondition!));

  return Number(result[0]?.count ?? 0);
}

// ============================================================================
// Audit Log Functions
// ============================================================================

/**
 * 監査ログを記録
 */
export async function insertAuditLog(data: NewAuditLog): Promise<void> {
  if (isMockMode) {
    return mockRepo.mockInsertAuditLog(data);
  }

  await db!.insert(auditLogs).values(data);
}
