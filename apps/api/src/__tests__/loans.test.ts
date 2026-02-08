import { describe, it, expect } from "vitest";
import { createApp, authHeaders } from "./helpers";

describe("貸出 API", () => {
  /**
   * テスト用に available なコピーの ID を取得するヘルパー
   * シード済みデータから available なコピーを探す
   */
  async function findAvailableCopyId(app: ReturnType<typeof createApp>): Promise<string> {
    // シード済み書籍一覧を取得
    const listRes = await app.request("/api/books", {
      headers: authHeaders(),
    });
    const listBody = await listRes.json();

    // 各書籍のコピーを探して available なものを見つける
    for (const book of listBody.data) {
      const copiesRes = await app.request(`/api/copies/books/${book.id}`, {
        headers: authHeaders(),
      });
      const copiesBody = await copiesRes.json();
      const availableCopy = copiesBody.data.find(
        (c: { status: string }) => c.status === "available"
      );
      if (availableCopy) {
        return availableCopy.id;
      }
    }
    throw new Error("Available copy not found in seed data");
  }

  describe("POST /api/copies/:id/borrow - 貸出", () => {
    it("available なコピーを借りることができる", async () => {
      const app = createApp();
      const copyId = await findAvailableCopyId(app);

      const res = await app.request(`/api/copies/${copyId}/borrow`, {
        method: "POST",
        headers: authHeaders("borrower-001", "borrower"),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.loan_id).toBeDefined();
      expect(body.book_title).toBeDefined();
      expect(body.borrowed_at).toBeDefined();
      expect(body.due_date).toBeDefined();
    });

    it("貸出中のコピーは再度借りることができない", async () => {
      const app = createApp();
      const copyId = await findAvailableCopyId(app);

      // 1回目: 貸出成功
      const res1 = await app.request(`/api/copies/${copyId}/borrow`, {
        method: "POST",
        headers: authHeaders("borrower-002", "borrower2"),
      });
      expect(res1.status).toBe(200);

      // 2回目: 同じコピーを別ユーザーが借りようとする → 409 Conflict
      const res2 = await app.request(`/api/copies/${copyId}/borrow`, {
        method: "POST",
        headers: authHeaders("borrower-003", "borrower3"),
      });
      expect(res2.status).toBe(409);
      const body = await res2.json();
      expect(body.error.code).toBe("CONFLICT");
    });

    it("存在しないコピーを借りようとすると 404 を返す", async () => {
      const app = createApp();
      const res = await app.request("/api/copies/mock-nonexistent-999/borrow", {
        method: "POST",
        headers: authHeaders("borrower-404", "borrower"),
      });
      expect(res.status).toBe(404);
    });

    it("不正な ID 形式だと 400 を返す", async () => {
      const app = createApp();
      const res = await app.request("/api/copies/invalid-format/borrow", {
        method: "POST",
        headers: authHeaders("borrower-bad", "borrower"),
      });
      expect(res.status).toBe(400);
    });
  });

  describe("POST /api/copies/:id/return - 返却", () => {
    it("借りた本を返却できる", async () => {
      const app = createApp();
      const copyId = await findAvailableCopyId(app);

      // まず借りる
      await app.request(`/api/copies/${copyId}/borrow`, {
        method: "POST",
        headers: authHeaders("return-user-001", "returner"),
      });

      // 返却
      const res = await app.request(`/api/copies/${copyId}/return`, {
        method: "POST",
        headers: authHeaders("return-user-001", "returner"),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.loan_id).toBeDefined();
      expect(body.returned_at).toBeDefined();
    });

    it("返却後に再度借りることができる", async () => {
      const app = createApp();
      const copyId = await findAvailableCopyId(app);

      // 借りる
      await app.request(`/api/copies/${copyId}/borrow`, {
        method: "POST",
        headers: authHeaders("reborrow-user", "reborrower"),
      });

      // 返却
      await app.request(`/api/copies/${copyId}/return`, {
        method: "POST",
        headers: authHeaders("reborrow-user", "reborrower"),
      });

      // 再度借りる
      const res = await app.request(`/api/copies/${copyId}/borrow`, {
        method: "POST",
        headers: authHeaders("reborrow-user-2", "reborrower2"),
      });
      expect(res.status).toBe(200);
    });

    it("貸出されていないコピーを返却すると 404 を返す", async () => {
      const app = createApp();
      const copyId = await findAvailableCopyId(app);

      // 借りていないのに返却
      const res = await app.request(`/api/copies/${copyId}/return`, {
        method: "POST",
        headers: authHeaders("return-nobody", "nobody"),
      });
      expect(res.status).toBe(404);
    });

    it("他人が借りた本は権限がないと返却できない", async () => {
      const app = createApp();
      const copyId = await findAvailableCopyId(app);

      // user-X が借りる
      await app.request(`/api/copies/${copyId}/borrow`, {
        method: "POST",
        headers: authHeaders("return-owner", "owner"),
      });

      // user-Y が返却を試みる
      const res = await app.request(`/api/copies/${copyId}/return`, {
        method: "POST",
        headers: authHeaders("return-other", "other"),
      });
      expect(res.status).toBe(403);
    });
  });

  describe("GET /api/loans - 貸出一覧", () => {
    it("貸出一覧を取得できる", async () => {
      const app = createApp();
      const res = await app.request("/api/loans", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.items).toBeInstanceOf(Array);
      expect(body.pagination).toBeDefined();
    });

    it("ページネーションパラメータが動作する", async () => {
      const app = createApp();
      const res = await app.request("/api/loans?page=1&limit=2", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.items.length).toBeLessThanOrEqual(2);
      expect(body.pagination.limit).toBe(2);
    });

    it("status=active でフィルタリングできる", async () => {
      const app = createApp();
      const res = await app.request("/api/loans?status=active", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      for (const item of body.items) {
        expect(item.returned_at).toBeNull();
      }
    });

    it("status=returned でフィルタリングできる", async () => {
      const app = createApp();
      const res = await app.request("/api/loans?status=returned", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      for (const item of body.items) {
        expect(item.returned_at).not.toBeNull();
      }
    });

    it("不正な status パラメータは 400 を返す", async () => {
      const app = createApp();
      const res = await app.request("/api/loans?status=invalid", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(400);
    });

    it("各貸出に書籍情報が含まれる", async () => {
      const app = createApp();
      const res = await app.request("/api/loans", {
        headers: authHeaders(),
      });
      const body = await res.json();
      for (const item of body.items) {
        expect(item.book).toBeDefined();
        expect(item.book.title).toBeDefined();
        expect(item.borrower).toBeDefined();
        expect(item.borrower.discord_id).toBeDefined();
      }
    });
  });

  describe("GET /api/loans/active - 貸出中一覧", () => {
    it("貸出中一覧を取得できる", async () => {
      const app = createApp();
      const res = await app.request("/api/loans/active", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.items).toBeInstanceOf(Array);
      expect(body.count).toBeDefined();
    });

    it("貸出中のもののみ返される", async () => {
      const app = createApp();
      const res = await app.request("/api/loans/active", {
        headers: authHeaders(),
      });
      const body = await res.json();
      for (const item of body.items) {
        expect(item.returned_at).toBeNull();
      }
    });
  });
});
