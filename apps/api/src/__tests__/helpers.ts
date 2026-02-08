/**
 * テストヘルパー
 * テスト用の Hono アプリ生成と認証ヘッダーユーティリティ
 */
import { Hono } from "hono";
import { cors } from "hono/cors";
import { errorHandler } from "../middleware/error";
import { AppError } from "../lib/errors";
import routes from "../routes";

/**
 * テスト用の Hono アプリを生成
 * main.ts と同等の構成だが、serve() を呼ばない
 */
export function createApp(): Hono {
  const app = new Hono();

  // グローバルミドルウェア（logger はテストでは不要なので省略）
  app.use("*", cors());
  app.use("*", errorHandler);

  // ヘルスチェック
  app.get("/health", (c) =>
    c.json({ status: "ok", timestamp: new Date().toISOString() })
  );

  // ルート
  app.route("/", routes);

  // 404
  app.notFound((c) =>
    c.json(
      { error: { code: "NOT_FOUND", message: "エンドポイントが見つかりません" } },
      404
    )
  );

  // グローバルエラーハンドラー
  // サブルーターからのエラーは onError で捕捉する必要がある
  app.onError((err, c) => {
    if (err instanceof AppError) {
      return c.json(
        { error: { code: err.code, message: err.message } },
        err.status as 400 | 401 | 403 | 404 | 409 | 500
      );
    }
    return c.json(
      { error: { code: "INTERNAL_ERROR", message: "予期しないエラーが発生しました" } },
      500
    );
  });

  return app;
}

/**
 * API Key 認証ヘッダーを生成
 * @param userId - Discord ユーザーID
 * @param username - Discord ユーザー名
 * @returns ヘッダーオブジェクト
 */
export function authHeaders(
  userId: string = "user-001",
  username: string = "testuser"
): Record<string, string> {
  return {
    "X-API-Key": "test-api-key",
    "X-Discord-User-Id": userId,
    "X-Discord-Username": username,
  };
}

/**
 * 管理者用認証ヘッダーを生成
 * ADMIN_USER_IDS に含まれる admin-user-001 を使用
 * @returns ヘッダーオブジェクト
 */
export function adminHeaders(): Record<string, string> {
  return authHeaders("admin-user-001", "admin");
}
