/**
 * コピーのステータス
 */
export type CopyStatus = 'available' | 'borrowed' | 'lost';

/**
 * BookCopy エンティティ
 */
export interface BookCopy {
  id: string;
  bookId: string;
  copyNumber: number;
  location: string | null;
  condition: string | null;
  notes: string | null;
  status: CopyStatus;
  ownerDiscordId: string | null;
  ownerDiscordUsername: string | null;
  isDonated: boolean;
  deletedAt: string | null;
  createdAt: string;
}

/**
 * コピー作成リクエスト
 */
export interface CreateCopyRequest {
  location?: string | null;
  condition?: string | null;
  notes?: string | null;
  ownerDiscordId?: string | null;
  ownerDiscordUsername?: string | null;
  isDonated?: boolean;
}

/**
 * コピー更新リクエスト
 */
export interface UpdateCopyRequest {
  location?: string | null;
  condition?: string | null;
  notes?: string | null;
  status?: CopyStatus;
  ownerDiscordId?: string | null;
  ownerDiscordUsername?: string | null;
  isDonated?: boolean;
}
