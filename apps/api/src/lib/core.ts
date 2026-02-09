/**
 * Core連携アダプタ
 * @shizuoka-its/core の組織メンバー情報を取得するラッパー
 * Mock mode 時は固定テストデータを返す
 */

import { isMockMode } from "../db/index.js";

export interface CoreMember {
  id: string;
  discordId: string | null;
  email: string;
  name: string;
}

/**
 * モック用のテストメンバーデータ
 */
const mockMembers: CoreMember[] = [
  {
    id: "core-member-001",
    discordId: "discord-001",
    email: "dev@example.com",
    name: "開発ユーザー",
  },
  {
    id: "core-member-002",
    discordId: "discord-002",
    email: "user@example.com",
    name: "一般ユーザー",
  },
  {
    id: "core-member-003",
    discordId: "discord-003",
    email: "test@example.com",
    name: "テストユーザー",
  },
  {
    id: "core-member-new",
    discordId: "discord-new-user",
    email: "newuser@example.com",
    name: "新規テストユーザー",
  },
];

/**
 * Discord ID でメンバーを取得
 */
export async function getMemberByDiscordId(
  discordId: string
): Promise<CoreMember | null> {
  if (isMockMode) {
    return mockMembers.find((m) => m.discordId === discordId) ?? null;
  }

  // 本番モード: @shizuoka-its/core を使って取得
  // TODO: CORE_DATABASE_URL を使った実装
  throw new Error("Core integration not implemented for production mode");
}

/**
 * Email でメンバーを取得
 */
export async function getMemberByEmail(
  email: string
): Promise<CoreMember | null> {
  if (isMockMode) {
    return mockMembers.find((m) => m.email === email) ?? null;
  }

  // 本番モード: @shizuoka-its/core を使って取得
  // TODO: CORE_DATABASE_URL を使った実装
  throw new Error("Core integration not implemented for production mode");
}
