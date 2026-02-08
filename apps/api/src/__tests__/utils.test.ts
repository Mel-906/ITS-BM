import { describe, it, expect } from "vitest";
import { createApp, authHeaders } from "./helpers";

describe("ユーティリティ API", () => {
  describe("GET /api/categories - カテゴリ一覧", () => {
    it("カテゴリ一覧を取得できる", async () => {
      const app = createApp();
      const res = await app.request("/api/categories", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toBeDefined();
      expect(body.data.categories).toBeInstanceOf(Array);
      expect(body.data.defaultCategories).toBeInstanceOf(Array);
      expect(body.data.categories.length).toBeGreaterThan(0);
    });

    it("デフォルトカテゴリが含まれる", async () => {
      const app = createApp();
      const res = await app.request("/api/categories", {
        headers: authHeaders(),
      });
      const body = await res.json();
      expect(body.data.defaultCategories).toContain("プログラミング");
      expect(body.data.defaultCategories).toContain("データベース");
      expect(body.data.defaultCategories).toContain("Web開発");
    });

    it("シードデータのカテゴリも含まれる", async () => {
      const app = createApp();
      const res = await app.request("/api/categories", {
        headers: authHeaders(),
      });
      const body = await res.json();
      const categories: string[] = body.data.categories;
      expect(categories).toContain("ソフトウェア設計");
      expect(categories).toContain("インフラ・クラウド");
    });
  });

  describe("GET /api/stats - 統計情報", () => {
    it("統計情報を取得できる", async () => {
      const app = createApp();
      const res = await app.request("/api/stats", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toBeDefined();
      expect(typeof body.data.totalBooks).toBe("number");
      expect(typeof body.data.totalCopies).toBe("number");
      expect(typeof body.data.borrowedCopies).toBe("number");
      expect(typeof body.data.uniqueRegistrants).toBe("number");
    });

    it("シードデータの数が反映されている", async () => {
      const app = createApp();
      const res = await app.request("/api/stats", {
        headers: authHeaders(),
      });
      const body = await res.json();
      expect(body.data.totalBooks).toBeGreaterThanOrEqual(6);
      expect(body.data.totalCopies).toBeGreaterThan(0);
      expect(body.data.uniqueRegistrants).toBeGreaterThanOrEqual(2);
    });
  });

  describe("GET /api/isbn/:isbn/lookup - ISBN 検索", () => {
    it("不正な ISBN でリクエストすると 400 を返す", async () => {
      const app = createApp();
      const res = await app.request("/api/isbn/12345/lookup", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.code).toBe("VALIDATION_ERROR");
    });

    it("桁数は合うがチェックディジットが不正な ISBN-13 は 400 を返す", async () => {
      const app = createApp();
      const res = await app.request("/api/isbn/9784297138900/lookup", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(400);
      const body = await res.json();
      expect(body.error.code).toBe("VALIDATION_ERROR");
    });
  });

  describe("POST /api/books/import - CSV インポート", () => {
    it("認証なしだと 401 を返す", async () => {
      const app = createApp();
      const res = await app.request("/api/books/import", {
        method: "POST",
      });
      expect(res.status).toBe(401);
    });

    it("ファイルなしだと 400 を返す", async () => {
      const app = createApp();
      const formData = new FormData();
      const res = await app.request("/api/books/import", {
        method: "POST",
        headers: authHeaders(),
        body: formData,
      });
      expect(res.status).toBe(400);
    });
  });
});
