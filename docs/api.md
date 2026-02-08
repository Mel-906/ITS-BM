# API 設計

## 認証

### Discord Bot からのアクセス

| ヘッダー | 必須 | 説明 |
|---------|------|------|
| X-API-Key | YES | Bot 用 API キー |
| X-Discord-User-Id | YES | 操作者の Discord ID |
| X-Discord-Username | NO | 操作者の表示名 |

### Web アプリからのアクセス

| 方式 | 説明 |
|------|------|
| Cookie | JWT トークンを HttpOnly Cookie に保存 |
| Authorization | `Bearer {token}` ヘッダー（代替） |

---

## エンドポイント一覧

### 認証

| メソッド | エンドポイント | 説明 | 認証 |
|---------|---------------|------|------|
| GET | `/auth/discord` | Discord OAuth 開始 | 不要 |
| GET | `/auth/discord/callback` | OAuth コールバック | 不要 |
| GET | `/auth/me` | ログイン中のユーザー情報 | 必要 |
| POST | `/auth/logout` | ログアウト | 必要 |

### Books（書籍マスタ）

| メソッド | エンドポイント | 説明 | 認証 |
|---------|---------------|------|------|
| GET | `/api/books` | 書籍一覧取得 | 必要 |
| GET | `/api/books/:id` | 書籍詳細取得 | 必要 |
| POST | `/api/books` | 書籍登録 | 必要 |
| PUT | `/api/books/:id` | 書籍更新 | 必要 |
| DELETE | `/api/books/:id` | 書籍削除（論理削除） | 必要 |
| GET | `/api/books/search` | キーワード検索 | 必要 |
| POST | `/api/books/import` | CSV 一括登録 | 必要 |

### Book Copies（個別の蔵書）

| メソッド | エンドポイント | 説明 | 認証 |
|---------|---------------|------|------|
| GET | `/api/books/:bookId/copies` | 蔵書一覧 | 必要 |
| POST | `/api/books/:bookId/copies` | 蔵書追加 | 必要 |
| PUT | `/api/copies/:id` | 蔵書更新 | 必要 |
| DELETE | `/api/copies/:id` | 蔵書削除（論理削除） | 必要 |

### Loans（貸出管理）

| メソッド | エンドポイント | 説明 | 認証 |
|---------|---------------|------|------|
| POST | `/api/copies/:id/borrow` | 本を借りる | 必要 |
| POST | `/api/copies/:id/return` | 本を返す | 必要 |
| GET | `/api/loans` | 貸出履歴一覧 | 必要 |
| GET | `/api/loans/active` | 現在貸出中の一覧 | 必要 |
| GET | `/api/users/:discordId/loans` | 特定ユーザーの貸出履歴 | 必要 |

### ユーティリティ

| メソッド | エンドポイント | 説明 | 認証 |
|---------|---------------|------|------|
| GET | `/api/isbn/:isbn/lookup` | ISBN から書籍情報取得 | 必要 |
| GET | `/api/categories` | カテゴリ一覧取得 | 必要 |
| GET | `/api/stats` | 統計情報 | 必要 |
| GET | `/api/covers/:filename` | 表紙画像取得 | 不要 |

---

## リクエスト・レスポンス詳細

### GET `/api/books`

**クエリパラメータ:**

| パラメータ | 型 | 必須 | 説明 |
|-----------|-----|------|------|
| page | number | NO | ページ番号（デフォルト: 1） |
| limit | number | NO | 取得件数（デフォルト: 20、最大: 100） |
| sort | string | NO | ソート項目（title, created_at, author） |
| order | string | NO | ソート順（asc, desc） |
| category | string | NO | カテゴリでフィルタ |
| q | string | NO | 検索クエリ |

**レスポンス:**

```json
{
  "data": [
    {
      "id": "a1b2c3d4-...",
      "isbn": "9784297138219",
      "title": "リーダブルコード",
      "author": "Dustin Boswell",
      "publisher": "オライリージャパン",
      "published_date": "2012-06-23",
      "cover_url": "/api/covers/a1b2c3d4.jpg",
      "category": "プログラミング",
      "tags": ["コーディング", "入門"],
      "available_copies": 2,
      "total_copies": 3
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "total_pages": 8
  }
}
```

---

### GET `/api/books/:id`

**レスポンス:**

