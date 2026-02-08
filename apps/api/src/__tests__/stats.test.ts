import { describe, it, expect } from "vitest";
import { createApp, authHeaders, adminHeaders } from "./helpers";

describe("統計 API", () => {
  describe("GET /api/stats/loans/me - 自分の貸出統計", () => {
    it("自分の貸出統計を取得できる", async () => {
      const app = createApp();
      // シード済みデータで貸出履歴がある dev-user-001 を使用
      const res = await app.request("/api/stats/loans/me", {
        headers: authHeaders("dev-user-001", "devuser"),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toBeDefined();
      expect(body.data.totalLoans).toBeDefined();
      expect(body.data.activeLoans).toBeDefined();
      expect(body.data.loansByCategory).toBeInstanceOf(Array);
      expect(body.data.bookLoanCounts).toBeInstanceOf(Array);
    });

    it("貸出履歴がないユーザーでも統計を取得できる", async () => {
      const app = createApp();
      const res = await app.request("/api/stats/loans/me", {
        headers: authHeaders("new-user-no-loans", "newuser"),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.totalLoans).toBe(0);
      expect(body.data.activeLoans).toBe(0);
    });
  });

  describe("GET /api/stats/loans - 全体貸出統計（管理者のみ）", () => {
    it("管理者は全体統計を取得できる", async () => {
      const app = createApp();
      const res = await app.request("/api/stats/loans", {
        headers: adminHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toBeDefined();
      expect(body.data.userLoansByCategory).toBeInstanceOf(Array);
      expect(body.data.bookLoanCounts).toBeInstanceOf(Array);
    });

    it("一般ユーザーは全体統計にアクセスすると 403 を返す", async () => {
      const app = createApp();
      const res = await app.request("/api/stats/loans", {
        headers: authHeaders("normal-user", "normaluser"),
      });
      expect(res.status).toBe(403);
      const body = await res.json();
      expect(body.error.code).toBe("FORBIDDEN");
    });
  });
});
