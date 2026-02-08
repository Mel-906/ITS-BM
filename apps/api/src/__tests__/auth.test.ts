import { describe, it, expect } from "vitest";
import { createApp, authHeaders } from "./helpers";

describe("認証ミドルウェア", () => {
  it("認証なしでアクセスすると 401 を返す", async () => {
    const app = createApp();
    const res = await app.request("/api/books");
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("無効な API Key でアクセスすると 401 を返す", async () => {
    const app = createApp();
    const res = await app.request("/api/books", {
      headers: {
        "X-API-Key": "invalid-key",
        "X-Discord-User-Id": "user-001",
      },
    });
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("API Key はあるが Discord ID がないと 400 を返す", async () => {
    const app = createApp();
    const res = await app.request("/api/books", {
      headers: {
        "X-API-Key": "test-api-key",
      },
    });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe("BAD_REQUEST");
  });

  it("有効な認証情報でアクセスすると 200 を返す", async () => {
    const app = createApp();
    const res = await app.request("/api/books", {
      headers: authHeaders("user-001", "testuser"),
    });
    expect(res.status).toBe(200);
  });

  it("ヘルスチェックは認証なしでアクセスできる", async () => {
    const app = createApp();
    const res = await app.request("/health");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
  });
});
