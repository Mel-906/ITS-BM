import { createMiddleware } from "hono/factory";
import { AppError } from "../lib/errors";

/**
 * エラーハンドリングミドルウェア
 * アプリケーション全体のエラーを統一的に処理
 */
export const errorHandler = createMiddleware(async (c, next) => {
  try {
    await next();
  } catch (error) {
    // AppError の場合は適切なレスポンスを返す
    if (error instanceof AppError) {
      return c.json(
        {
          error: {
            code: error.code,
            message: error.message,
          },
        },
        error.status as 400 | 401 | 403 | 404 | 409 | 500
      );
    }

    // 予期しないエラーの場合
    console.error("Unexpected error:", error);

    // 開発環境では詳細なエラー情報を返す
    if (process.env.NODE_ENV === "development") {
      return c.json(
        {
          error: {
            code: "INTERNAL_ERROR",
            message:
              error instanceof Error ? error.message : "予期しないエラーが発生しました",
            stack: error instanceof Error ? error.stack : undefined,
          },
        },
        500
      );
    }

    // 本番環境では汎用的なエラーメッセージを返す
    return c.json(
      {
        error: {
          code: "INTERNAL_ERROR",
          message: "予期しないエラーが発生しました",
        },
      },
      500
    );
  }
});
