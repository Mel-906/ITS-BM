import { createMiddleware } from "hono/factory";
import { verify } from "hono/jwt";
import { getCookie } from "hono/cookie";
import { isAdmin } from "../lib/admin";
import { setUser, type AuthUser } from "../lib/context";

/**
 * API Key 認証ミドルウェア（Discord Bot用）
 * X-API-Key ヘッダーで認証し、Discord ユーザー情報をコンテキストに設定
 */
export const apiKeyAuth = createMiddleware(async (c, next) => {
  const apiKey = c.req.header("X-API-Key");

  if (!apiKey || apiKey !== process.env.API_KEY) {
    return c.json(
      { error: { code: "UNAUTHORIZED", message: "無効なAPIキーです" } },
      401
    );
  }

  // Discord ユーザー情報をヘッダーから取得
  const discordId = c.req.header("X-Discord-User-Id");
  const username = c.req.header("X-Discord-Username") ?? null;
  const rolesHeader = c.req.header("X-Discord-Roles");
  const roles = rolesHeader ? rolesHeader.split(",") : [];

  if (!discordId) {
    return c.json(
      {
        error: {
          code: "BAD_REQUEST",
          message: "X-Discord-User-Id ヘッダーが必要です",
        },
      },
      400
    );
  }

  const user: AuthUser = {
    discordId,
    username,
    roles,
    isAdmin: isAdmin(discordId, roles),
  };

  setUser(c, user);
  await next();
});

/**
 * JWT 認証ミドルウェア（Web用）
 * Cookie または Authorization ヘッダーから JWT を取得して検証
 */
export const jwtAuth = createMiddleware(async (c, next) => {
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    return c.json(
      { error: { code: "INTERNAL_ERROR", message: "JWT設定エラー" } },
      500
    );
  }

  // JWT を取得（Cookie優先、なければ Authorization ヘッダー）
  let token = getCookie(c, "its-bm-auth");

  if (!token) {
    const authHeader = c.req.header("Authorization");
    if (authHeader?.startsWith("Bearer ")) {
      token = authHeader.slice(7);
    }
  }

  if (!token) {
    return c.json(
      { error: { code: "UNAUTHORIZED", message: "認証が必要です" } },
      401
    );
  }

  try {
    const payload = await verify(token, jwtSecret);

    const user: AuthUser = {
      discordId: payload.discordId as string,
      username: (payload.username as string) ?? null,
      roles: (payload.roles as string[]) ?? [],
      isAdmin: isAdmin(
        payload.discordId as string,
        (payload.roles as string[]) ?? []
      ),
    };

    setUser(c, user);
    await next();
  } catch {
    return c.json(
      { error: { code: "UNAUTHORIZED", message: "無効なトークンです" } },
      401
    );
  }
});

/**
 * 複合認証ミドルウェア
 * API Key または JWT のどちらかで認証を許可
 */
export const auth = createMiddleware(async (c, next) => {
  const apiKey = c.req.header("X-API-Key");
  const jwtSecret = process.env.JWT_SECRET;

  // API Key 認証を試行
  if (apiKey) {
    if (apiKey !== process.env.API_KEY) {
      return c.json(
        { error: { code: "UNAUTHORIZED", message: "無効なAPIキーです" } },
        401
      );
    }

    const discordId = c.req.header("X-Discord-User-Id");
    const username = c.req.header("X-Discord-Username") ?? null;
    const rolesHeader = c.req.header("X-Discord-Roles");
    const roles = rolesHeader ? rolesHeader.split(",") : [];

    if (!discordId) {
      return c.json(
        {
          error: {
            code: "BAD_REQUEST",
            message: "X-Discord-User-Id ヘッダーが必要です",
          },
        },
        400
      );
    }

    const user: AuthUser = {
      discordId,
      username,
      roles,
      isAdmin: isAdmin(discordId, roles),
    };

    setUser(c, user);
    await next();
    return;
  }

  // JWT 認証を試行
  let token = getCookie(c, "its-bm-auth");

  if (!token) {
    const authHeader = c.req.header("Authorization");
    if (authHeader?.startsWith("Bearer ")) {
      token = authHeader.slice(7);
    }
  }

  if (!token) {
    return c.json(
      { error: { code: "UNAUTHORIZED", message: "認証が必要です" } },
      401
    );
  }

  if (!jwtSecret) {
    return c.json(
      { error: { code: "INTERNAL_ERROR", message: "JWT設定エラー" } },
      500
    );
  }

  try {
    const payload = await verify(token, jwtSecret);

    const user: AuthUser = {
      discordId: payload.discordId as string,
      username: (payload.username as string) ?? null,
      roles: (payload.roles as string[]) ?? [],
      isAdmin: isAdmin(
        payload.discordId as string,
        (payload.roles as string[]) ?? []
      ),
    };

    setUser(c, user);
    await next();
  } catch {
    return c.json(
      { error: { code: "UNAUTHORIZED", message: "無効なトークンです" } },
      401
    );
  }
});
