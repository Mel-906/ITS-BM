/**
 * CSV インポートサービス
 * CSV ファイルから書籍を一括インポート
 */

import { db, books, bookCopies, isMockMode } from "../db/index.js";
import { eq, isNull, and, sql } from "drizzle-orm";
import { lookupByIsbn } from "./openbd.js";
import { validateIsbn, normalizeIsbn } from "../lib/isbn.js";
import { downloadAndSaveCover } from "./coverService.js";
import type { AuthUser } from "../lib/context.js";
import * as mockRepo from "../db/mockRepositories.js";

/**
 * インポート結果の型
 */
export interface ImportResult {
  imported: number;
  skipped: number;
  errors: Array<{ row: number; isbn: string; error: string }>;
}

/**
 * CSV 行の型
 */
interface CsvRow {
  isbn: string;
  location?: string;
  is_donated?: string;
  condition?: string;
  notes?: string;
}

/**
 * CSV テキストをパース
 * @param csvText - CSV テキスト
 * @returns パースされた行の配列
 */
function parseCsv(csvText: string): CsvRow[] {
  const lines = csvText.split(/\r?\n/).filter((line) => line.trim());

  if (lines.length === 0) {
    return [];
  }

  // ヘッダー行を取得
  const headerLine = lines[0];
  const headers = headerLine.split(",").map((h) => h.trim().toLowerCase());

  // 必要なカラムのインデックスを取得
  const isbnIndex = headers.indexOf("isbn");

  if (isbnIndex === -1) {
    throw new Error("CSV に isbn カラムが必要です");
  }

  const locationIndex = headers.indexOf("location");
  const isDonatedIndex = headers.indexOf("is_donated");
  const conditionIndex = headers.indexOf("condition");
  const notesIndex = headers.indexOf("notes");

  const rows: CsvRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;

    const values = parseCsvLine(line);

    rows.push({
      isbn: values[isbnIndex]?.trim() ?? "",
      location: locationIndex >= 0 ? values[locationIndex]?.trim() : undefined,
      is_donated: isDonatedIndex >= 0 ? values[isDonatedIndex]?.trim() : undefined,
      condition: conditionIndex >= 0 ? values[conditionIndex]?.trim() : undefined,
      notes: notesIndex >= 0 ? values[notesIndex]?.trim() : undefined,
    });
  }

  return rows;
}

/**
 * CSV 行をパース（クォート対応）
 */
function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }

  result.push(current);
  return result;
}

/**
 * CSV ファイルから書籍をインポート
 * @param file - アップロードされた CSV ファイル
 * @param user - 認証済みユーザー情報
 * @returns インポート結果
 */
export async function importFromCsv(
  file: File,
  user: AuthUser
): Promise<ImportResult> {
  const result: ImportResult = {
    imported: 0,
    skipped: 0,
    errors: [],
  };

  try {
    const csvText = await file.text();
    const rows = parseCsv(csvText);

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const rowNumber = i + 2; // 1-indexed + header row

      if (!row.isbn) {
        result.errors.push({
          row: rowNumber,
          isbn: "",
          error: "ISBN が空です",
        });
        continue;
      }

      try {
        await processRow(row, rowNumber, user, result);
      } catch (error) {
        result.errors.push({
          row: rowNumber,
          isbn: row.isbn,
          error: error instanceof Error ? error.message : "不明なエラー",
        });
      }
    }
  } catch (error) {
    throw new Error(
      `CSV パースエラー: ${error instanceof Error ? error.message : "不明なエラー"}`
    );
  }

  return result;
}

/**
 * 1行を処理
 */
