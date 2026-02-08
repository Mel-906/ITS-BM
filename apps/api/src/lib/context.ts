import type { Context } from "hono";
import { UnauthorizedError } from "./errors";

/**
 * 認証済みユーザー情報の型
 */
export interface AuthUser {
  discordId: string;
  username: string | null;
  roles: string[];
  isAdmin: boolean;
}

/**
 * コンテキスト変数のキー
 */
export const AUTH_USER_KEY = "authUser";

/**
 * コンテキストからユーザー情報を取得
 * @param c - Hono コンテキスト
 * @returns ユーザー情報（未認証の場合は null）
 */
export function getUser(c: Context): AuthUser | null {
  return c.get(AUTH_USER_KEY) ?? null;
}

/**
 * コンテキストからユーザー情報を取得（必須）
 * 未認証の場合は例外をスロー
 * @param c - Hono コンテキスト
 * @returns ユーザー情報
 * @throws UnauthorizedError - 未認証の場合
 */
export function requireUser(c: Context): AuthUser {
  const user = getUser(c);
  if (!user) {
    throw UnauthorizedError("認証が必要です");
  }
  return user;
}

/**
 * コンテキストにユーザー情報を設定
 * @param c - Hono コンテキスト
 * @param user - ユーザー情報
 */
export function setUser(c: Context, user: AuthUser): void {
  c.set(AUTH_USER_KEY, user);
}
