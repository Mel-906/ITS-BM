# 権限設計

## ユーザー種別

| 種別 | 判定条件 |
|------|---------|
| 一般ユーザー | Discord OAuth でログイン済み |
| 管理者 | Discord ロール or 特定ユーザーID |

---

## 管理者の判定ロジック

```typescript
function isAdmin(userId: string, roles: string[]): boolean {
  // 1. 特定ユーザーID（環境変数で設定）
  const adminUserIds = process.env.ADMIN_USER_IDS?.split(',') ?? [];

  // 2. Discord ロール名（環境変数で設定）
  const adminRoleNames = process.env.ADMIN_ROLE_NAMES?.split(',') ?? [];

  return adminUserIds.includes(userId)
      || roles.some(role => adminRoleNames.includes(role));
}
```

**環境変数:**

```env
ADMIN_USER_IDS=123456789012345678,987654321098765432
ADMIN_ROLE_NAMES=管理者,Admin
```

---

## 操作権限一覧

| 操作 | 一般ユーザー | 管理者 | 備考 |
|------|-------------|--------|------|
| 蔵書一覧閲覧 | ✅ | ✅ | |
| 書籍詳細閲覧 | ✅ | ✅ | |
| 本を借りる | ✅ | ✅ | |
| 本を返す（自分の分） | ✅ | ✅ | |
| 本を返す（他人の分） | ❌ | ✅ | |
| 書籍登録 | ✅ | ✅ | |
| 書籍編集（自分が登録した分） | ✅ | ✅ | |
| 書籍編集（他人が登録した分） | ❌ | ✅ | |
| 書籍削除（自分が登録した分） | ✅ | ✅ | 論理削除 |
| 書籍削除（他人が登録した分） | ❌ | ✅ | 論理削除 |
| 蔵書追加（自分の本） | ✅ | ✅ | |
| 蔵書追加（他人の本として） | ❌ | ✅ | |
| 蔵書編集（自分が所有） | ✅ | ✅ | |
| 蔵書編集（他人が所有） | ❌ | ✅ | |
| 蔵書削除（自分が所有） | ✅ | ✅ | 論理削除 |
| 蔵書削除（他人が所有） | ❌ | ✅ | 論理削除 |
| CSV インポート | ✅ | ✅ | |
| 監査ログ閲覧 | ❌ | ✅ | |

---

## 所有者の判定

### 書籍の登録者

- `books.registered_by_discord_id` で判定
- 書籍を登録したユーザーが編集・削除可能

### 蔵書の所有者

- `book_copies.owner_discord_id` で判定
- 蔵書を所有しているユーザーが編集・削除可能

---

## API での権限チェック

### リクエスト例

```http
PUT /api/books/a1b2c3d4-...
Authorization: Bearer {jwt_token}
```

### 権限チェックフロー

```
1. JWT トークンを検証
2. ユーザー情報を取得（discord_id, roles）
3. 対象リソースを取得（book）
4. 権限チェック:
   - 管理者なら許可
   - 登録者と一致すれば許可
   - それ以外は拒否（403 Forbidden）
```

### エラーレスポンス

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "この操作を行う権限がありません"
  }
}
```

---

## Discord Bot からのアクセス

### 認証

```http
X-API-Key: {api_key}
X-Discord-User-Id: 123456789012345678
X-Discord-Username: yamada
X-Discord-Roles: 管理者,メンバー
```

### 権限チェック

- `X-API-Key` が正しいことを確認
- `X-Discord-User-Id` を操作者として扱う
- `X-Discord-Roles` で管理者判定

---

## Web アプリでの権限表示

### 編集・削除ボタンの表示条件

```typescript
const canEdit = isAdmin || book.registered_by_discord_id === currentUser.id;
const canDelete = isAdmin || book.registered_by_discord_id === currentUser.id;

// JSX
{canEdit && <Button>編集</Button>}
{canDelete && <Button>削除</Button>}
```

### 他人の貸出を返却（管理者のみ）

```typescript
const canReturnForOthers = isAdmin;

// 管理者の場合は「代理返却」ボタンを表示
{canReturnForOthers && loan.discord_user_id !== currentUser.id && (
  <Button>代理返却</Button>
)}
```
