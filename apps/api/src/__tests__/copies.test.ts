import { describe, it, expect } from "vitest";
import { createApp, authHeaders, adminHeaders } from "./helpers";

describe("蔵書（コピー） API", () => {
  /**
   * テスト用に書籍を登録し、その ID を返すヘルパー
   */
  async function createTestBook(app: ReturnType<typeof createApp>, userId = "copy-test-user") {
    const res = await app.request("/api/books", {
      method: "POST",
      headers: {
        ...authHeaders(userId, "copytester"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title: "コピーテスト用書籍",
        author: "テスト著者",
      }),
    });
    const body = await res.json();
    return body.data.id as string;
  }

  describe("POST /api/copies/books/:bookId - コピー追加", () => {
    it("書籍にコピーを追加できる", async () => {
      const app = createApp();
      const bookId = await createTestBook(app);

      const res = await app.request(`/api/copies/books/${bookId}`, {
        method: "POST",
        headers: {
          ...authHeaders("copy-test-user", "copytester"),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          location: "A-1-01",
          condition: "good",
        }),
      });
      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.data).toBeDefined();
      expect(body.data.bookId).toBe(bookId);
      expect(body.data.location).toBe("A-1-01");
    });
  });

  describe("GET /api/copies/books/:bookId - コピー一覧", () => {
    it("書籍のコピー一覧を取得できる", async () => {
      const app = createApp();

      // 一覧からシード済み書籍の ID を取得
      const listRes = await app.request("/api/books", {
        headers: authHeaders(),
      });
      const listBody = await listRes.json();
      const bookId = listBody.data[0].id;

      const res = await app.request(`/api/copies/books/${bookId}`, {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toBeInstanceOf(Array);
      expect(body.count).toBeGreaterThanOrEqual(1);
    });
  });

  describe("PUT /api/copies/:id - コピー更新", () => {
    it("所有者がコピーを更新できる", async () => {
      const app = createApp();
      const bookId = await createTestBook(app, "copy-owner");

      // コピー一覧を取得
      const listRes = await app.request(`/api/copies/books/${bookId}`, {
        headers: authHeaders("copy-owner", "owner"),
      });
      const listBody = await listRes.json();
      const copyId = listBody.data[0].id;

      // 更新
      const res = await app.request(`/api/copies/${copyId}`, {
        method: "PUT",
        headers: {
          ...authHeaders("copy-owner", "owner"),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          location: "B-2-05",
          condition: "fair",
        }),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.location).toBe("B-2-05");
      expect(body.data.condition).toBe("fair");
    });
  });

  describe("DELETE /api/copies/:id - コピー削除", () => {
    it("所有者がコピーを削除できる", async () => {
      const app = createApp();
      const bookId = await createTestBook(app, "copy-deleter");

      // コピー一覧を取得
      const listRes = await app.request(`/api/copies/books/${bookId}`, {
        headers: authHeaders("copy-deleter", "deleter"),
      });
      const listBody = await listRes.json();
      const copyId = listBody.data[0].id;

      // 削除
      const res = await app.request(`/api/copies/${copyId}`, {
        method: "DELETE",
        headers: authHeaders("copy-deleter", "deleter"),
      });
      expect(res.status).toBe(200);
    });

    it("他人のコピーは削除できない", async () => {
      const app = createApp();
      const bookId = await createTestBook(app, "copy-other-owner");

      // コピー一覧を取得
      const listRes = await app.request(`/api/copies/books/${bookId}`, {
        headers: authHeaders("copy-other-owner", "otherowner"),
      });
      const listBody = await listRes.json();
      const copyId = listBody.data[0].id;

      // 別ユーザーで削除を試みる
      const res = await app.request(`/api/copies/${copyId}`, {
        method: "DELETE",
        headers: authHeaders("different-user", "intruder"),
      });
      expect(res.status).toBe(403);
    });
  });
});
