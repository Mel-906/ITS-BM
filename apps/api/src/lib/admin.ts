/**
 * 管理者チェックユーティリティ
 * 環境変数で定義された管理者ユーザーID・ロール名と照合
 */

/**
 * ユーザーが管理者かどうかを判定
 * @param userId - Discord ユーザーID
 * @param roles - ユーザーが持つロール名の配列
 * @returns 管理者の場合 true
 */
export function isAdmin(userId: string, roles: string[]): boolean {
  const adminUserIds = process.env.ADMIN_USER_IDS?.split(",") ?? [];
  const adminRoleNames = process.env.ADMIN_ROLE_NAMES?.split(",") ?? [];

  // ユーザーIDで管理者判定
  if (adminUserIds.includes(userId)) {
    return true;
  }

  // ロール名で管理者判定
  if (roles.some((role) => adminRoleNames.includes(role))) {
    return true;
  }

  return false;
}
