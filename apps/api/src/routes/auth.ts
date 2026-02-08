import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { signToken, verifyToken, type JwtPayload } from "../lib/jwt.js";
import {
  getAuthorizationUrl,
  getAccessToken,
  getUser,
  getGuildMemberRoles,
  DiscordApiError,
} from "../lib/discord.js";

/**
 * 認証関連ルート
 * Discord OAuth2 認証フロー
 */
const authRoutes = new Hono();

// Cookie name for the JWT token
const AUTH_COOKIE_NAME = "its-bm-auth";

// Admin role ID from environment variable (optional)
const ADMIN_ROLE_ID = process.env.ADMIN_ROLE_ID;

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
 * GET /auth/discord
 * Initiates Discord OAuth2 flow by redirecting to Discord's authorization page
 */
authRoutes.get("/discord", (c) => {
  try {
    const authUrl = getAuthorizationUrl();
    return c.redirect(authUrl);
  } catch (error) {
    console.error("Failed to generate authorization URL:", error);
    return c.json(
      {
        error: "Configuration error",
        message: "Discord OAuth is not properly configured",
      },
      500
    );
  }
});

/**
 * GET /auth/discord/callback
 * Handles the OAuth2 callback from Discord
 * - Exchanges code for access token
 * - Fetches user information
 * - Fetches guild roles (if GUILD_ID is configured)
 * - Creates JWT and sets it as a cookie
 * - Redirects to frontend
 */
authRoutes.get("/discord/callback", async (c) => {
  const code = c.req.query("code");
  const errorParam = c.req.query("error");
  const errorDescription = c.req.query("error_description");

  // Handle OAuth errors from Discord
  if (errorParam) {
    console.error("Discord OAuth error:", errorParam, errorDescription);
    return c.redirect(
      `${getFrontendUrl()}/login?error=${encodeURIComponent(errorParam)}`
    );
  }

  // Validate code parameter
  if (!code) {
    return c.redirect(
      `${getFrontendUrl()}/login?error=${encodeURIComponent("missing_code")}`
    );
  }

  try {
    // Exchange authorization code for access token
    const accessToken = await getAccessToken(code);

    // Get user information
    const discordUser = await getUser(accessToken);

    // Try to get guild member roles if GUILD_ID is configured
    let roles: string[] = [];
    const guildId = process.env.GUILD_ID;

    if (guildId) {
      try {
        roles = await getGuildMemberRoles(accessToken, guildId);
      } catch (error) {
        // Log but don't fail authentication if role fetch fails
        console.warn("Failed to fetch guild member roles:", error);
      }
    }

    // Determine if user is admin based on roles
    const isAdmin = ADMIN_ROLE_ID ? roles.includes(ADMIN_ROLE_ID) : false;

    // Create JWT payload
    const payload: JwtPayload = {
      discordId: discordUser.id,
      username: discordUser.global_name || discordUser.username,
      avatar: discordUser.avatar,
      roles,
      isAdmin,
    };

    // Sign the JWT
    const token = signToken(payload);

    // Calculate cookie max age from JWT_EXPIRES_IN
    const expiresIn = process.env.JWT_EXPIRES_IN || "7d";
    const maxAge = parseExpiresIn(expiresIn);

    // Set the authentication cookie
    setCookie(c, AUTH_COOKIE_NAME, token, {
      path: "/",
      httpOnly: true,
      secure: isProduction(),
      sameSite: "Lax",
      maxAge,
    });

    // Redirect to frontend
    return c.redirect(getFrontendUrl());
  } catch (error) {
    console.error("OAuth callback error:", error);

    if (error instanceof DiscordApiError) {
      return c.redirect(
        `${getFrontendUrl()}/login?error=${encodeURIComponent("discord_api_error")}`
      );
    }

    return c.redirect(
      `${getFrontendUrl()}/login?error=${encodeURIComponent("authentication_failed")}`
    );
  }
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
      discordId: payload.discordId,
      username: payload.username,
      avatar: payload.avatar,
      avatarUrl: payload.avatar
        ? `https://cdn.discordapp.com/avatars/${payload.discordId}/${payload.avatar}.png`
        : null,
      roles: payload.roles,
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
