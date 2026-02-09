/**
 * インメモリモックデータベース
 * DATABASE_URLが設定されていない場合に使用
 */

export interface MockUser {
  id: string;
  coreMemberId: string;
  email: string;
  name: string;
  passwordHash: string | null;
  setupToken: string | null;
  setupTokenExpiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockBook {
  id: string;
  isbn: string | null;
  title: string;
  author: string | null;
  publisher: string | null;
  publishedDate: string | null;
  coverFilename: string | null;
  description: string | null;
  category: string | null;
  pageCount: number | null;
  language: string;
  tags: string[];
  registeredByDiscordId: string;
  registeredByUsername: string | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockCopy {
  id: string;
  bookId: string;
  copyNumber: number;
  location: string | null;
  condition: string | null;
  notes: string | null;
  status: string;
  ownerDiscordId: string | null;
  ownerDiscordUsername: string | null;
  isDonated: boolean;
  deletedAt: Date | null;
  createdAt: Date;
}

export interface MockLoan {
  id: string;
  copyId: string;
  discordUserId: string;
  discordUsername: string | null;
  borrowedAt: Date;
  dueDate: string | null;
  returnedAt: Date | null;
  notes: string | null;
  deletedAt: Date | null;
}

// モックデータストア
class MockDatabase {
  users: MockUser[] = [];
  books: MockBook[] = [];
  copies: MockCopy[] = [];
  loans: MockLoan[] = [];
  auditLogs: any[] = [];

  private idCounter = 1;

  generateId(): string {
    return `mock-${Date.now()}-${this.idCounter++}`;
  }

  constructor() {
    this.seed();
  }

  reset() {
    this.users = [];
    this.books = [];
    this.copies = [];
    this.loans = [];
    this.auditLogs = [];
    this.idCounter = 1;
    this.seed();
  }

  seed() {
    // 開発ユーザーをシード (bcryptjs hash of "password123")
    const devPasswordHash = "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";
    this.users = [
      {
        id: "dev-user-001",
        coreMemberId: "core-member-001",
        email: "dev@example.com",
        name: "開発ユーザー",
        passwordHash: devPasswordHash,
        setupToken: null,
        setupTokenExpiresAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: "dev-user-002",
        coreMemberId: "core-member-002",
        email: "user@example.com",
        name: "一般ユーザー",
        passwordHash: devPasswordHash,
        setupToken: null,
        setupTokenExpiresAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: "dev-user-003",
        coreMemberId: "core-member-003",
        email: "test@example.com",
        name: "テストユーザー",
        passwordHash: devPasswordHash,
        setupToken: null,
        setupTokenExpiresAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];

    // 初期書籍データ
    const mockBooks: Omit<MockBook, "id" | "createdAt" | "updatedAt" | "deletedAt">[] = [
      {
        isbn: "9784297138905",
        title: "プロを目指す人のためのTypeScript入門",
        author: "鈴木僚太",
        publisher: "技術評論社",
        publishedDate: "2023-04-15",
        coverFilename: null,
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
        coverFilename: null,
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
        coverFilename: null,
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
        coverFilename: null,
        description: "より良いコードを書くための実践的なテクニックを解説。",
        category: "ソフトウェア設計",
        pageCount: 260,
        language: "ja",
        tags: ["コーディング", "ベストプラクティス"],
        registeredByDiscordId: "dev-user-001",
        registeredByUsername: "開発ユーザー",
      },
      {
        isbn: "9784297127473",
        title: "良いコード/悪いコードで学ぶ設計入門",
        author: "仙塲大也",
        publisher: "技術評論社",
        publishedDate: "2022-04-30",
        coverFilename: null,
        description: "保守しやすい成長し続けるコードの書き方を、良いコードと悪いコードの対比で学ぶ。",
        category: "ソフトウェア設計",
        pageCount: 400,
        language: "ja",
        tags: ["設計", "リファクタリング"],
        registeredByDiscordId: "dev-user-001",
        registeredByUsername: "開発ユーザー",
      },
      {
        isbn: "9784873119045",
        title: "入門 Docker",
        author: "Adrian Mouat",
        publisher: "オライリージャパン",
        publishedDate: "2016-08-17",
        coverFilename: null,
        description: "Dockerの基礎から実践的な使い方まで、コンテナ技術を学ぶための入門書。",
        category: "インフラ・クラウド",
        pageCount: 340,
        language: "ja",
        tags: ["Docker", "コンテナ", "DevOps"],
        registeredByDiscordId: "dev-user-002",
        registeredByUsername: "一般ユーザー",
      },
    ];

    // 書籍を追加
    for (const bookData of mockBooks) {
      const book: MockBook = {
        ...bookData,
        id: this.generateId(),
        deletedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      this.books.push(book);

      // 各書籍に1〜2冊のコピーを追加
      const copyCount = Math.floor(Math.random() * 2) + 1;
      for (let i = 1; i <= copyCount; i++) {
        const copy: MockCopy = {
          id: this.generateId(),
          bookId: book.id,
          copyNumber: i,
          location: `${String.fromCharCode(65 + Math.floor(Math.random() * 3))}-${Math.floor(Math.random() * 5) + 1}-${String(Math.floor(Math.random() * 20) + 1).padStart(2, "0")}`,
          condition: ["good", "fair"][Math.floor(Math.random() * 2)],
          notes: null,
          status: "available",
          ownerDiscordId: book.registeredByDiscordId,
          ownerDiscordUsername: book.registeredByUsername,
          isDonated: Math.random() > 0.7,
          deletedAt: null,
          createdAt: new Date(),
        };
        this.copies.push(copy);
      }
    }

    // 1冊を貸出中にする
    if (this.copies.length > 0) {
      const copyToBorrow = this.copies[0];
      copyToBorrow.status = "borrowed";
      this.loans.push({
        id: this.generateId(),
        copyId: copyToBorrow.id,
        discordUserId: "dev-user-002",
        discordUsername: "一般ユーザー",
        borrowedAt: new Date(),
        dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
        returnedAt: null,
        notes: null,
        deletedAt: null,
      });
    }

    // 返却済み貸出履歴を追加（統計データ用）
    const pastDate = (daysAgo: number) => new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);

    // dev-user-001 の貸出履歴
    // コピーを特定して貸出履歴を追加
    const copiesForBook0 = this.copies.filter((c) => c.bookId === this.books[0].id);
    const copiesForBook1 = this.copies.filter((c) => c.bookId === this.books[1].id);
    const copiesForBook3 = this.copies.filter((c) => c.bookId === this.books[3].id);
    const copiesForBook4 = this.copies.filter((c) => c.bookId === this.books[4].id);
    const copiesForBook2 = this.copies.filter((c) => c.bookId === this.books[2].id);
    const copiesForBook5 = this.copies.filter((c) => c.bookId === this.books[5].id);

    if (copiesForBook0.length > 0) {
      this.loans.push({
        id: this.generateId(),
        copyId: copiesForBook0[0].id,
        discordUserId: "dev-user-001",
        discordUsername: "開発ユーザー",
        borrowedAt: pastDate(30),
        dueDate: pastDate(16).toISOString().split("T")[0],
        returnedAt: pastDate(20),
        notes: null,
        deletedAt: null,
      });
    }

    if (copiesForBook1.length > 0) {
      this.loans.push({
        id: this.generateId(),
        copyId: copiesForBook1[0].id,
        discordUserId: "dev-user-001",
        discordUsername: "開発ユーザー",
        borrowedAt: pastDate(60),
        dueDate: pastDate(46).toISOString().split("T")[0],
        returnedAt: pastDate(50),
        notes: null,
        deletedAt: null,
      });
    }

    if (copiesForBook3.length > 0) {
      this.loans.push({
        id: this.generateId(),
        copyId: copiesForBook3[0].id,
        discordUserId: "dev-user-001",
        discordUsername: "開発ユーザー",
        borrowedAt: pastDate(45),
        dueDate: pastDate(31).toISOString().split("T")[0],
        returnedAt: pastDate(35),
        notes: null,
        deletedAt: null,
      });
    }

    // dev-user-002 の貸出履歴
    if (copiesForBook4.length > 0) {
      this.loans.push({
        id: this.generateId(),
        copyId: copiesForBook4[0].id,
        discordUserId: "dev-user-002",
        discordUsername: "一般ユーザー",
        borrowedAt: pastDate(25),
        dueDate: pastDate(11).toISOString().split("T")[0],
        returnedAt: pastDate(15),
        notes: null,
        deletedAt: null,
      });
    }

    if (copiesForBook2.length > 0) {
      this.loans.push({
        id: this.generateId(),
        copyId: copiesForBook2[0].id,
        discordUserId: "dev-user-002",
        discordUsername: "一般ユーザー",
        borrowedAt: pastDate(40),
        dueDate: pastDate(26).toISOString().split("T")[0],
        returnedAt: pastDate(30),
        notes: null,
        deletedAt: null,
      });
    }

    if (copiesForBook5.length > 0) {
      this.loans.push({
        id: this.generateId(),
        copyId: copiesForBook5[0].id,
        discordUserId: "dev-user-001",
        discordUsername: "開発ユーザー",
        borrowedAt: pastDate(15),
        dueDate: pastDate(1).toISOString().split("T")[0],
        returnedAt: pastDate(5),
        notes: null,
        deletedAt: null,
      });
    }

    console.log(`[MockDB] Seeded ${this.users.length} users, ${this.books.length} books, ${this.copies.length} copies, ${this.loans.length} loans`);
  }
}

export const mockDb = new MockDatabase();

export const isMockMode = !process.env.DATABASE_URL;
