/**
 * User エンティティ
 */
export interface User {
  userId: string;
  email: string;
  username: string;
  isAdmin: boolean;
  needsPasswordSetup?: boolean;
}

/**
 * 認証レスポンス
 */
export interface AuthResponse {
  user: User;
  token: string;
}
