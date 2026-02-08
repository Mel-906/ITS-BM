import { describe, it, expect } from "vitest";
import { createApp, authHeaders, adminHeaders } from "./helpers";

describe("ユーザー API", () => {
  describe("GET /api/users/:discordId/loans - ユーザー貸出履歴", () => {
    it("自分の貸出履歴を取得できる", async () => {
      const app = createApp();
      // シードデータで貸出履歴がある dev-user-001
      const res = await app.request("/api/users/dev-user-001/loans", {
        headers: authHeaders("dev-user-001", "devuser"),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.items).toBeInstanceOf(Array);
      expect(body.items.length).toBeGreaterThan(0);
      expect(body.pagination).toBeDefined();
    });

    it("管理者は他人の貸出履歴を閲覧できる", async () => {
      const app = createApp();
      const res = await app.request("/api/users/dev-user-002/loans", {
        headers: adminHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.items).toBeInstanceOf(Array);
    });

    it("一般ユーザーは他人の貸出履歴を閲覧できない", async () => {
      const app = createApp();
      const res = await app.request("/api/users/dev-user-002/loans", {
        headers: authHeaders("dev-user-001", "devuser"),
      });
      expect(res.status).toBe(403);
      const body = await res.json();
      expect(body.error.code).toBe("FORBIDDEN");
    });

    it("statusパラメータでフィルタリングできる", async () => {
      const app = createApp();
      const res = await app.request("/api/users/dev-user-001/loans?status=returned", {
        headers: authHeaders("dev-user-001", "devuser"),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.items).toBeInstanceOf(Array);
      // 返却済みのみなので、全て returned_at が設定されている
      for (const item of body.items) {
        expect(item.returned_at).not.toBeNull();
      }
    });
  });

  describe("GET /api/users/:discordId/copies - ユーザー所有蔵書", () => {
    it("ユーザーの所有蔵書一覧を取得できる", async () => {
      const app = createApp();
      // シードデータで蔵書を登録している dev-user-001
      const res = await app.request("/api/users/dev-user-001/copies", {
        headers: authHeaders("dev-user-001", "devuser"),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.items).toBeInstanceOf(Array);
      expect(body.count).toBeDefined();
    });

    it("蔵書がないユーザーは空の配列を返す", async () => {
      const app = createApp();
      const res = await app.request("/api/users/nonexistent-user/copies", {
        headers: authHeaders("nonexistent-user", "nobody"),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.items).toBeInstanceOf(Array);
      expect(body.count).toBe(0);
    });
  });
});
