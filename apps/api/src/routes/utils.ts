/**
 * ユーティリティ API ルート
 * ISBN 検索、カテゴリ一覧、統計情報、CSV インポート、表紙画像配信
 */

import { Hono } from "hono";
import { db, books, isMockMode } from "../db/index.js";
import { sql } from "drizzle-orm";
import { auth } from "../middleware/auth.js";
import { requireUser } from "../lib/context.js";
import { NotFoundError, ValidationError } from "../lib/errors.js";
import { validateIsbn, normalizeIsbn } from "../lib/isbn.js";
import { lookupByIsbn } from "../services/openbd.js";
import { readCover } from "../services/coverService.js";
import { getStats } from "../services/statsService.js";
import { importFromCsv } from "../services/importService.js";
import { mockGetCategories } from "../db/mockRepositories.js";

const utilsRoutes = new Hono();

// ============================================================================
// デフォルトカテゴリ
// ============================================================================
const DEFAULT_CATEGORIES = [
  "プログラミング",
  "データベース",
  "ネットワーク",
  "セキュリティ",
  "AI・機械学習",
  "Web開発",
  "モバイル開発",
  "インフラ・クラウド",
  "アルゴリズム・データ構造",
  "OS・システム",
  "ソフトウェア設計",
  "プロジェクト管理",
  "キャリア・ビジネス",
  "数学・統計",
  "電子工作・ハードウェア",
  "その他",
];

// ============================================================================
// GET /api/isbn/:isbn/lookup - ISBN から書籍情報取得
// ============================================================================
utilsRoutes.get("/isbn/:isbn/lookup", async (c) => {
  const isbn = c.req.param("isbn");

  if (!isbn) {
    throw ValidationError("ISBN を指定してください");
  }

  // ISBN のバリデーション
  const isbnError = validateIsbn(isbn);
  if (isbnError) {
    throw ValidationError(isbnError);
  }

  const normalizedIsbn = normalizeIsbn(isbn);
  const book = await lookupByIsbn(normalizedIsbn);

  if (!book) {
    throw NotFoundError("指定された ISBN の書籍が見つかりませんでした");
  }

  return c.json({
    data: book,
  });
});

// ============================================================================
// GET /api/categories - カテゴリ一覧取得
// ============================================================================
utilsRoutes.get("/categories", async (c) => {
  let customCategories: string[] = [];

  if (isMockMode) {
    // モックモードの場合
    customCategories = await mockGetCategories();
  } else {
    // DB から登録されているカテゴリを取得
    const dbCategories = await db!
      .selectDistinct({ category: books.category })
      .from(books)
      .where(sql`${books.category} IS NOT NULL AND ${books.deletedAt} IS NULL`);

    // カスタムカテゴリを抽出
    customCategories = dbCategories
      .map((row) => row.category)
      .filter((cat): cat is string => cat !== null);
  }

  // デフォルト + カスタムで重複排除
  const allCategories = [...new Set([...DEFAULT_CATEGORIES, ...customCategories])];

  // ソート
  allCategories.sort((a, b) => a.localeCompare(b, "ja"));

  return c.json({
    data: {
      categories: allCategories,
      defaultCategories: DEFAULT_CATEGORIES,
    },
  });
});

// ============================================================================
// GET /api/stats - 統計情報取得
// ============================================================================
utilsRoutes.get("/stats", async (c) => {
  const stats = await getStats();

  return c.json({
    data: stats,
  });
});

// ============================================================================
// POST /api/books/import - CSV 一括インポート
// ============================================================================
utilsRoutes.post("/books/import", auth, async (c) => {
  const user = requireUser(c);

  // multipart/form-data からファイルを取得
  const body = await c.req.parseBody();
  const file = body["file"];

  if (!file || !(file instanceof File)) {
    throw ValidationError("CSV ファイルが必要です");
  }

  // ファイルタイプの確認
  if (!file.name.endsWith(".csv") && file.type !== "text/csv") {
    throw ValidationError("CSV ファイル形式のみ対応しています");
  }

  // ファイルサイズの確認（最大 10MB）
  const maxSize = 10 * 1024 * 1024;
  if (file.size > maxSize) {
    throw ValidationError("ファイルサイズは 10MB 以下にしてください");
  }

  const result = await importFromCsv(file, user);

  return c.json({
    data: result,
    message: `インポート完了: ${result.imported}件成功, ${result.skipped}件スキップ, ${result.errors.length}件エラー`,
  });
});

// ============================================================================
// GET /api/covers/:filename - 表紙画像配信
// ============================================================================
utilsRoutes.get("/covers/:filename", async (c) => {
  const filename = c.req.param("filename");

  if (!filename) {
    throw ValidationError("ファイル名を指定してください");
  }

  // パストラバーサル対策
  if (filename.includes("..") || filename.includes("/") || filename.includes("\\")) {
    throw ValidationError("不正なファイル名です");
  }

  const cover = readCover(filename);

  if (!cover) {
    throw NotFoundError("指定された画像が見つかりません");
  }

  // キャッシュヘッダーを設定（1週間）
  return new Response(cover.buffer, {
    status: 200,
    headers: {
      "Content-Type": cover.mimeType,
      "Cache-Control": "public, max-age=604800, immutable",
    },
  });
});

export default utilsRoutes;
