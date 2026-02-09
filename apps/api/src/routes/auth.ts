import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { signToken, verifyToken, type JwtPayload } from "../lib/jwt.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { getMemberByDiscordId } from "../lib/core.js";
import { isAdmin } from "../lib/admin.js";
import { isMockMode } from "../db/index.js";
import { mockDb } from "../db/mock.js";
import { ValidationError, NotFoundError, UnauthorizedError } from "../lib/errors.js";
import { apiKeyAuth } from "../middleware/auth.js";
import crypto from "crypto";

/**
 * 認証関連ルート
 * Email/Password 認証 + API Key 経由の登録
 */
const authRoutes = new Hono();

// Cookie name for the JWT token
const AUTH_COOKIE_NAME = "its-bm-auth";

/**
 * Helper to determine if we're in production environment
 */
function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/**
 * Helper to get the frontend URL for redirects
 */
function getFrontendUrl(): string {
  return process.env.FRONTEND_URL || "http://localhost:5173";
}

/**
 * Parse JWT expires in string to seconds
 * Supports: "7d", "24h", "60m", "3600s", "3600"
 */
function parseExpiresIn(expiresIn: string): number {
  const match = expiresIn.match(/^(\d+)(d|h|m|s)?$/);

  if (!match) {
    // Default to 7 days if parsing fails
    return 7 * 24 * 60 * 60;
  }

  const value = parseInt(match[1], 10);
  const unit = match[2] || "s";

  switch (unit) {
    case "d":
      return value * 24 * 60 * 60;
    case "h":
      return value * 60 * 60;
    case "m":
      return value * 60;
    case "s":
    default:
      return value;
  }
}

/**
 * Helper to set auth cookie and return JWT
 */
function setAuthCookie(c: any, payload: JwtPayload): string {
  const token = signToken(payload);
  const expiresIn = process.env.JWT_EXPIRES_IN || "7d";
  const maxAge = parseExpiresIn(expiresIn);

  setCookie(c, AUTH_COOKIE_NAME, token, {
    path: "/",
    httpOnly: true,
    secure: isProduction(),
    sameSite: "Lax",
    maxAge,
  });

  return token;
}

/**
 * POST /auth/register
 * ユーザー登録（API Key認証のみ — Discord Bot から呼ばれる）
 * Body: { discordId: string }
 */
authRoutes.post("/register", apiKeyAuth, async (c) => {
  const body = await c.req.json();
  const { discordId } = body;

  if (!discordId) {
    throw ValidationError("discordId は必須です");
  }

  // Core でメンバー確認
  const member = await getMemberByDiscordId(discordId);
  if (!member) {
    throw NotFoundError("組織メンバーが見つかりません");
  }

  if (isMockMode) {
    // モックモード: mockDb.users に追加
    const existing = mockDb.users.find((u) => u.coreMemberId === member.id);
    if (existing) {
      throw ValidationError("このユーザーは既に登録されています");
    }

    const setupToken = crypto.randomUUID();
    const setupTokenExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const newUser = {
      id: mockDb.generateId(),
      coreMemberId: member.id,
      email: member.email,
      name: member.name,
      passwordHash: null,
      setupToken,
      setupTokenExpiresAt,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    mockDb.users.push(newUser);

    const setupUrl = `${getFrontendUrl()}/setup-password?token=${setupToken}`;
    return c.json({ setupUrl, userId: newUser.id });
  }

  // 本番モード: DB に挿入
  // TODO: Drizzle insert
  throw new Error("Production register not implemented");
});

/**
 * POST /auth/setup-password
 * パスワード設定（setupToken で認証）
 * Body: { token: string, password: string }
 */
authRoutes.post("/setup-password", async (c) => {
  const body = await c.req.json();
  const { token, password } = body;

  if (!token || !password) {
    throw ValidationError("token と password は必須です");
  }

  if (password.length < 8) {
    throw ValidationError("パスワードは8文字以上である必要があります");
  }

  if (isMockMode) {
    const user = mockDb.users.find((u) => u.setupToken === token);
    if (!user) {
      throw NotFoundError("無効なトークンです");
    }
    if (user.setupTokenExpiresAt && user.setupTokenExpiresAt < new Date()) {
      throw ValidationError("トークンの有効期限が切れています");
    }

    user.passwordHash = await hashPassword(password);
    user.setupToken = null;
    user.setupTokenExpiresAt = null;
    user.updatedAt = new Date();

    // JWT 発行してログイン状態に
    const payload: JwtPayload = {
      userId: user.id,
      email: user.email,
      username: user.name,
      isAdmin: isAdmin(user.id),
    };

    setAuthCookie(c, payload);

    return c.json({
      success: true,
      user: {
        userId: user.id,
        email: user.email,
        username: user.name,
        isAdmin: payload.isAdmin,
      },
    });
  }

  // 本番モード: DB 操作
  throw new Error("Production setup-password not implemented");
});

/**
 * POST /auth/login
 * メール + パスワードでログイン
 * Body: { email: string, password: string }
 */
authRoutes.post("/login", async (c) => {
  const body = await c.req.json();
  const { email, password } = body;

  if (!email || !password) {
    throw ValidationError("email と password は必須です");
  }

  if (isMockMode) {
    const user = mockDb.users.find((u) => u.email === email);
    if (!user) {
      throw UnauthorizedError("メールアドレスまたはパスワードが正しくありません");
    }

    if (!user.passwordHash) {
      throw ValidationError("パスワードが設定されていません。パスワード設定リンクを使用してください。");
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      throw UnauthorizedError("メールアドレスまたはパスワードが正しくありません");
    }

    const payload: JwtPayload = {
      userId: user.id,
      email: user.email,
      username: user.name,
      isAdmin: isAdmin(user.id),
    };

    setAuthCookie(c, payload);

    return c.json({
      success: true,
      user: {
        userId: user.id,
        email: user.email,
        username: user.name,
        isAdmin: payload.isAdmin,
      },
    });
  }

  // 本番モード: DB 操作
  throw new Error("Production login not implemented");
});

/**
 * GET /auth/me
 * Returns the current authenticated user's information
 * Returns 401 if not authenticated
 */
authRoutes.get("/me", (c) => {
  const token = getCookie(c, AUTH_COOKIE_NAME);

  if (!token) {
    return c.json(
      {
        error: "Unauthorized",
        message: "Not authenticated",
      },
      401
    );
  }

  const payload = verifyToken(token);

  if (!payload) {
    // Token is invalid or expired, clear the cookie
    deleteCookie(c, AUTH_COOKIE_NAME, {
      path: "/",
    });

    return c.json(
      {
        error: "Unauthorized",
        message: "Invalid or expired token",
      },
      401
    );
  }

  return c.json({
    user: {
      userId: payload.userId,
      email: payload.email,
      username: payload.username,
      isAdmin: payload.isAdmin,
    },
  });
});

/**
 * POST /auth/logout
 * Logs out the user by clearing the authentication cookie
 */
authRoutes.post("/logout", (c) => {
  deleteCookie(c, AUTH_COOKIE_NAME, {
    path: "/",
  });

  return c.json({
    success: true,
    message: "Logged out successfully",
  });
});

export default authRoutes;
