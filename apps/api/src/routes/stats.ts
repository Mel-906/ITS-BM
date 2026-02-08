import { Hono } from "hono";
import { auth } from "../middleware/auth.js";
import { requireUser } from "../lib/context.js";
import { ForbiddenError } from "../lib/errors.js";
import {
  getUserLoanStats,
  getAllLoanStats,
} from "../services/loanStatsService.js";

/**
 * 貸出統計ルート
 */
const statsRoutes = new Hono();

// 全ルートに認証を適用
statsRoutes.use("*", auth);

/**
 * GET /api/stats/loans/me
 * 自分の貸出統計
 */
statsRoutes.get("/stats/loans/me", async (c) => {
  const user = requireUser(c);
  const stats = await getUserLoanStats(user.discordId);
  return c.json({ data: stats });
});

/**
 * GET /api/stats/loans
 * 全体の貸出統計（管理者のみ）
 */
statsRoutes.get("/stats/loans", async (c) => {
  const user = requireUser(c);
  if (!user.isAdmin) {
    throw ForbiddenError("管理者権限が必要です");
  }
  const stats = await getAllLoanStats();
  return c.json({ data: stats });
});

export default statsRoutes;
