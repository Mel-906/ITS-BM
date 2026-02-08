import { db, isMockMode } from "../db/index.js";
import type { AuthUser } from "../lib/context.js";
import {
  NotFoundError,
  ForbiddenError,
  ConflictError,
} from "../lib/errors.js";
import {
  findLoans,
  findActiveLoanByCopyId,
  insertLoan,
  updateLoan,
  countLoans,
  updateCopyStatus,
  findCopyWithBook,
  insertAuditLog,
  type LoanWithBook,
  type FindLoansParams,
} from "../repositories/loanRepository.js";

/**
 * 貸出入力データ
 */
export interface BorrowInput {
  notes?: string;
  dueDays?: number; // 貸出日数（デフォルト: 14日）
}

/**
 * 貸出結果
 */
export interface BorrowResult {
  loanId: string;
  bookTitle: string;
  copyNumber: number;
  borrowedAt: Date;
  dueDate: Date;
}

/**
 * 返却結果
 */
export interface ReturnResult {
  loanId: string;
  bookTitle: string;
  returnedAt: Date;
}

/**
 * 貸出一覧取得パラメータ
 */
export interface GetLoansParams {
  page?: number;
  limit?: number;
  status?: "active" | "returned" | "all";
}

/**
 * ページネーション付き貸出一覧
 */
