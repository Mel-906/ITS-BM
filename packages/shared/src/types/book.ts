import type { BookCopy } from './copy';

/**
 * Book エンティティ
 */
export interface Book {
  id: string;
  isbn: string | null;
  title: string;
  author: string | null;
  publisher: string | null;
  publishedDate: string | null;
  coverFilename: string | null;
  description: string | null;
  category: string | null;
  pageCount: number | null;
  language: string;
  tags: string[];
  registeredByDiscordId: string;
  registeredByUsername: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * 本の作成リクエスト
 */
export interface CreateBookRequest {
  isbn?: string | null;
  title: string;
  author?: string | null;
  publisher?: string | null;
  publishedDate?: string | null;
  coverFilename?: string | null;
  description?: string | null;
  category?: string | null;
  pageCount?: number | null;
  language?: string;
  tags?: string[];
}

/**
 * 本の更新リクエスト
 */
export interface UpdateBookRequest {
  isbn?: string | null;
  title?: string;
  author?: string | null;
  publisher?: string | null;
  publishedDate?: string | null;
  coverFilename?: string | null;
  description?: string | null;
  category?: string | null;
  pageCount?: number | null;
  language?: string;
  tags?: string[];
}

/**
 * 本の一覧レスポンス
 */
export interface BookListResponse {
  books: Book[];
}

/**
 * 本の詳細レスポンス（copiesを含む）
 */
export interface BookDetailResponse {
  book: Book;
  copies: BookCopy[];
}
