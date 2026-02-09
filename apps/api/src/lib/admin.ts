/**
 * 管理者チェックユーティリティ
 * 環境変数で定義された管理者ユーザーIDと照合
 */

/**
 * ユーザーが管理者かどうかを判定
 * @param userId - BM ユーザーID
 * @returns 管理者の場合 true
 */
export function isAdmin(userId: string): boolean {
  const adminUserIds = process.env.ADMIN_USER_IDS?.split(",") ?? [];
  return adminUserIds.includes(userId);
}
