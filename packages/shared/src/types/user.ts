/**
 * User エンティティ
 */
export interface User {
  discordId: string;
  username: string;
  avatar: string | null;
  roles: string[];
  isAdmin: boolean;
}

/**
 * 認証レスポンス
 */
export interface AuthResponse {
  user: User;
  token: string;
}
