# データベース設計

## ER図

```
┌─────────────────────┐       ┌─────────────────────┐       ┌─────────────────────┐
│       books         │       │    book_copies      │       │       loans         │
├─────────────────────┤       ├─────────────────────┤       ├─────────────────────┤
│ id (PK)             │───┐   │ id (PK)             │───┐   │ id (PK)             │
│ isbn                │   │   │ book_id (FK)        │◄──┘   │ copy_id (FK)        │◄──┘
│ title               │   │   │ copy_number         │       │ discord_user_id     │
│ author              │   └──►│ location            │       │ discord_username    │
│ publisher           │       │ condition           │       │ borrowed_at         │
│ published_date      │       │ notes               │       │ due_date            │
│ cover_filename      │       │ status              │       │ returned_at         │
│ description         │       │ owner_discord_id    │       │ notes               │
│ category            │       │ owner_discord_user~ │       │ deleted_at          │
│ page_count          │       │ is_donated          │       │ created_at          │
│ language            │       │ deleted_at          │       └─────────────────────┘
│ tags                │       │ created_at          │
│ registered_by_dis~  │       └─────────────────────┘
│ registered_by_user~ │
│ deleted_at          │       ┌─────────────────────┐
│ created_at          │       │    audit_logs       │
│ updated_at          │       ├─────────────────────┤
└─────────────────────┘       │ id (PK)             │
                              │ discord_user_id     │
                              │ action              │
                              │ target_type         │
                              │ target_id           │
                              │ details             │
                              │ created_at          │
                              └─────────────────────┘
```

---

## テーブル定義

### books（書籍マスタ）

| カラム名 | 型 | NULL | デフォルト | 説明 |
|---------|-----|------|-----------|------|
| id | UUID | NO | gen_random_uuid() | 主キー |
| isbn | VARCHAR(13) | YES | | ISBN（ユニーク） |
| title | VARCHAR(255) | NO | | タイトル |
| author | VARCHAR(255) | YES | | 著者 |
| publisher | VARCHAR(255) | YES | | 出版社 |
| published_date | DATE | YES | | 出版日 |
| cover_filename | VARCHAR(255) | YES | | 表紙画像ファイル名 |
| description | TEXT | YES | | 本の説明 |
| category | VARCHAR(100) | YES | | カテゴリ |
| page_count | INTEGER | YES | | ページ数 |
| language | VARCHAR(10) | YES | 'ja' | 言語 |
| tags | TEXT[] | YES | | タグ（配列） |
| registered_by_discord_id | VARCHAR(20) | NO | | 登録者 Discord ID |
| registered_by_username | VARCHAR(100) | YES | | 登録者表示名 |
| deleted_at | TIMESTAMP | YES | | 削除日時（論理削除） |
| created_at | TIMESTAMP | NO | NOW() | 登録日時 |
| updated_at | TIMESTAMP | NO | NOW() | 更新日時 |

**インデックス:**
- `idx_books_isbn` ON isbn
- `idx_books_title` ON title
- `idx_books_category` ON category
- `idx_books_registered_by` ON registered_by_discord_id
- `idx_books_deleted_at` ON deleted_at

---

### book_copies（個別の蔵書）

| カラム名 | 型 | NULL | デフォルト | 説明 |
|---------|-----|------|-----------|------|
| id | UUID | NO | gen_random_uuid() | 主キー |
| book_id | UUID | NO | | 書籍ID（外部キー） |
| copy_number | INTEGER | NO | | 何冊目か |
| location | VARCHAR(100) | YES | | 棚の位置 |
| condition | VARCHAR(50) | YES | | 状態（良好、やや傷ありなど） |
| notes | TEXT | YES | | メモ |
| status | VARCHAR(20) | NO | 'available' | 貸出状態 |
| owner_discord_id | VARCHAR(20) | YES | | 所有者 Discord ID |
| owner_discord_username | VARCHAR(100) | YES | | 所有者表示名 |
| is_donated | BOOLEAN | NO | false | サークル寄贈か |
| deleted_at | TIMESTAMP | YES | | 削除日時（論理削除） |
| created_at | TIMESTAMP | NO | NOW() | 登録日時 |

**status の値:**
- `available` - 貸出可能
- `borrowed` - 貸出中
- `lost` - 紛失

**インデックス:**
- `idx_copies_book_id` ON book_id
- `idx_copies_status` ON status
- `idx_copies_owner` ON owner_discord_id
- `idx_copies_deleted_at` ON deleted_at

**外部キー:**
- `book_id` → `books.id` ON DELETE CASCADE

---

### loans（貸出履歴）

| カラム名 | 型 | NULL | デフォルト | 説明 |
|---------|-----|------|-----------|------|
| id | UUID | NO | gen_random_uuid() | 主キー |
| copy_id | UUID | NO | | 蔵書ID（外部キー） |
| discord_user_id | VARCHAR(20) | NO | | 借りた人の Discord ID |
| discord_username | VARCHAR(100) | YES | | 借りた人の表示名 |
| borrowed_at | TIMESTAMP | NO | NOW() | 貸出日時 |
| due_date | DATE | YES | | 返却期限 |
| returned_at | TIMESTAMP | YES | | 返却日時 |
| notes | TEXT | YES | | メモ |
| deleted_at | TIMESTAMP | YES | | 削除日時（論理削除） |

**インデックス:**
- `idx_loans_copy_id` ON copy_id
- `idx_loans_user` ON discord_user_id
- `idx_loans_returned_at` ON returned_at
- `idx_loans_deleted_at` ON deleted_at

**外部キー:**
- `copy_id` → `book_copies.id` ON DELETE CASCADE

---

### audit_logs（監査ログ）

| カラム名 | 型 | NULL | デフォルト | 説明 |
|---------|-----|------|-----------|------|
| id | UUID | NO | gen_random_uuid() | 主キー |
| discord_user_id | VARCHAR(20) | NO | | 操作者 Discord ID |
| action | VARCHAR(50) | NO | | 操作種別 |
| target_type | VARCHAR(50) | YES | | 対象種別 |
| target_id | UUID | YES | | 対象ID |
| details | JSONB | YES | | 詳細情報 |
| created_at | TIMESTAMP | NO | NOW() | 日時 |

**action の値:**
- `book.create` - 書籍登録
- `book.update` - 書籍更新
- `book.delete` - 書籍削除
- `copy.create` - 蔵書追加
- `copy.update` - 蔵書更新
- `copy.delete` - 蔵書削除
- `loan.borrow` - 貸出
- `loan.return` - 返却
- `import.csv` - CSV インポート

**インデックス:**
- `idx_audit_user` ON discord_user_id
- `idx_audit_action` ON action
- `idx_audit_created_at` ON created_at

---

## デフォルトカテゴリ

| カテゴリ名 |
|-----------|
| プログラミング |
| ネットワーク |
| セキュリティ |
| データベース |
| AI・機械学習 |
| 数学 |
| ハードウェア |
| デザイン |
| ビジネス |
| その他 |

※ カスタム入力も可能

---

## 論理削除について

- `deleted_at` が NULL の場合は有効なレコード
- `deleted_at` に日時が入っている場合は削除済み
- クエリ時は `WHERE deleted_at IS NULL` を付与
- 物理削除は行わない（データ復旧可能）
