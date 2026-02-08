/**
 * Discord API client for OAuth2 authentication
 */

const DISCORD_API_BASE = "https://discord.com/api/v10";
const DISCORD_OAUTH_BASE = "https://discord.com/api/oauth2";

/**
 * Discord user data returned from the API
 */
export interface DiscordUser {
  id: string;
  username: string;
  discriminator: string;
  avatar: string | null;
  global_name: string | null;
}

/**
 * Discord OAuth2 token response
 */
interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token: string;
  scope: string;
}

/**
 * Discord API error
 */
export class DiscordApiError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public discordError?: unknown
  ) {
    super(message);
    this.name = "DiscordApiError";
  }
}

/**
 * Get required environment variables with validation
 */
function getEnvVar(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} environment variable is not set`);
  }
  return value;
}

/**
 * Generate the Discord OAuth2 authorization URL
 * @returns The authorization URL to redirect users to
 */
export function getAuthorizationUrl(): string {
  const clientId = getEnvVar("DISCORD_CLIENT_ID");
  const redirectUri = getEnvVar("DISCORD_REDIRECT_URI");

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "identify guilds.members.read",
  });

  return `${DISCORD_OAUTH_BASE}/authorize?${params.toString()}`;
}

/**
 * Exchange an authorization code for an access token
 * @param code - The authorization code from Discord callback
 * @returns The access token
 */
export async function getAccessToken(code: string): Promise<string> {
  const clientId = getEnvVar("DISCORD_CLIENT_ID");
  const clientSecret = getEnvVar("DISCORD_CLIENT_SECRET");
  const redirectUri = getEnvVar("DISCORD_REDIRECT_URI");

  const params = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
  });

  const response = await fetch(`${DISCORD_API_BASE}/oauth2/token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new DiscordApiError(
      "Failed to exchange authorization code for access token",
      response.status,
      error
    );
  }

  const data = (await response.json()) as TokenResponse;
  return data.access_token;
}

/**
 * Get the authenticated user's information
 * @param accessToken - The OAuth2 access token
 * @returns The Discord user object
 */
export async function getUser(accessToken: string): Promise<DiscordUser> {
  const response = await fetch(`${DISCORD_API_BASE}/users/@me`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new DiscordApiError(
      "Failed to fetch user information",
      response.status,
      error
    );
  }

  return (await response.json()) as DiscordUser;
}

/**
 * Get the user's roles in a specific guild
 * @param accessToken - The OAuth2 access token
 * @param guildId - The Discord guild (server) ID
 * @returns Array of role IDs the user has in the guild
 */
export async function getGuildMemberRoles(
  accessToken: string,
  guildId: string
): Promise<string[]> {
  const response = await fetch(
    `${DISCORD_API_BASE}/users/@me/guilds/${guildId}/member`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!response.ok) {
    // User might not be in the guild, return empty roles
    if (response.status === 404) {
      return [];
    }

    const error = await response.json().catch(() => ({}));
    throw new DiscordApiError(
      "Failed to fetch guild member roles",
      response.status,
      error
    );
  }

  const data = (await response.json()) as { roles?: string[] };
  return data.roles || [];
}
