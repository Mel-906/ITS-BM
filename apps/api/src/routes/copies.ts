import { Hono } from "hono";
import { auth } from "../middleware/auth.js";
import { requireUser } from "../lib/context.js";
import {
  getCopiesByBookId,
  createCopy,
  updateCopy,
  deleteCopy,
} from "../services/copyService.js";

/**
 * 蔵書（Book Copies）ルート
 * ベースパス: /api/copies
 */
const copiesApp = new Hono();

// 全ルートに認証を適用
copiesApp.use("*", auth);

// ============================================================================
// 書籍に紐づく蔵書ルート
// 実際のパス: /api/copies/books/:bookId
// ============================================================================

/**
 * GET /api/copies/books/:bookId
 * 指定した書籍の蔵書一覧を取得
 * - deletedAt IS NULL のみ
 * - 各 copy の現在の貸出情報を含む
 */
copiesApp.get("/books/:bookId", auth, async (c) => {
  const bookId = c.req.param("bookId");
  const copies = await getCopiesByBookId(bookId);

  return c.json({
    data: copies,
    count: copies.length,
  });
});

/**
 * POST /api/copies/books/:bookId
 * 書籍に新しい蔵書を追加
 * - copyNumber は自動採番（既存の最大 + 1）
 * - 所有者情報をセット可能
 * - audit_log に記録
 */
copiesApp.post("/books/:bookId", auth, async (c) => {
  const bookId = c.req.param("bookId");
  const user = requireUser(c);
  const body = await c.req.json();

  const newCopy = await createCopy(
    bookId,
    {
      location: body.location,
      condition: body.condition,
      notes: body.notes,
      status: body.status,
      ownerDiscordId: body.ownerDiscordId,
      ownerDiscordUsername: body.ownerDiscordUsername,
      isDonated: body.isDonated,
    },
    user
  );

  return c.json(
    {
      data: newCopy,
      message: "蔵書を追加しました",
    },
    201
  );
});

// ============================================================================
// 蔵書単体ルート
// 実際のパス: /api/copies/:id
// ============================================================================

/**
 * PUT /api/copies/:id
 * 蔵書を更新
 * - 所有者本人または管理者のみ許可
 * - location, condition, notes, status 等を更新
 * - audit_log に記録
 */
copiesApp.put("/:id", auth, async (c) => {
  const id = c.req.param("id");
  const user = requireUser(c);
  const body = await c.req.json();

  const updatedCopy = await updateCopy(
    id,
    {
      location: body.location,
      condition: body.condition,
      notes: body.notes,
      status: body.status,
      ownerDiscordId: body.ownerDiscordId,
      ownerDiscordUsername: body.ownerDiscordUsername,
      isDonated: body.isDonated,
    },
    user
  );

  return c.json({
    data: updatedCopy,
    message: "蔵書を更新しました",
  });
});

/**
 * DELETE /api/copies/:id
 * 蔵書を削除（論理削除）
 * - 所有者本人または管理者のみ許可
 * - deletedAt をセット
 * - audit_log に記録
 */
copiesApp.delete("/:id", auth, async (c) => {
  const id = c.req.param("id");
  const user = requireUser(c);

  await deleteCopy(id, user);

  return c.json({
    message: "蔵書を削除しました",
  });
});

export default copiesApp;