async function processRow(
  row: CsvRow,
  rowNumber: number,
  user: AuthUser,
  result: ImportResult
): Promise<void> {
  const isbnError = validateIsbn(row.isbn);
  if (isbnError) {
    result.errors.push({
      row: rowNumber,
      isbn: row.isbn,
      error: isbnError,
    });
    return;
  }
  const normalizedIsbn = normalizeIsbn(row.isbn);

  let bookId: string;

  if (isMockMode) {
    // モックモードの処理
    const existingBook = await mockRepo.mockFindBookByIsbn(normalizedIsbn);

    if (existingBook) {
      bookId = existingBook.id;
    } else {
      // 新規書籍の場合は OpenBD から情報取得
      const openBdBook = await lookupByIsbn(normalizedIsbn);

      if (!openBdBook) {
        result.skipped++;
        result.errors.push({
          row: rowNumber,
          isbn: row.isbn,
          error: "OpenBD で書籍情報が見つかりませんでした",
        });
        return;
      }

      // 書籍を作成
      const newBook = await mockRepo.mockInsertBook({
        isbn: openBdBook.isbn,
        title: openBdBook.title,
        author: openBdBook.author ?? null,
        publisher: openBdBook.publisher ?? null,
        publishedDate: openBdBook.publishedDate ?? null,
        coverFilename: null,
        description: openBdBook.description ?? null,
        category: null,
        pageCount: openBdBook.pageCount ?? null,
        language: "ja",
        tags: [],
        registeredByDiscordId: user.discordId,
        registeredByUsername: user.username,
      });

      bookId = newBook.id;
    }

    // copy の追加
    const nextCopyNumber = await mockRepo.mockGetNextCopyNumber(bookId);

    // is_donated の解析
    const isDonated =
      row.is_donated?.toLowerCase() === "true" ||
      row.is_donated === "1" ||
      row.is_donated?.toLowerCase() === "yes";

    // copy を作成
    await mockRepo.mockInsertCopy({
      bookId,
      copyNumber: nextCopyNumber,
      location: row.location || null,
      condition: row.condition || null,
      notes: row.notes || null,
      status: "available",
      ownerDiscordId: user.discordId,
      ownerDiscordUsername: user.username,
      isDonated,
    });

    result.imported++;
    return;
  }

  // 本番モードの処理
  // 既存の書籍を検索
  const existingBooks = await db!
    .select()
    .from(books)
    .where(and(eq(books.isbn, normalizedIsbn), isNull(books.deletedAt)))
    .limit(1);

  if (existingBooks.length > 0) {
    // 既存の書籍がある場合は copy を追加
    bookId = existingBooks[0].id;
  } else {
    // 新規書籍の場合は OpenBD から情報取得
    const openBdBook = await lookupByIsbn(normalizedIsbn);

    if (!openBdBook) {
      result.skipped++;
      result.errors.push({
        row: rowNumber,
        isbn: row.isbn,
        error: "OpenBD で書籍情報が見つかりませんでした",
      });
      return;
    }

    // 書籍を作成
    const newBooks = await db!
      .insert(books)
      .values({
        isbn: openBdBook.isbn,
        title: openBdBook.title,
        author: openBdBook.author,
        publisher: openBdBook.publisher,
        publishedDate: openBdBook.publishedDate,
        description: openBdBook.description,
        pageCount: openBdBook.pageCount,
        registeredByDiscordId: user.discordId,
        registeredByUsername: user.username,
      })
      .returning({ id: books.id });

    bookId = newBooks[0].id;

    // 表紙画像をダウンロード・保存
    if (openBdBook.coverUrl) {
      const coverFilename = await downloadAndSaveCover(openBdBook.coverUrl, bookId);
      if (coverFilename) {
        await db!
          .update(books)
          .set({ coverFilename })
          .where(eq(books.id, bookId));
      }
    }
  }

  // copy の追加
  // 現在の copy 数を取得
  const copyCountResult = await db!
    .select({ count: sql<number>`count(*)::int` })
    .from(bookCopies)
    .where(eq(bookCopies.bookId, bookId));

  const currentCopyCount = copyCountResult[0]?.count ?? 0;
  const nextCopyNumber = currentCopyCount + 1;

  // is_donated の解析
  const isDonated =
    row.is_donated?.toLowerCase() === "true" ||
    row.is_donated === "1" ||
    row.is_donated?.toLowerCase() === "yes";

  // copy を作成
  await db!.insert(bookCopies).values({
    bookId,
    copyNumber: nextCopyNumber,
    location: row.location || null,
    condition: row.condition || null,
    notes: row.notes || null,
    isDonated,
    ownerDiscordId: user.discordId,
    ownerDiscordUsername: user.username,
  });

  result.imported++;
}
