import jwt from "jsonwebtoken";

/**
 * JWT Payload interface for user authentication
 */
export interface JwtPayload {
  discordId: string;
  username: string;
  avatar: string | null;
  roles: string[];
  isAdmin: boolean;
}

/**
 * Get JWT secret from environment variable
 */
function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is not set");
  }
  return secret;
}

/**
 * Get JWT expiration time from environment variable
 * Defaults to "7d" if not set
 */
function getJwtExpiresIn(): string {
  return process.env.JWT_EXPIRES_IN || "7d";
}

/**
 * Sign a JWT token with the given payload
 * @param payload - User data to encode in the token
 * @returns Signed JWT token string
 */
export function signToken(payload: JwtPayload): string {
  const secret = getJwtSecret();
  const expiresIn = getJwtExpiresIn();

  return jwt.sign(payload, secret, {
    expiresIn: expiresIn as jwt.SignOptions["expiresIn"],
    issuer: "its-book-management",
    audience: "its-bm-users",
  });
}

/**
 * Verify and decode a JWT token
 * @param token - JWT token string to verify
 * @returns Decoded payload if valid, null if invalid or expired
 */
export function verifyToken(token: string): JwtPayload | null {
  try {
    const secret = getJwtSecret();
    const decoded = jwt.verify(token, secret, {
      issuer: "its-book-management",
      audience: "its-bm-users",
    }) as JwtPayload & jwt.JwtPayload;

    // Return only the user payload fields
    return {
      discordId: decoded.discordId,
      username: decoded.username,
      avatar: decoded.avatar,
      roles: decoded.roles,
      isAdmin: decoded.isAdmin,
    };
  } catch (error) {
    // Token is invalid, expired, or has wrong issuer/audience
    return null;
  }
}
