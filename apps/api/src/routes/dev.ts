/**
 * 開発用ルート
 * 本番環境では無効化される
 */
import { Hono } from "hono";
import { setCookie } from "hono/cookie";
import { signToken } from "../lib/jwt.js";

const devRoutes = new Hono();

// 開発環境チェック
const isDev = process.env.NODE_ENV !== "production";

/**
 * GET /auth/dev/login
 * 開発用ログイン - Discord認証をバイパス
 */
devRoutes.get("/auth/dev/login", async (c) => {
  if (!isDev) {
    return c.json({ error: { code: "FORBIDDEN", message: "開発環境でのみ利用可能です" } }, 403);
  }

  // 開発用ユーザー情報
  const devUser = {
    discordId: "dev-user-001",
    username: "開発ユーザー",
    avatar: null,
    roles: ["Developer"],
    isAdmin: true,
  };

  // JWTトークンを生成
  const token = signToken(devUser);

  // Cookieにトークンをセット
  setCookie(c, "its-bm-auth", token, {
    httpOnly: true,
    secure: false, // 開発環境ではHTTPでもOK
    sameSite: "Lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7日間
  });

  // フロントエンドにリダイレクト
  return c.redirect("/");
});

/**
 * GET /auth/dev/users
 * 開発用ユーザー一覧（切り替え用）
 */
devRoutes.get("/auth/dev/users", async (c) => {
  if (!isDev) {
    return c.json({ error: { code: "FORBIDDEN", message: "開発環境でのみ利用可能です" } }, 403);
  }

  const users = [
    { id: "dev-user-001", name: "開発ユーザー（管理者）", isAdmin: true },
    { id: "dev-user-002", name: "一般ユーザー", isAdmin: false },
    { id: "dev-user-003", name: "テストユーザー", isAdmin: false },
  ];

  return c.json({ users });
});

/**
 * POST /auth/dev/switch/:userId
 * 開発用ユーザー切り替え
 */
devRoutes.post("/auth/dev/switch/:userId", async (c) => {
  if (!isDev) {
    return c.json({ error: { code: "FORBIDDEN", message: "開発環境でのみ利用可能です" } }, 403);
  }

  const userId = c.req.param("userId");

  const userMap: Record<string, { username: string; isAdmin: boolean; roles: string[]; avatar: string | null }> = {
    "dev-user-001": { username: "開発ユーザー", isAdmin: true, roles: ["Developer", "Admin"], avatar: null },
    "dev-user-002": { username: "一般ユーザー", isAdmin: false, roles: ["Member"], avatar: null },
    "dev-user-003": { username: "テストユーザー", isAdmin: false, roles: ["Member"], avatar: null },
  };

  const user = userMap[userId];
  if (!user) {
    return c.json({ error: { code: "NOT_FOUND", message: "ユーザーが見つかりません" } }, 404);
  }

  const token = signToken({
    discordId: userId,
    username: user.username,
    avatar: user.avatar,
    roles: user.roles,
    isAdmin: user.isAdmin,
  });

  setCookie(c, "its-bm-auth", token, {
    httpOnly: true,
    secure: false,
    sameSite: "Lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return c.json({ success: true, user: { discordId: userId, ...user } });
});

export default devRoutes;
