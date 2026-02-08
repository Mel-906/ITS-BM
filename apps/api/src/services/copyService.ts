import type { AuthUser } from "../lib/context.js";
import type { BookCopy } from "../db/schema.js";
import {
  NotFoundError,
  ForbiddenError,
  ValidationError,
} from "../lib/errors.js";
import {
  findCopiesByBookId,
  findCopyById,
  getNextCopyNumber,
  insertCopy,
  updateCopy as updateCopyRepo,
  softDeleteCopy,
  findCurrentLoansByCopyIds,
  findCopiesByOwner,
  insertAuditLog,
  type CopyWithLoan,
  type CopyWithBook,
  type UpdateCopyData,
} from "../repositories/copyRepository.js";

/**
 * 蔵書作成時の入力データ型
 */
export interface CreateCopyInput {
  location?: string | null;
  condition?: string | null;
  notes?: string | null;
  status?: string | null;
  ownerDiscordId?: string | null;
  ownerDiscordUsername?: string | null;
  isDonated?: boolean | null;
}

/**
 * 蔵書更新時の入力データ型
 */
export interface UpdateCopyInput {
  location?: string | null;
  condition?: string | null;
  notes?: string | null;
  status?: string | null;
  ownerDiscordId?: string | null;
  ownerDiscordUsername?: string | null;
  isDonated?: boolean | null;
}

/**
 * 書籍IDで蔵書一覧を取得（現在の貸出情報を含む）
 * @param bookId - 書籍ID
 * @returns 蔵書一覧（現在の貸出情報を含む）
 */
export async function getCopiesByBookId(
  bookId: string
): Promise<CopyWithLoan[]> {
  // 蔵書一覧を取得
  const copies = await findCopiesByBookId(bookId);

  if (copies.length === 0) {
    return [];
  }

  // 各蔵書の現在の貸出情報を取得
  const copyIds = copies.map((copy) => copy.id);
  const loanMap = await findCurrentLoansByCopyIds(copyIds);

  // 蔵書に貸出情報を付与
  const copiesWithLoans: CopyWithLoan[] = copies.map((copy) => ({
    ...copy,
    currentLoan: loanMap.get(copy.id) ?? null,
  }));

  return copiesWithLoans;
}

/**
 * 蔵書を作成
 * @param bookId - 書籍ID
 * @param data - 作成データ
 * @param user - 認証済みユーザー
 * @returns 作成された蔵書
 */
export async function createCopy(
  bookId: string,
  data: CreateCopyInput,
  user: AuthUser
): Promise<BookCopy> {
  if (!bookId) {
    throw ValidationError("書籍IDが必要です");
  }

  // copyNumber を自動採番
  const copyNumber = await getNextCopyNumber(bookId);

  // 所有者情報を設定（指定がなければ作成者を所有者にする）
  const ownerDiscordId = data.ownerDiscordId ?? user.discordId;
  const ownerDiscordUsername = data.ownerDiscordUsername ?? user.username;

  // 蔵書を挿入
  const newCopy = await insertCopy({
    bookId,
    copyNumber,
    location: data.location,
    condition: data.condition,
    notes: data.notes,
    status: data.status ?? "available",
    ownerDiscordId,
    ownerDiscordUsername,
    isDonated: data.isDonated ?? false,
  });

  // 監査ログに記録
  await insertAuditLog({
    discordUserId: user.discordId,
    action: "CREATE_COPY",
    targetType: "book_copy",
    targetId: newCopy.id,
    details: {
      bookId,
      copyNumber,
      ownerDiscordId,
      createdBy: user.discordId,
    },
  });

  return newCopy;
}

/**
 * 蔵書を更新
 * @param id - 蔵書ID
 * @param data - 更新データ
 * @param user - 認証済みユーザー
 * @returns 更新された蔵書
 */
export async function updateCopy(
  id: string,
  data: UpdateCopyInput,
  user: AuthUser
): Promise<BookCopy> {
  // 蔵書を取得
  const copy = await findCopyById(id);

  if (!copy) {
    throw NotFoundError("蔵書が見つかりません");
  }

  // 権限チェック: 所有者本人または管理者のみ許可
  if (!user.isAdmin && copy.ownerDiscordId !== user.discordId) {
    throw ForbiddenError("この蔵書を更新する権限がありません");
  }

  // 更新データを構築
  const updateData: UpdateCopyData = {};

  if (data.location !== undefined) {
    updateData.location = data.location;
  }
  if (data.condition !== undefined) {
    updateData.condition = data.condition;
  }
  if (data.notes !== undefined) {
    updateData.notes = data.notes;
  }
  if (data.status !== undefined) {
    updateData.status = data.status;
  }
  if (data.ownerDiscordId !== undefined) {
    updateData.ownerDiscordId = data.ownerDiscordId;
  }
  if (data.ownerDiscordUsername !== undefined) {
    updateData.ownerDiscordUsername = data.ownerDiscordUsername;
  }
  if (data.isDonated !== undefined) {
    updateData.isDonated = data.isDonated;
  }

  // 蔵書を更新
  const updatedCopy = await updateCopyRepo(id, updateData);

  // 監査ログに記録
  await insertAuditLog({
    discordUserId: user.discordId,
    action: "UPDATE_COPY",
    targetType: "book_copy",
    targetId: id,
    details: {
      previousData: {
        location: copy.location,
        condition: copy.condition,
        notes: copy.notes,
        status: copy.status,
        ownerDiscordId: copy.ownerDiscordId,
        isDonated: copy.isDonated,
      },
      newData: updateData,
      updatedBy: user.discordId,
    },
  });

  return updatedCopy;
}

/**
 * 蔵書を削除（論理削除）
 * @param id - 蔵書ID
 * @param user - 認証済みユーザー
 */
export async function deleteCopy(id: string, user: AuthUser): Promise<void> {
  // 蔵書を取得
  const copy = await findCopyById(id);

  if (!copy) {
    throw NotFoundError("蔵書が見つかりません");
  }

  // 権限チェック: 所有者本人または管理者のみ許可
  if (!user.isAdmin && copy.ownerDiscordId !== user.discordId) {
    throw ForbiddenError("この蔵書を削除する権限がありません");
  }

  // 蔵書を論理削除
  await softDeleteCopy(id);

  // 監査ログに記録
  await insertAuditLog({
    discordUserId: user.discordId,
    action: "DELETE_COPY",
    targetType: "book_copy",
    targetId: id,
    details: {
      bookId: copy.bookId,
      copyNumber: copy.copyNumber,
      ownerDiscordId: copy.ownerDiscordId,
      deletedBy: user.discordId,
    },
  });
}

/**
 * ユーザーが所有する蔵書一覧を取得
 * @param ownerDiscordId - 所有者のDiscord ID
 * @returns 蔵書一覧（書籍情報付き）
 */
export async function getCopiesByOwner(ownerDiscordId: string): Promise<CopyWithBook[]> {
  return await findCopiesByOwner(ownerDiscordId);
}
