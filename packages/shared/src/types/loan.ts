import type { BookCopy } from './copy';

/**
 * Loan エンティティ
 */
export interface Loan {
  id: string;
  copyId: string;
  discordUserId: string;
  discordUsername: string | null;
  borrowedAt: string;
  dueDate: string | null;
  returnedAt: string | null;
  notes: string | null;
  deletedAt: string | null;
}

/**
 * 貸出リクエスト
 */
export interface BorrowRequest {
  dueDate?: string;
}

/**
 * 貸出レスポンス
 */
export interface BorrowResponse {
  loan: Loan;
  copy: BookCopy;
}

/**
 * 返却レスポンス
 */
export interface ReturnResponse {
  loan: Loan;
  copy: BookCopy;
}