export interface PaginatedLoans {
  items: LoanWithBook[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * ページネーションパラメータ
 */
export interface PaginationParams {
  page?: number;
  limit?: number;
  status?: "active" | "returned";
}

/**
 * 本を借りる
 */
export async function borrowBook(
  copyId: string,
  data: BorrowInput,
  user: AuthUser
): Promise<BorrowResult> {
  // コピー情報を取得
  const copy = await findCopyWithBook(copyId);
  if (!copy) {
    throw NotFoundError("指定されたコピーが見つかりません");
  }

  // ステータスチェック
  if (copy.status !== "available") {
    throw ConflictError("この本は現在貸出できません");
  }

  // 貸出日数を計算（デフォルト: 14日）
  const dueDays = data.dueDays ?? 14;
  const now = new Date();
  const dueDate = new Date(now);
  dueDate.setDate(dueDate.getDate() + dueDays);
  const dueDateStr = dueDate.toISOString().split("T")[0];

  // モックモードまたはトランザクション処理
  if (isMockMode) {
    // モックモードではトランザクションなしで実行
    const newLoan = await insertLoan({
      copyId,
      discordUserId: user.discordId,
      discordUsername: user.username,
      dueDate: dueDateStr,
      notes: data.notes,
    });

    await updateCopyStatus(copyId, "borrowed");

    await insertAuditLog({
      discordUserId: user.discordId,
      action: "borrow",
      targetType: "loan",
      targetId: newLoan.id,
      details: {
        copyId,
        bookId: copy.book.id,
        bookTitle: copy.book.title,
        copyNumber: copy.copyNumber,
      },
    });

    return {
      loanId: newLoan.id,
      bookTitle: copy.book.title,
      copyNumber: copy.copyNumber,
      borrowedAt: newLoan.borrowedAt!,
      dueDate,
    };
  }

  // 本番モード：トランザクション内で貸出処理を実行
  const loan = await db!.transaction(async () => {
    // 貸出レコードを作成
    const newLoan = await insertLoan({
      copyId,
      discordUserId: user.discordId,
      discordUsername: user.username,
      dueDate: dueDateStr,
      notes: data.notes,
    });

    // コピーのステータスを更新
    await updateCopyStatus(copyId, "borrowed");

    // 監査ログを記録
    await insertAuditLog({
      discordUserId: user.discordId,
      action: "borrow",
      targetType: "loan",
      targetId: newLoan.id,
      details: {
        copyId,
        bookId: copy.book.id,
        bookTitle: copy.book.title,
        copyNumber: copy.copyNumber,
      },
    });

    return newLoan;
  });

  return {
    loanId: loan.id,
    bookTitle: copy.book.title,
    copyNumber: copy.copyNumber,
    borrowedAt: loan.borrowedAt!,
    dueDate,
  };
}

/**
 * 本を返す
 */
export async function returnBook(
  copyId: string,
  user: AuthUser
): Promise<ReturnResult> {
  // 現在の貸出情報を取得
  const activeLoan = await findActiveLoanByCopyId(copyId);
  if (!activeLoan) {
    throw NotFoundError("この本は現在貸出されていません");
  }

  // 権限チェック：本人または管理者のみ返却可能
  if (activeLoan.discordUserId !== user.discordId && !user.isAdmin) {
    throw ForbiddenError("この本を返却する権限がありません");
  }

  const now = new Date();

  // モックモードまたはトランザクション処理
  if (isMockMode) {
    // モックモードではトランザクションなしで実行
    await updateLoan(activeLoan.id, { returnedAt: now });
    await updateCopyStatus(copyId, "available");
    await insertAuditLog({
      discordUserId: user.discordId,
      action: "return",
      targetType: "loan",
      targetId: activeLoan.id,
      details: {
        copyId,
        bookId: activeLoan.copy.book.id,
        bookTitle: activeLoan.copy.book.title,
        copyNumber: activeLoan.copy.copyNumber,
        borrowedBy: activeLoan.discordUserId,
        returnedBy: user.discordId,
      },
    });
  } else {
    // 本番モード：トランザクション内で返却処理を実行
    await db!.transaction(async () => {
      // 貸出レコードを更新
      await updateLoan(activeLoan.id, {
        returnedAt: now,
      });

      // コピーのステータスを更新
      await updateCopyStatus(copyId, "available");

      // 監査ログを記録
      await insertAuditLog({
        discordUserId: user.discordId,
        action: "return",
        targetType: "loan",
        targetId: activeLoan.id,
        details: {
          copyId,
          bookId: activeLoan.copy.book.id,
          bookTitle: activeLoan.copy.book.title,
          copyNumber: activeLoan.copy.copyNumber,
          borrowedBy: activeLoan.discordUserId,
          returnedBy: user.discordId,
        },
      });
    });
  }

  return {
    loanId: activeLoan.id,
    bookTitle: activeLoan.copy.book.title,
    returnedAt: now,
  };
}

/**
 * 貸出履歴一覧を取得
 */
export async function getLoans(params: GetLoansParams): Promise<PaginatedLoans> {
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(100, Math.max(1, params.limit ?? 20));
  const offset = (page - 1) * limit;
  const status = params.status ?? "all";

  const findParams: FindLoansParams = {
    status,
    limit,
    offset,
  };

  const [items, total] = await Promise.all([
    findLoans(findParams),
    countLoans({ status }),
  ]);

  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

/**
 * 現在貸出中の一覧を取得
 */
export async function getActiveLoans(): Promise<LoanWithBook[]> {
  return findLoans({ status: "active", limit: 1000 });
}

/**
 * 特定ユーザーの貸出履歴を取得
 */
export async function getUserLoans(
  discordId: string,
  params: PaginationParams,
  requestingUser: AuthUser
): Promise<PaginatedLoans> {
  // 権限チェック：本人または管理者のみ閲覧可能
  if (discordId !== requestingUser.discordId && !requestingUser.isAdmin) {
    throw ForbiddenError("このユーザーの貸出履歴を閲覧する権限がありません");
  }

  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(100, Math.max(1, params.limit ?? 20));
  const offset = (page - 1) * limit;
  const status = params.status;

  const findParams: FindLoansParams = {
    discordUserId: discordId,
    status,
    limit,
    offset,
  };

  const [items, total] = await Promise.all([
    findLoans(findParams),
    countLoans({ discordUserId: discordId, status }),
  ]);

  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}
