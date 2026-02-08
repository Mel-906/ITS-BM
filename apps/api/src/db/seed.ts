/**
 * 開発用シードデータ
 * 使用方法: pnpm --filter @its-bm/api db:seed
 */
import "dotenv/config";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { books, bookCopies, loans } from "./schema.js";
import { sql } from "drizzle-orm";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error("DATABASE_URL environment variable is not set");
  process.exit(1);
}

const client = postgres(connectionString);
const db = drizzle(client);

// モック書籍データ
const mockBooks = [
  {
    isbn: "9784297138905",
    title: "プロを目指す人のためのTypeScript入門",
    author: "鈴木僚太",
    publisher: "技術評論社",
    publishedDate: "2023-04-15",
    description: "TypeScriptの基礎から実践的な使い方まで、プロのエンジニアになるために必要な知識を網羅した入門書。",
    category: "プログラミング",
    pageCount: 512,
    language: "ja",
    tags: ["TypeScript", "JavaScript", "フロントエンド"],
    registeredByDiscordId: "dev-user-001",
    registeredByUsername: "開発ユーザー",
  },
  {
    isbn: "9784873119038",
    title: "Webを支える技術",
    author: "山本陽平",
    publisher: "技術評論社",
    publishedDate: "2010-04-08",
    description: "HTTP、URI、HTMLなどの基礎技術から、REST、Ajax、Atomなどの最新技術まで、Webを支える技術を体系的に解説。",
    category: "Web開発",
    pageCount: 400,
    language: "ja",
    tags: ["Web", "HTTP", "REST"],
    registeredByDiscordId: "dev-user-001",
    registeredByUsername: "開発ユーザー",
  },
  {
    isbn: "9784798142470",
    title: "達人に学ぶDB設計 徹底指南書",
    author: "ミック",
    publisher: "翔泳社",
    publishedDate: "2012-03-16",
    description: "データベース設計の基礎から応用まで、実践的なノウハウを詰め込んだ一冊。",
    category: "データベース",
    pageCount: 352,
    language: "ja",
    tags: ["データベース", "SQL", "設計"],
    registeredByDiscordId: "dev-user-002",
    registeredByUsername: "一般ユーザー",
  },
  {
    isbn: "9784873117584",
    title: "リーダブルコード",
    author: "Dustin Boswell, Trevor Foucher",
    publisher: "オライリージャパン",
    publishedDate: "2012-06-23",
    description: "より良いコードを書くための実践的なテクニックを解説。コードの可読性を高める方法を学べます。",
    category: "ソフトウェア設計",
    pageCount: 260,
    language: "ja",
    tags: ["コーディング", "ベストプラクティス", "クリーンコード"],
    registeredByDiscordId: "dev-user-001",
    registeredByUsername: "開発ユーザー",
  },
  {
    isbn: "9784873118222",
    title: "JavaScript: The Good Parts",
    author: "Douglas Crockford",
    publisher: "オライリージャパン",
    publishedDate: "2008-12-22",
    description: "JavaScriptの良い部分だけを抽出して解説した名著。",
    category: "プログラミング",
    pageCount: 198,
    language: "ja",
    tags: ["JavaScript", "プログラミング"],
    registeredByDiscordId: "dev-user-003",
    registeredByUsername: "テストユーザー",
  },
  {
    isbn: "9784297127473",
    title: "良いコード/悪いコードで学ぶ設計入門",
    author: "仙塲大也",
    publisher: "技術評論社",
    publishedDate: "2022-04-30",
    description: "保守しやすい成長し続けるコードの書き方を、良いコードと悪いコードの対比で学ぶ。",
    category: "ソフトウェア設計",
    pageCount: 400,
    language: "ja",
    tags: ["設計", "リファクタリング", "オブジェクト指向"],
    registeredByDiscordId: "dev-user-001",
    registeredByUsername: "開発ユーザー",
  },
  {
    isbn: "9784873119045",
    title: "入門 Docker",
    author: "Adrian Mouat",
    publisher: "オライリージャパン",
    publishedDate: "2016-08-17",
    description: "Dockerの基礎から実践的な使い方まで、コンテナ技術を学ぶための入門書。",
    category: "インフラ・クラウド",
    pageCount: 340,
    language: "ja",
    tags: ["Docker", "コンテナ", "DevOps"],
    registeredByDiscordId: "dev-user-002",
    registeredByUsername: "一般ユーザー",
  },
  {
    isbn: "9784873117522",
    title: "マスタリングTCP/IP 入門編",
    author: "竹下隆史, 村山公保, 荒井透, 苅田幸雄",
    publisher: "オーム社",
    publishedDate: "2019-12-01",
    description: "TCP/IPの基礎から応用まで、ネットワーク技術を体系的に学べる定番入門書。",
    category: "ネットワーク",
    pageCount: 400,
    language: "ja",
    tags: ["ネットワーク", "TCP/IP", "インフラ"],
    registeredByDiscordId: "dev-user-001",
    registeredByUsername: "開発ユーザー",
  },
];

async function seed() {
  console.log("Seeding database...");

  try {
    // 既存データを削除
    console.log("Clearing existing data...");
    await db.delete(loans);
    await db.delete(bookCopies);
    await db.delete(books);

    // 書籍を挿入
    console.log("Inserting books...");
    const insertedBooks = await db.insert(books).values(mockBooks).returning();
    console.log(`Inserted ${insertedBooks.length} books`);

    // 各書籍に蔵書を追加
    console.log("Inserting book copies...");
    const copies = [];
    for (const book of insertedBooks) {
      // 1〜3冊のコピーを追加
      const copyCount = Math.floor(Math.random() * 3) + 1;
      for (let i = 1; i <= copyCount; i++) {
        copies.push({
          bookId: book.id,
          copyNumber: i,
          location: `${String.fromCharCode(65 + Math.floor(Math.random() * 3))}-${Math.floor(Math.random() * 5) + 1}-${String(Math.floor(Math.random() * 20) + 1).padStart(2, "0")}`,
          condition: ["good", "fair", "poor"][Math.floor(Math.random() * 3)],
          status: "available",
          ownerDiscordId: book.registeredByDiscordId,
          ownerDiscordUsername: book.registeredByUsername,
          isDonated: Math.random() > 0.7,
        });
      }
    }

    const insertedCopies = await db.insert(bookCopies).values(copies).returning();
    console.log(`Inserted ${insertedCopies.length} copies`);

    // いくつかの貸出を追加
    console.log("Inserting loans...");
    const availableCopies = insertedCopies.filter((_, i) => i % 3 === 0);
    const loanData = availableCopies.slice(0, 3).map((copy) => ({
      copyId: copy.id,
      discordUserId: "dev-user-002",
      discordUsername: "一般ユーザー",
      dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
    }));

    if (loanData.length > 0) {
      await db.insert(loans).values(loanData);
      // 貸出中のコピーのステータスを更新
      for (const loan of loanData) {
        await db.update(bookCopies).set({ status: "borrowed" }).where(sql`${bookCopies.id} = ${loan.copyId}`);
      }
      console.log(`Inserted ${loanData.length} loans`);
    }

    console.log("Seeding completed successfully!");
  } catch (error) {
    console.error("Seeding failed:", error);
    process.exit(1);
  } finally {
    await client.end();
  }
}

seed();