```json
{
  "id": "a1b2c3d4-...",
  "isbn": "9784297138219",
  "title": "リーダブルコード",
  "author": "Dustin Boswell",
  "publisher": "オライリージャパン",
  "published_date": "2012-06-23",
  "cover_url": "/api/covers/a1b2c3d4.jpg",
  "description": "良いコードを書くための...",
  "category": "プログラミング",
  "page_count": 260,
  "language": "ja",
  "tags": ["コーディング", "入門"],
  "registered_by": {
    "discord_id": "123456789",
    "username": "yamada"
  },
  "created_at": "2025-02-07T12:00:00Z",
  "copies": [
    {
      "id": "x1y2z3w4-...",
      "copy_number": 1,
      "location": "A棚-3段目",
      "condition": "良好",
      "status": "available",
      "owner": {
        "discord_id": "123456789",
        "username": "yamada"
      },
      "is_donated": false
    },
    {
      "id": "p1q2r3s4-...",
      "copy_number": 2,
      "location": "A棚-3段目",
      "status": "borrowed",
      "current_loan": {
        "borrower": {
          "discord_id": "987654321",
          "username": "tanaka"
        },
        "borrowed_at": "2025-02-05T10:00:00Z",
        "due_date": "2025-02-19"
      }
    }
  ]
}
```

---

### POST `/api/books`

**リクエスト:**

```json
{
  "isbn": "9784297138219",
  "title": "リーダブルコード",
  "author": "Dustin Boswell",
  "publisher": "オライリージャパン",
  "published_date": "2012-06-23",
  "description": "良いコードを書くための...",
  "category": "プログラミング",
  "tags": ["コーディング", "入門"],
  "copies": [
    {
      "location": "A棚-3段目",
      "condition": "良好",
      "is_donated": false
    }
  ]
}
```

**ISBN から自動登録する場合:**

```json
{
  "isbn": "9784297138219",
  "copies": [
    {
      "location": "A棚-3段目",
      "is_donated": false
    }
  ]
}
```

※ ISBN のみ指定すると、OpenBD から書籍情報を自動取得

**レスポンス（成功）:**

```json
{
  "id": "a1b2c3d4-...",
  "title": "リーダブルコード",
  "message": "書籍を登録しました"
}
```

**レスポンス（ISBN 重複時）:**

```json
{
  "id": "a1b2c3d4-...",
  "title": "リーダブルコード",
  "message": "既存の書籍に蔵書を追加しました",
  "existing": true
}
```

---

### POST `/api/copies/:id/borrow`

**リクエスト:**

```json
{
  "due_date": "2025-02-21"
}
```

**レスポンス:**

```json
{
  "loan_id": "l1m2n3o4-...",
  "book_title": "リーダブルコード",
  "copy_number": 1,
  "borrowed_at": "2025-02-07T12:00:00Z",
  "due_date": "2025-02-21"
}
```

---

### POST `/api/copies/:id/return`

**レスポンス:**

```json
{
  "loan_id": "l1m2n3o4-...",
  "book_title": "リーダブルコード",
  "returned_at": "2025-02-10T15:00:00Z"
}
```

---

### GET `/api/isbn/:isbn/lookup`

OpenBD API から書籍情報を取得（登録前のプレビュー用）

**レスポンス:**

```json
{
  "isbn": "9784297138219",
  "title": "リーダブルコード",
  "author": "Dustin Boswell",
  "publisher": "オライリージャパン",
  "published_date": "2012-06-23",
  "cover_url": "https://cover.openbd.jp/...",
  "description": "...",
  "page_count": 260
}
```

---

### POST `/api/books/import`

**リクエスト:**

Content-Type: `multipart/form-data`

| フィールド | 型 | 説明 |
|-----------|-----|------|
| file | File | CSV ファイル |

**CSV フォーマット:**

```csv
isbn,location,is_donated,condition,notes
9784297138219,A棚-3段目,false,良好,
9784873117584,B棚-1段目,true,,寄贈本
```

**レスポンス:**

```json
{
  "imported": 10,
  "skipped": 2,
  "errors": [
    {
      "row": 5,
      "isbn": "1234567890",
      "error": "ISBN が見つかりません"
    }
  ]
}
```

---

## エラーレスポンス

**フォーマット:**

```json
{
  "error": {
    "code": "ERROR_CODE",
    "message": "エラーメッセージ"
  }
}
```

**エラーコード一覧:**

| コード | HTTP Status | 説明 |
|--------|-------------|------|
| UNAUTHORIZED | 401 | 認証が必要 |
| FORBIDDEN | 403 | 権限がない |
| NOT_FOUND | 404 | リソースが見つからない |
| BOOK_NOT_FOUND | 404 | 書籍が見つからない |
| COPY_NOT_FOUND | 404 | 蔵書が見つからない |
| ALREADY_BORROWED | 409 | すでに貸出中 |
| NOT_BORROWED | 409 | 貸出されていない |
| ISBN_LOOKUP_FAILED | 502 | ISBN 検索に失敗 |
| VALIDATION_ERROR | 400 | バリデーションエラー |
| INTERNAL_ERROR | 500 | サーバーエラー |
