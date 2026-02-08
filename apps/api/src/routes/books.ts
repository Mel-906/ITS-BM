import { Hono } from "hono";
import { auth } from "../middleware/auth";
import { requireUser } from "../lib/context";
import * as bookService from "../services/bookService";

// ============================================================================
// Router Setup
// ============================================================================

const booksRouter = new Hono();

// 全エンドポイントに認証を適用
booksRouter.use("*", auth);

// ============================================================================
// GET /api/books - 書籍一覧
// ============================================================================

booksRouter.get("/", async (c) => {
  const page = parseInt(c.req.query("page") ?? "1", 10);
  const limit = parseInt(c.req.query("limit") ?? "20", 10);
  const sortParam = c.req.query("sort");
  const order = c.req.query("order") as "asc" | "desc" | undefined;
  const category = c.req.query("category");
  const q = c.req.query("q");
  const registeredBy = c.req.query("registeredBy");

  // sortのバリデーション
  const validSortFields = ["id", "isbn", "title", "author", "publisher", "publishedDate", "category", "pageCount", "language", "createdAt", "updatedAt"];
  const sort = sortParam && validSortFields.includes(sortParam)
    ? sortParam as "id" | "isbn" | "title" | "author" | "publisher" | "publishedDate" | "category" | "pageCount" | "language" | "createdAt" | "updatedAt"
    : undefined;

  const result = await bookService.getBooks({
    page,
    limit,
    sort,
    order,
    category,
    q,
    registeredBy,
  });

  return c.json(result);
});

// ============================================================================
// GET /api/books/search - キーワード検索
// ============================================================================

booksRouter.get("/search", async (c) => {
  const query = c.req.query("q") ?? "";
  const page = parseInt(c.req.query("page") ?? "1", 10);
  const limit = parseInt(c.req.query("limit") ?? "20", 10);

  const result = await bookService.searchBooks(query, { page, limit });

  return c.json(result);
});

// ============================================================================
// GET /api/books/:id - 書籍詳細
// ============================================================================

booksRouter.get("/:id", async (c) => {
  const id = c.req.param("id");

  const book = await bookService.getBookById(id);

  return c.json({ data: book });
});

// ============================================================================
// POST /api/books - 書籍登録
// ============================================================================

booksRouter.post("/", async (c) => {
  const user = requireUser(c);
  const body = await c.req.json();

  const { book, isExisting } = await bookService.createBook(body, user);

  return c.json(
    {
      data: book,
      message: isExisting
        ? "既存の書籍にコピーを追加しました"
        : "書籍を登録しました",
      isExisting,
    },
    isExisting ? 200 : 201
  );
});

// ============================================================================
// PUT /api/books/:id - 書籍更新
// ============================================================================

booksRouter.put("/:id", async (c) => {
  const user = requireUser(c);
  const id = c.req.param("id");
  const body = await c.req.json();

  const book = await bookService.updateBook(id, body, user);

  return c.json({
    data: book,
    message: "書籍を更新しました",
  });
});

// ============================================================================
// DELETE /api/books/:id - 書籍削除（論理削除）
// ============================================================================

booksRouter.delete("/:id", async (c) => {
  const user = requireUser(c);
  const id = c.req.param("id");

  await bookService.deleteBook(id, user);

  return c.json({
    message: "書籍を削除しました",
  });
});

export default booksRouter;
