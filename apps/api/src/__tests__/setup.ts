/**
 * テスト共通セットアップ
 * vitest の setupFiles で読み込まれ、全テスト実行前に環境変数を設定する
 */

// モックモードを有効化（DATABASE_URL を空にする）
process.env.DATABASE_URL = "";

// API Key 認証用
process.env.API_KEY = "test-api-key";

// 管理者ユーザーID
process.env.ADMIN_USER_IDS = "admin-user-001";

// JWT シークレット
process.env.JWT_SECRET = "test-jwt-secret";
