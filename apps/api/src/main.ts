import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { errorHandler } from "./middleware/error";
import { AppError } from "./lib/errors";
import routes from "./routes";
import "dotenv/config";

const app = new Hono();

// グローバルミドルウェア
app.use("*", logger());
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
// サブルーターからスローされたエラーを捕捉
app.onError((err, c) => {
  if (err instanceof AppError) {
    return c.json(
      { error: { code: err.code, message: err.message } },
      err.status as 400 | 401 | 403 | 404 | 409 | 500
    );
  }
  console.error("Unexpected error:", err);
  return c.json(
    { error: { code: "INTERNAL_ERROR", message: "予期しないエラーが発生しました" } },
    500
  );
});

// サーバー起動
const port = Number(process.env.PORT) || 3000;
console.log(`Server is running on http://localhost:${port}`);

serve({
  fetch: app.fetch,
  port,
});

export default app;
