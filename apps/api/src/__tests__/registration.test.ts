import { describe, it, expect, beforeEach } from "vitest";
import { createApp, authHeaders } from "./helpers";
import { mockDb } from "../db/mock";

/**
 * ユーザー登録フローのテスト
 * Bot(API Key) → POST /auth/register → POST /auth/setup-password → POST /auth/login
 */
describe("ユーザー登録フロー", () => {
  // 各テストの前に mockDb をリセット（テスト間の副作用を防ぐ）
  beforeEach(() => {
    mockDb.reset();
  });
  // ── POST /auth/register ─────────────────────────────

  describe("POST /auth/register - ユーザー登録", () => {
    it("API Key なしだと 401 を返す", async () => {
      const app = createApp();
      const res = await app.request("/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discordId: "discord-new-user" }),
      });
      expect(res.status).toBe(401);
    });

    it("discordId が空だと 400 を返す", async () => {
      const app = createApp();
      const res = await app.request("/auth/register", {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({}),
      });
      expect(res.status).toBe(400);
    });

    it("Core に存在しない discordId だと 404 を返す", async () => {
      const app = createApp();
      const res = await app.request("/auth/register", {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ discordId: "nonexistent-discord-id" }),
      });
      expect(res.status).toBe(404);
    });

    it("有効な discordId で登録すると setupUrl を返す", async () => {
      const app = createApp();
      const res = await app.request("/auth/register", {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ discordId: "discord-new-user" }),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.setupUrl).toBeDefined();
      expect(body.setupUrl).toContain("/setup-password?token=");
      expect(body.userId).toBeDefined();
    });

    it("同じ discordId で二重登録すると 400 を返す", async () => {
      const app = createApp();

      // 1回目: 成功
      await app.request("/auth/register", {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ discordId: "discord-new-user" }),
      });

      // 2回目: 重複エラー
      const res = await app.request("/auth/register", {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ discordId: "discord-new-user" }),
      });
      expect(res.status).toBe(400);
    });
  });

  // ── POST /auth/setup-password ────────────────────────

  describe("POST /auth/setup-password - パスワード設定", () => {
    it("無効なトークンだと 404 を返す", async () => {
      const app = createApp();
      const res = await app.request("/auth/setup-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: "invalid-token", password: "securepassword" }),
      });
      expect(res.status).toBe(404);
    });

    it("パスワードが短すぎると 400 を返す", async () => {
      const app = createApp();
      const res = await app.request("/auth/setup-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: "some-token", password: "short" }),
      });
      expect(res.status).toBe(400);
    });

    it("token / password が未指定だと 400 を返す", async () => {
      const app = createApp();
      const res = await app.request("/auth/setup-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      expect(res.status).toBe(400);
    });

    it("有効なトークンでパスワードを設定できる", async () => {
      const app = createApp();

      // まず登録して setupUrl を取得
      const registerRes = await app.request("/auth/register", {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ discordId: "discord-new-user" }),
      });
      const { setupUrl } = await registerRes.json();
      const token = new URL(setupUrl).searchParams.get("token")!;

      // パスワードを設定
      const res = await app.request("/auth/setup-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password: "mypassword123" }),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.user.email).toBe("newuser@example.com");
      expect(body.user.username).toBe("新規テストユーザー");

      // レスポンスに Set-Cookie (JWT) が含まれる
      const setCookie = res.headers.get("set-cookie");
      expect(setCookie).toContain("its-bm-auth=");
    });

    it("同じトークンを二度使うと 404 を返す", async () => {
      const app = createApp();

      // 登録
      const registerRes = await app.request("/auth/register", {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ discordId: "discord-new-user" }),
      });
      const { setupUrl } = await registerRes.json();
      const token = new URL(setupUrl).searchParams.get("token")!;

      // 1回目: 成功
      await app.request("/auth/setup-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password: "mypassword123" }),
      });

      // 2回目: トークンは消費済み
      const res = await app.request("/auth/setup-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password: "anotherpassword" }),
      });
      expect(res.status).toBe(404);
    });
  });

  // ── POST /auth/login ─────────────────────────────────

  describe("POST /auth/login - ログイン", () => {
    it("email / password が未指定だと 400 を返す", async () => {
      const app = createApp();
      const res = await app.request("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      expect(res.status).toBe(400);
    });

    it("存在しないメールアドレスだと 401 を返す", async () => {
      const app = createApp();
      const res = await app.request("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "nobody@example.com", password: "password" }),
      });
      expect(res.status).toBe(401);
    });

    it("パスワード未設定のユーザーでログインすると 400 を返す", async () => {
      const app = createApp();

      // 登録だけしてパスワードは未設定のまま
      await app.request("/auth/register", {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ discordId: "discord-new-user" }),
      });

      // ログイン試行 → パスワード未設定
      const res = await app.request("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "newuser@example.com", password: "anything" }),
      });
      expect(res.status).toBe(400);
    });

    it("間違ったパスワードだと 401 を返す", async () => {
      const app = createApp();

      // 登録 → パスワード設定
      const registerRes = await app.request("/auth/register", {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ discordId: "discord-new-user" }),
      });
      const { setupUrl } = await registerRes.json();
      const token = new URL(setupUrl).searchParams.get("token")!;

      await app.request("/auth/setup-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password: "correctpassword" }),
      });

      // 間違ったパスワードでログイン
      const res = await app.request("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "newuser@example.com", password: "wrongpassword" }),
      });
      expect(res.status).toBe(401);
    });
  });

  // ── 一連のフロー ─────────────────────────────────────

  describe("E2E: register → setup-password → login → me", () => {
    it("フルフローが正常に動作する", async () => {
      const app = createApp();

      // Step 1: Bot が register を呼ぶ
      const registerRes = await app.request("/auth/register", {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ discordId: "discord-new-user" }),
      });
      expect(registerRes.status).toBe(200);
      const { setupUrl, userId } = await registerRes.json();
      expect(setupUrl).toContain("token=");
      const token = new URL(setupUrl).searchParams.get("token")!;

      // Step 2: ユーザーがパスワードを設定
      const setupRes = await app.request("/auth/setup-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password: "mysecurepassword" }),
      });
      expect(setupRes.status).toBe(200);
      const setupBody = await setupRes.json();
      expect(setupBody.user.email).toBe("newuser@example.com");
      expect(setupBody.user.username).toBe("新規テストユーザー");

      // setup-password のレスポンスに JWT Cookie が付く
      const setupCookie = setupRes.headers.get("set-cookie")!;
      expect(setupCookie).toContain("its-bm-auth=");

      // Step 3: Cookie を使って /auth/me にアクセスできる
      const jwtMatch = setupCookie.match(/its-bm-auth=([^;]+)/);
      const jwt = jwtMatch![1];

      const meRes = await app.request("/auth/me", {
        headers: { Cookie: `its-bm-auth=${jwt}` },
      });
      expect(meRes.status).toBe(200);
      const meBody = await meRes.json();
      expect(meBody.user.email).toBe("newuser@example.com");
      expect(meBody.user.username).toBe("新規テストユーザー");
      expect(meBody.user.userId).toBe(userId);

      // Step 4: 一度ログアウト
      await app.request("/auth/logout", { method: "POST" });

      // Step 5: メール + パスワードで再ログイン
      const loginRes = await app.request("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "newuser@example.com",
          password: "mysecurepassword",
        }),
      });
      expect(loginRes.status).toBe(200);
      const loginBody = await loginRes.json();
      expect(loginBody.success).toBe(true);
      expect(loginBody.user.email).toBe("newuser@example.com");

      // ログイン後の Cookie で /auth/me にアクセスできる
      const loginCookie = loginRes.headers.get("set-cookie")!;
      const loginJwt = loginCookie.match(/its-bm-auth=([^;]+)/)![1];

      const meRes2 = await app.request("/auth/me", {
        headers: { Cookie: `its-bm-auth=${loginJwt}` },
      });
      expect(meRes2.status).toBe(200);
      const meBody2 = await meRes2.json();
      expect(meBody2.user.email).toBe("newuser@example.com");
    });
  });
});
