import { describe, it, expect } from "vitest";
import { createApp, authHeaders, adminHeaders } from "./helpers";

describe("書籍 API", () => {
  describe("GET /api/books - 書籍一覧", () => {
    it("一覧を取得できる", async () => {
      const app = createApp();
      const res = await app.request("/api/books", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toBeInstanceOf(Array);
      expect(body.data.length).toBeGreaterThan(0);
      expect(body.pagination).toBeDefined();
      expect(body.pagination.page).toBe(1);
    });

    it("ページネーションが動作する", async () => {
      const app = createApp();
      const res = await app.request("/api/books?page=1&limit=2", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.length).toBeLessThanOrEqual(2);
      expect(body.pagination.limit).toBe(2);
    });

    it("2ページ目を取得できる", async () => {
      const app = createApp();
      const res = await app.request("/api/books?page=2&limit=3", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.pagination.page).toBe(2);
    });

    it("カテゴリでフィルタリングできる", async () => {
      const app = createApp();
      const res = await app.request("/api/books?category=プログラミング", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      for (const book of body.data) {
        expect(book.category).toBe("プログラミング");
      }
    });

    it("registeredBy でフィルタリングできる", async () => {
      const app = createApp();
      const res = await app.request("/api/books?registeredBy=dev-user-002", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.length).toBeGreaterThan(0);
      for (const book of body.data) {
        expect(book.registeredByDiscordId).toBe("dev-user-002");
      }
    });

    it("ソートパラメータが動作する", async () => {
      const app = createApp();
      const res = await app.request("/api/books?sort=title&order=asc", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.length).toBeGreaterThan(1);
      // タイトル昇順であることを確認
      for (let i = 1; i < body.data.length; i++) {
        expect(body.data[i].title >= body.data[i - 1].title).toBe(true);
      }
    });

    it("各書籍にコピー数が含まれる", async () => {
      const app = createApp();
      const res = await app.request("/api/books", {
        headers: authHeaders(),
      });
      const body = await res.json();
      for (const book of body.data) {
        expect(typeof book.totalCopies).toBe("number");
        expect(typeof book.availableCopies).toBe("number");
      }
    });
  });

  describe("GET /api/books/search - 検索", () => {
    it("キーワードで書籍を検索できる", async () => {
      const app = createApp();
      const res = await app.request("/api/books/search?q=TypeScript", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toBeInstanceOf(Array);
    });

    it("検索キーワードが空だと 400 を返す", async () => {
      const app = createApp();
      const res = await app.request("/api/books/search?q=", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(400);
    });

    it("著者名で検索できる", async () => {
      const app = createApp();
      const res = await app.request("/api/books/search?q=鈴木", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.length).toBeGreaterThan(0);
    });

    it("タグで検索できる", async () => {
      const app = createApp();
      const res = await app.request("/api/books/search?q=Docker", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.length).toBeGreaterThan(0);
    });

    it("検索結果にページネーション情報が含まれる", async () => {
      const app = createApp();
      const res = await app.request("/api/books/search?q=設計&page=1&limit=1", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.pagination).toBeDefined();
      expect(body.pagination.limit).toBe(1);
      expect(body.data.length).toBeLessThanOrEqual(1);
    });
  });

  describe("GET /api/books/:id - 書籍詳細", () => {
    it("存在する書籍の詳細を取得できる", async () => {
      const app = createApp();

      // まず一覧から ID を取得
      const listRes = await app.request("/api/books", {
        headers: authHeaders(),
      });
      const listBody = await listRes.json();
      const bookId = listBody.data[0].id;

      const res = await app.request(`/api/books/${bookId}`, {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toBeDefined();
      expect(body.data.id).toBe(bookId);
      expect(body.data.title).toBeDefined();
    });

    it("存在しない書籍にアクセスすると 404 を返す", async () => {
      const app = createApp();
      const res = await app.request("/api/books/nonexistent-id", {
        headers: authHeaders(),
      });
      expect(res.status).toBe(404);
    });
  });

  describe("POST /api/books - 書籍登録", () => {
    it("新規書籍を登録できる", async () => {
      const app = createApp();
      const res = await app.request("/api/books", {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: "テスト書籍",
          author: "テスト著者",
          publisher: "テスト出版社",
          category: "テスト",
          language: "ja",
        }),
      });
      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.data).toBeDefined();
      expect(body.data.title).toBe("テスト書籍");
      expect(body.isExisting).toBe(false);
    });

    it("タイトルなしだと 400 を返す", async () => {
      const app = createApp();
      const res = await app.request("/api/books", {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          author: "著者だけ",
        }),
      });
      expect(res.status).toBe(400);
    });

    it("不正な ISBN で登録すると 400 を返す", async () => {
      const app = createApp();
      const res = await app.request("/api/books", {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: "ISBN不正テスト",
          isbn: "1234567890123",
        }),
      });
      expect(res.status).toBe(400);
    });

    it("既存 ISBN で登録するとコピーが追加される", async () => {
      const app = createApp();
      // シードデータに存在する ISBN で登録
      const res = await app.request("/api/books", {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          isbn: "9784297138905",
          title: "重複テスト",
        }),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.isExisting).toBe(true);
    });

    it("登録者情報がセットされる", async () => {
      const app = createApp();
      const res = await app.request("/api/books", {
        method: "POST",
        headers: {
          ...authHeaders("registrant-001", "myname"),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: "登録者テスト",
        }),
      });
      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.data.registeredByDiscordId).toBe("registrant-001");
      expect(body.data.registeredByUsername).toBe("myname");
    });
  });

  describe("PUT /api/books/:id - 書籍更新", () => {
    it("登録者本人が書籍を更新できる", async () => {
      const app = createApp();

      // まず書籍を登録
      const createRes = await app.request("/api/books", {
        method: "POST",
        headers: {
          ...authHeaders("user-update-test", "updater"),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: "更新テスト書籍",
          author: "更新前著者",
        }),
      });
      const createBody = await createRes.json();
      const bookId = createBody.data.id;

      // 同じユーザーで更新
      const res = await app.request(`/api/books/${bookId}`, {
        method: "PUT",
        headers: {
          ...authHeaders("user-update-test", "updater"),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          author: "更新後著者",
        }),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.author).toBe("更新後著者");
    });

    it("他人の書籍は権限がないと更新できない", async () => {
      const app = createApp();

      // user-A が書籍を登録
      const createRes = await app.request("/api/books", {
        method: "POST",
        headers: {
          ...authHeaders("user-A", "userA"),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title: "権限テスト書籍" }),
      });
      const createBody = await createRes.json();
      const bookId = createBody.data.id;

      // user-B が更新を試みる
      const res = await app.request(`/api/books/${bookId}`, {
        method: "PUT",
        headers: {
          ...authHeaders("user-B", "userB"),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title: "不正な更新" }),
      });
      expect(res.status).toBe(403);
    });

    it("管理者は他人の書籍を更新できる", async () => {
      const app = createApp();

      // 一般ユーザーが書籍を登録
      const createRes = await app.request("/api/books", {
        method: "POST",
        headers: {
          ...authHeaders("user-C", "userC"),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title: "管理者更新テスト" }),
      });
      const createBody = await createRes.json();
      const bookId = createBody.data.id;

      // 管理者が更新
      const res = await app.request(`/api/books/${bookId}`, {
        method: "PUT",
        headers: {
          ...adminHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title: "管理者による更新" }),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data.title).toBe("管理者による更新");
    });
  });

  describe("DELETE /api/books/:id - 書籍削除", () => {
    it("登録者本人が書籍を削除できる", async () => {
      const app = createApp();

      // 書籍を登録
      const createRes = await app.request("/api/books", {
        method: "POST",
        headers: {
          ...authHeaders("user-delete-test", "deleter"),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title: "削除テスト書籍" }),
      });
      const createBody = await createRes.json();
      const bookId = createBody.data.id;

      // 同じユーザーで削除
      const res = await app.request(`/api/books/${bookId}`, {
        method: "DELETE",
        headers: authHeaders("user-delete-test", "deleter"),
      });
      expect(res.status).toBe(200);
    });

    it("削除した書籍は一覧に表示されない", async () => {
      const app = createApp();

      // 書籍を登録
      const createRes = await app.request("/api/books", {
        method: "POST",
        headers: {
          ...authHeaders("soft-del-user", "softdel"),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title: "論理削除テスト書籍" }),
      });
      const createBody = await createRes.json();
      const bookId = createBody.data.id;

      // 削除
      await app.request(`/api/books/${bookId}`, {
        method: "DELETE",
        headers: authHeaders("soft-del-user", "softdel"),
      });

      // 詳細取得 → 404
      const detailRes = await app.request(`/api/books/${bookId}`, {
        headers: authHeaders(),
      });
      expect(detailRes.status).toBe(404);
    });

    it("他人の書籍は権限がないと削除できない", async () => {
      const app = createApp();

      // user-D が書籍を登録
      const createRes = await app.request("/api/books", {
        method: "POST",
        headers: {
          ...authHeaders("user-D", "userD"),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title: "削除権限テスト" }),
      });
      const createBody = await createRes.json();
      const bookId = createBody.data.id;

      // user-E が削除を試みる
      const res = await app.request(`/api/books/${bookId}`, {
        method: "DELETE",
        headers: authHeaders("user-E", "userE"),
      });
      expect(res.status).toBe(403);
    });
  });
});
