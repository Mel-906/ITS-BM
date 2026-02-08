/**
 * カスタムエラークラス
 * アプリケーション全体で統一されたエラーハンドリングを提供
 */
export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number = 400
  ) {
    super(message);
    this.name = "AppError";
  }
}

/**
 * 404 Not Found エラー
 */
export const NotFoundError = (message: string) =>
  new AppError("NOT_FOUND", message, 404);

/**
 * 401 Unauthorized エラー
 */
export const UnauthorizedError = (message: string) =>
  new AppError("UNAUTHORIZED", message, 401);

/**
 * 403 Forbidden エラー
 */
export const ForbiddenError = (message: string) =>
  new AppError("FORBIDDEN", message, 403);

/**
 * 400 Validation エラー
 */
export const ValidationError = (message: string) =>
  new AppError("VALIDATION_ERROR", message, 400);

/**
 * 409 Conflict エラー
 */
export const ConflictError = (message: string) =>
  new AppError("CONFLICT", message, 409);

/**
 * 500 Internal Server エラー
 */
export const InternalError = (message: string) =>
  new AppError("INTERNAL_ERROR", message, 500);
