import type { AuthUser } from "../lib/context";
import { NotFoundError, ForbiddenError, ValidationError } from "../lib/errors";
import { validateIsbn, normalizeIsbn } from "../lib/isbn.js";
import type { Book, NewBook, NewBookCopy } from "../db/schema";
import * as bookRepo from "../repositories/bookRepository";
import type { BookWithCopiesCount, BookWithCopies } from "../repositories/bookRepository";

// ============================================================================
// Types
// ============================================================================

import type { SortableBookField } from "../repositories/bookRepository";

export interface GetBooksParams {
  page?: number;
  limit?: number;
  sort?: SortableBookField;
  order?: "asc" | "desc";
  category?: string;
  q?: string;
  registeredBy?: string;
}

export interface PaginatedBooks {
  data: BookWithCopiesCount[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CreateBookInput {
  isbn?: string;
  title: string;
  author?: string;
  publisher?: string;
  publishedDate?: string;
  coverFilename?: string;
  description?: string;
  category?: string;
  pageCount?: number;
  language?: string;
  tags?: string[];
  copies?: CreateCopyInput[];
}

export interface CreateCopyInput {
  location?: string;
  condition?: string;
  notes?: string;
  ownerDiscordId?: string;
  ownerDiscordUsername?: string;
  isDonated?: boolean;
}

export interface UpdateBookInput {
  isbn?: string;
  title?: string;
  author?: string;
  publisher?: string;
  publishedDate?: string;
  coverFilename?: string;
  description?: string;
  category?: string;
  pageCount?: number;
  language?: string;
  tags?: string[];
}

export interface PaginationParams {
  page?: number;
  limit?: number;
}

// ============================================================================
// Service Functions
// ============================================================================

/**
 * 書籍一覧を取得
 */
export async function getBooks(params: GetBooksParams): Promise<PaginatedBooks> {
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(100, Math.max(1, params.limit ?? 20));

  const [data, total] = await Promise.all([
    bookRepo.findBooks({ ...params, page, limit }),
    bookRepo.countBooks(params),
  ]);

  return {
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

/**
 * 書籍詳細を取得
 */
export async function getBookById(id: string): Promise<BookWithCopies> {
  const book = await bookRepo.findBookByIdWithCopies(id);

  if (!book) {
    throw NotFoundError("書籍が見つかりません");
  }

  return book;
}

/**
 * 書籍を登録
 * ISBNが既に存在する場合は既存書籍にコピーを追加
 */
export async function createBook(
  data: CreateBookInput,
  user: AuthUser
): Promise<{ book: Book; isExisting: boolean }> {
  // ISBNのバリデーションと正規化
  if (data.isbn) {
    const isbnError = validateIsbn(data.isbn);
    if (isbnError) {
      throw ValidationError(isbnError);
    }
    data.isbn = normalizeIsbn(data.isbn);
  }

  // ISBNが指定されている場合、既存書籍をチェック
  if (data.isbn) {
    const existingBook = await bookRepo.findBookByIsbn(data.isbn);

    if (existingBook) {
      // 既存書籍にコピーを追加
      if (data.copies && data.copies.length > 0) {
        await addCopiesToBook(existingBook.id, data.copies, user);
      } else {
        // コピー指定がなければ1冊追加
        await addCopiesToBook(existingBook.id, [{}], user);
      }

      // 監査ログ
      await bookRepo.insertAuditLog({
        discordUserId: user.discordId,
        action: "BOOK_COPY_ADDED",
        targetType: "book",
        targetId: existingBook.id,
        details: {
          isbn: data.isbn,
          copiesAdded: data.copies?.length ?? 1,
        },
      });

      // 更新された書籍を返す
      const updatedBook = await bookRepo.findBookById(existingBook.id);
      return { book: updatedBook!, isExisting: true };
    }
  }

  // タイトルは必須
  if (!data.title || data.title.trim() === "") {
    throw ValidationError("タイトルは必須です");
  }

  // 新規書籍を登録
  const newBookData: NewBook = {
    isbn: data.isbn,
    title: data.title,
    author: data.author,
    publisher: data.publisher,
    publishedDate: data.publishedDate,
    coverFilename: data.coverFilename,
    description: data.description,
    category: data.category,
    pageCount: data.pageCount,
    language: data.language ?? "ja",
    tags: data.tags,
    registeredByDiscordId: user.discordId,
    registeredByUsername: user.username,
  };

  const book = await bookRepo.insertBook(newBookData);

  // コピーを追加
  if (data.copies && data.copies.length > 0) {
    await addCopiesToBook(book.id, data.copies, user);
  } else {
    // コピー指定がなければ1冊追加
    await addCopiesToBook(book.id, [{}], user);
  }

  // 監査ログ
  await bookRepo.insertAuditLog({
    discordUserId: user.discordId,
    action: "BOOK_CREATED",
    targetType: "book",
    targetId: book.id,
    details: {
      title: book.title,
      isbn: book.isbn,
      copiesAdded: data.copies?.length ?? 1,
    },
  });

  return { book, isExisting: false };
}

/**
 * 書籍にコピーを追加（内部関数）
 */
async function addCopiesToBook(
  bookId: string,
  copies: CreateCopyInput[],
  user: AuthUser
): Promise<void> {
  let nextCopyNumber = await bookRepo.getNextCopyNumber(bookId);

  const copyData: NewBookCopy[] = copies.map((copy) => ({
    bookId,
    copyNumber: nextCopyNumber++,
    location: copy.location,
    condition: copy.condition,
    notes: copy.notes,
    status: "available",
    ownerDiscordId: copy.ownerDiscordId ?? user.discordId,
    ownerDiscordUsername: copy.ownerDiscordUsername ?? user.username,
    isDonated: copy.isDonated ?? false,
  }));

  await bookRepo.insertCopies(copyData);
}

/**
 * 書籍を更新
 * 登録者本人または管理者のみ許可
 */
export async function updateBook(
  id: string,
  data: UpdateBookInput,
  user: AuthUser
): Promise<Book> {
  const book = await bookRepo.findBookById(id);

  if (!book) {
    throw NotFoundError("書籍が見つかりません");
  }

  // 権限チェック
  if (!user.isAdmin && book.registeredByDiscordId !== user.discordId) {
    throw ForbiddenError("この書籍を編集する権限がありません");
  }

  // 更新データを準備
  const updateData: Partial<Book> = {};

  if (data.isbn !== undefined) {
    if (data.isbn) {
      const isbnError = validateIsbn(data.isbn);
      if (isbnError) {
        throw ValidationError(isbnError);
      }
      data.isbn = normalizeIsbn(data.isbn);
    }
    updateData.isbn = data.isbn;
  }
  if (data.title !== undefined) updateData.title = data.title;
  if (data.author !== undefined) updateData.author = data.author;
  if (data.publisher !== undefined) updateData.publisher = data.publisher;
  if (data.publishedDate !== undefined) updateData.publishedDate = data.publishedDate;
  if (data.coverFilename !== undefined) updateData.coverFilename = data.coverFilename;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.category !== undefined) updateData.category = data.category;
  if (data.pageCount !== undefined) updateData.pageCount = data.pageCount;
  if (data.language !== undefined) updateData.language = data.language;
  if (data.tags !== undefined) updateData.tags = data.tags;

  const updatedBook = await bookRepo.updateBook(id, updateData);

  // 監査ログ
  await bookRepo.insertAuditLog({
    discordUserId: user.discordId,
    action: "BOOK_UPDATED",
    targetType: "book",
    targetId: id,
    details: {
      title: updatedBook.title,
      changes: data,
    },
  });

  return updatedBook;
}

/**
 * 書籍を削除（論理削除）
 * 登録者本人または管理者のみ許可
 */
export async function deleteBook(id: string, user: AuthUser): Promise<void> {
  const book = await bookRepo.findBookById(id);

  if (!book) {
    throw NotFoundError("書籍が見つかりません");
  }

  // 権限チェック
  if (!user.isAdmin && book.registeredByDiscordId !== user.discordId) {
    throw ForbiddenError("この書籍を削除する権限がありません");
  }

  await bookRepo.softDeleteBook(id);

  // 監査ログ
  await bookRepo.insertAuditLog({
    discordUserId: user.discordId,
    action: "BOOK_DELETED",
    targetType: "book",
    targetId: id,
    details: {
      title: book.title,
      isbn: book.isbn,
    },
  });
}

/**
 * 書籍を検索
 */
export async function searchBooks(
  query: string,
  params: PaginationParams
): Promise<PaginatedBooks> {
  if (!query || query.trim() === "") {
    throw ValidationError("検索キーワードを入力してください");
  }

  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(100, Math.max(1, params.limit ?? 20));

  const [data, total] = await Promise.all([
    bookRepo.searchBooks(query, { page, limit }),
    bookRepo.countSearchBooks(query),
  ]);

  return {
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}
