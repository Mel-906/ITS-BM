# 新規ルート（エンドポイント）の追加手順

本プロジェクトでは、API エンドポイントを追加する際に **Route → Service → Repository** の3層構造に従います。

## 目次

1. [全体の流れ](#全体の流れ)
2. [Step 1: DB スキーマの定義](#step-1-db-スキーマの定義)
3. [Step 2: モックデータの追加](#step-2-モックデータの追加)
4. [Step 3: モックリポジトリの実装](#step-3-モックリポジトリの実装)
5. [Step 4: リポジトリの実装](#step-4-リポジトリの実装)
6. [Step 5: サービスの実装](#step-5-サービスの実装)
7. [Step 6: ルートの実装](#step-6-ルートの実装)
8. [Step 7: ルートのマウント](#step-7-ルートのマウント)
9. [Step 8: テストの作成](#step-8-テストの作成)
10. [注意事項](#注意事項)

---

## 全体の流れ

```
リクエスト
  → Route (ルーティング・認証・リクエスト解析)
    → Service (バリデーション・ビジネスロジック・権限チェック)
      → Repository (DB アクセス・モック分岐)
        → DB / MockDB
```

関連ファイルの配置:

```
apps/api/src/
├── routes/          # ルート定義
│   ├── index.ts     # ルート集約・マウント
│   └── myFeature.ts # 新規ルートファイル
├── services/        # ビジネスロジック
│   └── myService.ts
├── repositories/    # データアクセス
│   └── myRepository.ts
├── db/
│   ├── schema.ts           # Drizzle スキーマ定義
│   ├── mock.ts             # モック DB (インメモリ)
│   └── mockRepositories.ts # モックリポジトリ実装
├── middleware/
│   ├── auth.ts      # 認証ミドルウェア
│   └── error.ts     # エラーハンドラ
├── lib/
│   ├── context.ts   # AuthUser 型・ユーザー取得
│   └── errors.ts    # AppError クラス群
└── __tests__/
    └── myFeature.test.ts
```

---

## Step 1: DB スキーマの定義

新しいテーブルが必要な場合、`apps/api/src/db/schema.ts` に追加します。

```typescript
// apps/api/src/db/schema.ts

export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
    bookId: uuid("book_id").notNull().references(() => books.id),
    discordUserId: varchar("discord_user_id", { length: 20 }).notNull(),
    discordUsername: varchar("discord_username", { length: 100 }),
    rating: integer("rating").notNull(),        // 1-5
    comment: text("comment"),
    deletedAt: timestamp("deleted_at"),          // 論理削除用（必須）
    createdAt: timestamp("created_at").default(sql`NOW()`),
    updatedAt: timestamp("updated_at").default(sql`NOW()`),
  },
  (table) => ({
    bookIdIdx: index("reviews_book_id_idx").on(table.bookId),
    discordUserIdIdx: index("reviews_discord_user_id_idx").on(table.discordUserId),
    deletedAtIdx: index("reviews_deleted_at_idx").on(table.deletedAt),
  })
);

// リレーション定義
export const reviewsRelations = relations(reviews, ({ one }) => ({
  book: one(books, {
    fields: [reviews.bookId],
    references: [books.id],
  }),
}));

// 型エクスポート
export type Review = typeof reviews.$inferSelect;
export type NewReview = typeof reviews.$inferInsert;
```

ルール:
- 全テーブルに `deletedAt` フィールドを含める（論理削除）
- `id` は UUID、`default(sql\`gen_random_uuid()\`)` を使用
- 型は `$inferSelect` / `$inferInsert` で推論してエクスポート

---

## Step 2: モックデータの追加

`apps/api/src/db/mock.ts` にモック用の型とシードデータを追加します。

```typescript
// apps/api/src/db/mock.ts

// 型定義を追加
export interface MockReview {
  id: string;
  bookId: string;
  discordUserId: string;
  discordUsername: string | null;
  rating: number;
  comment: string | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// MockDatabase クラスに配列を追加
class MockDatabase {
  books: MockBook[] = [];
  copies: MockCopy[] = [];
  loans: MockLoan[] = [];
  reviews: MockReview[] = [];  // ← 追加
  auditLogs: any[] = [];

  // seed() 内にテストデータを追加
  seed() {
    // ... 既存のシード処理 ...

    // レビューのシードデータ
    this.reviews.push({
      id: this.generateId(),
      bookId: this.books[0].id,
      discordUserId: "dev-user-001",
      discordUsername: "開発ユーザー",
      rating: 5,
      comment: "とても良い本です",
      deletedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }
}
```

---

## Step 3: モックリポジトリの実装

`apps/api/src/db/mockRepositories.ts` にモック用のデータ操作関数を追加します。

```typescript
// apps/api/src/db/mockRepositories.ts

export async function mockFindReviewsByBookId(bookId: string): Promise<MockReview[]> {
  return mockDb.reviews.filter(
    (r) => r.bookId === bookId && r.deletedAt === null
  );
}

export async function mockInsertReview(
  data: Omit<MockReview, "id" | "createdAt" | "updatedAt" | "deletedAt">
): Promise<MockReview> {
  const review: MockReview = {
    ...data,
    id: mockDb.generateId(),
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  mockDb.reviews.push(review);
  return review;
}
```

---

## Step 4: リポジトリの実装

`apps/api/src/repositories/` に新規ファイルを作成します。
各関数の先頭で **`isMockMode` を確認してモック実装に分岐** します。

```typescript
// apps/api/src/repositories/reviewRepository.ts

import { eq, and, isNull } from "drizzle-orm";
import { db, reviews, isMockMode } from "../db/index.js";
import type { NewReview } from "../db/schema.js";
import * as mockRepo from "../db/mockRepositories.js";

export async function findReviewsByBookId(bookId: string) {
  if (isMockMode) {
    return mockRepo.mockFindReviewsByBookId(bookId);
  }

  return await db!
    .select()
    .from(reviews)
    .where(and(eq(reviews.bookId, bookId), isNull(reviews.deletedAt)));
}

export async function insertReview(data: NewReview) {
  if (isMockMode) {
    return mockRepo.mockInsertReview(data as any) as any;
  }

  const result = await db!.insert(reviews).values(data).returning();
  return result[0];
}
```

---

## Step 5: サービスの実装

`apps/api/src/services/` にビジネスロジックを実装します。

```typescript
// apps/api/src/services/reviewService.ts

import type { AuthUser } from "../lib/context";
import { ValidationError, NotFoundError } from "../lib/errors";
import * as reviewRepo from "../repositories/reviewRepository";
import * as bookRepo from "../repositories/bookRepository";

export async function getReviewsByBookId(bookId: string) {
  // 書籍の存在確認
  const book = await bookRepo.findBookById(bookId);
  if (!book) {
    throw NotFoundError("書籍が見つかりません");
  }

  return await reviewRepo.findReviewsByBookId(bookId);
}

export async function createReview(
  bookId: string,
  data: { rating: number; comment?: string },
  user: AuthUser
) {
  // バリデーション
  if (!data.rating || data.rating < 1 || data.rating > 5) {
    throw ValidationError("評価は1〜5の整数で指定してください");
  }

  // 書籍の存在確認
  const book = await bookRepo.findBookById(bookId);
  if (!book) {
    throw NotFoundError("書籍が見つかりません");
  }

  const review = await reviewRepo.insertReview({
    bookId,
    discordUserId: user.discordId,
    discordUsername: user.username,
    rating: data.rating,
    comment: data.comment ?? null,
  });

  // 監査ログ
  await bookRepo.insertAuditLog({
    discordUserId: user.discordId,
    action: "REVIEW_CREATED",
    targetType: "review",
    targetId: review.id,
    details: { bookId, rating: data.rating },
  });

  return review;
}
```

サービス層の責務:
- 入力バリデーション
- 権限チェック（`user.isAdmin`, `user.discordId` と登録者の比較）
- 複数リポジトリの連携
- 監査ログの記録

---

## Step 6: ルートの実装

`apps/api/src/routes/` にルートファイルを作成します。

```typescript
// apps/api/src/routes/reviews.ts

import { Hono } from "hono";
import { auth } from "../middleware/auth";
import { requireUser } from "../lib/context";
import * as reviewService from "../services/reviewService";

const reviewsRouter = new Hono();

// 全エンドポイントに認証を適用する場合
reviewsRouter.use("*", auth);

// GET /api/reviews/books/:bookId
reviewsRouter.get("/books/:bookId", async (c) => {
  const bookId = c.req.param("bookId");
  const reviews = await reviewService.getReviewsByBookId(bookId);
  return c.json({ data: reviews });
});

// POST /api/reviews/books/:bookId
reviewsRouter.post("/books/:bookId", async (c) => {
  const user = requireUser(c);
  const bookId = c.req.param("bookId");
  const body = await c.req.json();

  const review = await reviewService.createReview(bookId, body, user);

  return c.json(
    { data: review, message: "レビューを投稿しました" },
    201
  );
});

export default reviewsRouter;
```

認証の適用方法:
- **全エンドポイント**: `router.use("*", auth)` をルーター先頭に記述
- **個別エンドポイント**: `router.post("/path", auth, handler)` と第2引数に指定
- **認証不要**: `auth` ミドルウェアを付けない

エラーハンドリング:
- サービス層で `throw` した `AppError` は自動的に JSON レスポンスに変換される
- ルート層で try/catch は不要

---

## Step 7: ルートのマウント

`apps/api/src/routes/index.ts` に新規ルートを登録します。

```typescript
// apps/api/src/routes/index.ts

import reviewRoutes from "./reviews";

const api = new Hono();

// 既存ルート ...
api.route("/api/books", bookRoutes);
api.route("/api/copies", copyRoutes);
api.route("/api", loanRoutes);
api.route("/api", utilRoutes);
api.route("/api", statsRoutes);

// 新規ルートを追加
api.route("/api/reviews", reviewRoutes);

export default api;
```

マウント方式:
- **専用パス**: `api.route("/api/reviews", reviewRoutes)` → ルーター内のパスは `/books/:bookId` のように書く
- **共有パス**: `api.route("/api", myRoutes)` → ルーター内のパスは `/reviews/books/:bookId` のようにフルパスで書く

---

## Step 8: テストの作成

`apps/api/src/__tests__/` にテストファイルを作成します。

```typescript
// apps/api/src/__tests__/reviews.test.ts

import { describe, it, expect } from "vitest";
import { createApp, authHeaders, adminHeaders } from "./helpers";

describe("レビュー API", () => {
  describe("GET /api/reviews/books/:bookId - レビュー一覧", () => {
    it("書籍のレビュー一覧を取得できる", async () => {
      const app = createApp();

      // まず書籍一覧から ID を取得
      const listRes = await app.request("/api/books", {
        headers: authHeaders(),
      });
      const listBody = await listRes.json();
      const bookId = listBody.data[0].id;

      const res = await app.request(`/api/reviews/books/${bookId}`, {
        headers: authHeaders(),
      });
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.data).toBeInstanceOf(Array);
    });
  });

  describe("POST /api/reviews/books/:bookId - レビュー投稿", () => {
    it("レビューを投稿できる", async () => {
      const app = createApp();

      const listRes = await app.request("/api/books", {
        headers: authHeaders(),
      });
      const listBody = await listRes.json();
      const bookId = listBody.data[0].id;

      const res = await app.request(`/api/reviews/books/${bookId}`, {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          rating: 4,
          comment: "良い本でした",
        }),
      });
      expect(res.status).toBe(201);
      const body = await res.json();
      expect(body.data.rating).toBe(4);
    });

    it("不正な rating で 400 を返す", async () => {
      const app = createApp();

      const listRes = await app.request("/api/books", {
        headers: authHeaders(),
      });
      const listBody = await listRes.json();
      const bookId = listBody.data[0].id;

      const res = await app.request(`/api/reviews/books/${bookId}`, {
        method: "POST",
        headers: {
          ...authHeaders(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ rating: 6 }),
      });
      expect(res.status).toBe(400);
    });
  });
});
```

テスト実行:

```bash
# apps/api ディレクトリから
vitest run

# プロジェクトルートから
pnpm -w run test:api
```

テストの要点:
- `createApp()` でテスト用アプリを生成（`main.ts` と同等構成）
- `authHeaders()` で一般ユーザー認証、`adminHeaders()` で管理者認証
- `app.request(path, options)` でリクエストを送信
- モック DB が自動シードされるため、既存データを使ったテストが可能

---

## 注意事項

### Hono v3 のエラーハンドリング

サブルーターから `throw` されたエラーはミドルウェアの `try/catch` をバイパスします。
`main.ts` と `helpers.ts` の `createApp()` 双方に `app.onError()` が設定済みなので、
ルートファイルで個別にエラーハンドリングを行う必要はありません。

### 論理削除

全エンティティは `deletedAt` フィールドによる論理削除を使用します。
クエリには必ず `isNull(table.deletedAt)` 条件を含めてください。

### 利用可能なエラークラス

| 関数 | ステータス | 用途 |
|------|-----------|------|
| `ValidationError(msg)` | 400 | 入力バリデーションエラー |
| `UnauthorizedError(msg)` | 401 | 未認証 |
| `ForbiddenError(msg)` | 403 | 権限不足 |
| `NotFoundError(msg)` | 404 | リソース未発見 |
| `ConflictError(msg)` | 409 | 競合（重複など） |
| `InternalError(msg)` | 500 | サーバーエラー |

### レスポンス形式

```json
// 成功
{ "data": { ... }, "message": "操作が完了しました" }

// 一覧（ページネーション付き）
{
  "data": [...],
  "pagination": { "page": 1, "limit": 20, "total": 100, "totalPages": 5 }
}

// エラー
{ "error": { "code": "VALIDATION_ERROR", "message": "タイトルは必須です" } }
```
