import { Hono } from "hono";
import authRoutes from "./auth";
import bookRoutes from "./books";
import copyRoutes from "./copies";
import loanRoutes from "./loans";
import utilRoutes from "./utils";
import statsRoutes from "./stats";
import devRoutes from "./dev";

/**
 * ルート集約
 * 全てのルートをまとめてエクスポート
 */
const api = new Hono();

// 開発用ルート（本番環境では無効化される）
if (process.env.NODE_ENV !== "production") {
  api.route("/", devRoutes);
}

// 認証ルート
api.route("/auth", authRoutes);

// API ルート
api.route("/api/books", bookRoutes);
api.route("/api/copies", copyRoutes);
// 貸出ルート（/api直下でマウント - copies/:id/borrow, copies/:id/return, loans/... など）
api.route("/api", loanRoutes);
api.route("/api", utilRoutes);
api.route("/api", statsRoutes);

export default api;
