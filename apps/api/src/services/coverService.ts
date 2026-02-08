/**
 * 表紙画像サービス
 * 表紙画像のダウンロード・保存・パス取得
 */

import { existsSync, mkdirSync, writeFileSync, readFileSync } from "fs";
import { join, extname } from "path";

/**
 * 表紙画像の保存先ディレクトリを取得
 * 本番環境: /var/lib/its-bm/covers/
 * 開発環境: ./covers/
 */
export function getCoverDir(): string {
  const isProd = process.env.NODE_ENV === "production";
  return isProd ? "/var/lib/its-bm/covers" : "./covers";
}

/**
 * 表紙画像のファイルパスを取得
 * @param filename - ファイル名
 * @returns 完全なファイルパス
 */
export function getCoverPath(filename: string): string {
  return join(getCoverDir(), filename);
}

/**
 * 表紙画像をダウンロードして保存
 * @param imageUrl - 画像の URL
 * @param bookId - 書籍 ID（ファイル名として使用）
 * @returns 保存したファイル名（失敗時は null）
 */
export async function downloadAndSaveCover(
  imageUrl: string,
  bookId: string
): Promise<string | null> {
  try {
    // 保存先ディレクトリの作成
    const coverDir = getCoverDir();
    if (!existsSync(coverDir)) {
      mkdirSync(coverDir, { recursive: true });
    }

    // 画像をダウンロード
    const response = await fetch(imageUrl);

    if (!response.ok) {
      console.error(`Failed to download cover image: ${response.status} ${response.statusText}`);
      return null;
    }

    const contentType = response.headers.get("content-type");
    const buffer = Buffer.from(await response.arrayBuffer());

    // 拡張子の決定
    let extension = ".jpg"; // デフォルト
    if (contentType) {
      if (contentType.includes("png")) {
        extension = ".png";
      } else if (contentType.includes("gif")) {
        extension = ".gif";
      } else if (contentType.includes("webp")) {
        extension = ".webp";
      }
    } else {
      // URL から拡張子を推測
      const urlExt = extname(new URL(imageUrl).pathname).toLowerCase();
      if ([".png", ".gif", ".webp", ".jpg", ".jpeg"].includes(urlExt)) {
        extension = urlExt === ".jpeg" ? ".jpg" : urlExt;
      }
    }

    // ファイル名の生成
    const filename = `${bookId}${extension}`;
    const filePath = getCoverPath(filename);

    // ファイルの保存
    writeFileSync(filePath, buffer);

    console.log(`Cover image saved: ${filePath}`);
    return filename;
  } catch (error) {
    console.error("Failed to download and save cover image:", error);
    return null;
  }
}

/**
 * 表紙画像を読み取る
 * @param filename - ファイル名
 * @returns ファイルの Buffer と MIME タイプ（存在しない場合は null）
 */
export function readCover(filename: string): { buffer: Uint8Array; mimeType: string } | null {
  try {
    const filePath = getCoverPath(filename);

    if (!existsSync(filePath)) {
      return null;
    }

    const buffer = readFileSync(filePath);
    const ext = extname(filename).toLowerCase();

    let mimeType = "image/jpeg";
    switch (ext) {
      case ".png":
        mimeType = "image/png";
        break;
      case ".gif":
        mimeType = "image/gif";
        break;
      case ".webp":
        mimeType = "image/webp";
        break;
      case ".jpg":
      case ".jpeg":
        mimeType = "image/jpeg";
        break;
    }

    return { buffer, mimeType };
  } catch (error) {
    console.error("Failed to read cover image:", error);
    return null;
  }
}
