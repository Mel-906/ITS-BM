import { Hono } from "hono";
import { auth } from "../middleware/auth.js";
import { requireUser } from "../lib/context.js";
import { ValidationError } from "../lib/errors.js";
import {
  borrowBook,
  returnBook,
  getLoans,
  getActiveLoans,
  getUserLoans,
} from "../services/loanService.js";
import { getCopiesByOwner } from "../services/copyService.js";
import { isMockMode } from "../db/index.js";

/**
 * 貸出関連ルート
 * 書籍の貸出・返却管理
 */
const loanRoutes = new Hono();

// 全ルートに認証を適用
loanRoutes.use("*", auth);

/**
 * POST /api/copies/:id/borrow
 * 本を借りる
 */
loanRoutes.post("/copies/:id/borrow", async (c) => {
  const copyId = c.req.param("id");
  const user = requireUser(c);

  // UUIDバリデーション
  if (!isValidUUID(copyId)) {
    throw ValidationError("無効なコピーIDです");
  }

  // リクエストボディを取得（オプション）
  let body: { notes?: string; dueDays?: number } = {};
  try {
    const contentType = c.req.header("Content-Type");
    if (contentType?.includes("application/json")) {
      body = await c.req.json();
    }
  } catch {
    // ボディがない場合は空オブジェクト
  }

  const result = await borrowBook(copyId, body, user);

  return c.json({
    loan_id: result.loanId,
    book_title: result.bookTitle,
    copy_number: result.copyNumber,
    borrowed_at: result.borrowedAt.toISOString(),
    due_date: result.dueDate.toISOString().split("T")[0],
  });
});

/**
 * POST /api/copies/:id/return
 * 本を返す
 */
loanRoutes.post("/copies/:id/return", async (c) => {
  const copyId = c.req.param("id");
  const user = requireUser(c);

  // UUIDバリデーション
  if (!isValidUUID(copyId)) {
    throw ValidationError("無効なコピーIDです");
  }

  const result = await returnBook(copyId, user);

  return c.json({
    loan_id: result.loanId,
    book_title: result.bookTitle,
    returned_at: result.returnedAt.toISOString(),
  });
});

/**
 * GET /api/loans
 * 貸出履歴一覧
 */
loanRoutes.get("/loans", async (c) => {
  const page = parseInt(c.req.query("page") ?? "1", 10);
  const limit = parseInt(c.req.query("limit") ?? "20", 10);
  const statusParam = c.req.query("status") ?? "all";

  // statusパラメータのバリデーション
  if (!["active", "returned", "all"].includes(statusParam)) {
    throw ValidationError("statusは active, returned, all のいずれかを指定してください");
  }

  const status = statusParam as "active" | "returned" | "all";

  const result = await getLoans({ page, limit, status });

  return c.json({
    items: result.items.map(formatLoanResponse),
    pagination: {
      total: result.total,
      page: result.page,
      limit: result.limit,
      total_pages: result.totalPages,
    },
  });
});

/**
 * GET /api/loans/active
 * 現在貸出中の一覧
 */
loanRoutes.get("/loans/active", async (c) => {
  const result = await getActiveLoans();

  return c.json({
    items: result.map(formatLoanResponse),
    count: result.length,
  });
});

/**
 * GET /api/users/:discordId/loans
 * 特定ユーザーの貸出履歴
 */
loanRoutes.get("/users/:discordId/loans", async (c) => {
  const discordId = c.req.param("discordId");
  const user = requireUser(c);
  const statusParam = c.req.query("status");
  const page = parseInt(c.req.query("page") ?? "1", 10);
  const limit = parseInt(c.req.query("limit") ?? "20", 10);

  // statusパラメータをUserLoansに渡す
  const status = statusParam as "active" | "returned" | undefined;
  const result = await getUserLoans(discordId, { page, limit, status }, user);

  return c.json({
    items: result.items.map(formatLoanResponse),
    pagination: {
      total: result.total,
      page: result.page,
      limit: result.limit,
      total_pages: result.totalPages,
    },
  });
});

/**
 * GET /api/users/:discordId/copies
 * 特定ユーザーが所有する蔵書一覧
 */
loanRoutes.get("/users/:discordId/copies", async (c) => {
  const discordId = c.req.param("discordId");

  const copies = await getCopiesByOwner(discordId);

  return c.json({
    items: copies,
    count: copies.length,
  });
});

/**
 * 貸出レスポンスのフォーマット
 */
function formatLoanResponse(loan: {
  id: string;
  copyId: string;
  discordUserId: string;
  discordUsername: string | null;
  borrowedAt: Date | null;
  dueDate: string | null;
  returnedAt: Date | null;
  notes: string | null;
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
}) {
  return {
    id: loan.id,
    copy_id: loan.copyId,
    borrower: {
      discord_id: loan.discordUserId,
      username: loan.discordUsername,
    },
    borrowed_at: loan.borrowedAt?.toISOString() ?? null,
    due_date: loan.dueDate,
    returned_at: loan.returnedAt?.toISOString() ?? null,
    notes: loan.notes,
    book: {
      id: loan.copy.book.id,
      title: loan.copy.book.title,
      author: loan.copy.book.author,
      isbn: loan.copy.book.isbn,
      copy_number: loan.copy.copyNumber,
    },
  };
}

/**
 * ID形式のバリデーション
 * モックモードではmock-xxx形式も許可
 */
function isValidUUID(str: string): boolean {
  if (isMockMode && str.startsWith("mock-")) {
    return true;
  }
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(str);
}

export default loanRoutes;
