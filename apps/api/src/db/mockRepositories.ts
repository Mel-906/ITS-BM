/**
 * モックリポジトリ実装
 * DATABASE_URLが設定されていない場合に使用
 */

import { mockDb, MockBook, MockCopy, MockLoan } from "./mock.js";

// ============================================================================
// Book Repository Mock Functions
// ============================================================================

export interface MockBookWithCopiesCount extends MockBook {
  totalCopies: number;
  availableCopies: number;
}

export interface MockFindBooksParams {
  page?: number;
  limit?: number;
  sort?: string;
  order?: "asc" | "desc";
  category?: string;
  q?: string;
  registeredBy?: string;
}

export async function mockFindBooks(params: MockFindBooksParams): Promise<MockBookWithCopiesCount[]> {
  const {
    page = 1,
    limit = 20,
    sort = "createdAt",
    order = "desc",
    category,
    q,
    registeredBy,
  } = params;

  let filtered = mockDb.books.filter((b) => b.deletedAt === null);

  if (category) {
    filtered = filtered.filter((b) => b.category === category);
  }

  if (registeredBy) {
    filtered = filtered.filter((b) => b.registeredByDiscordId === registeredBy);
  }

  if (q) {
    const query = q.toLowerCase();
    filtered = filtered.filter(
      (b) =>
        b.title.toLowerCase().includes(query) ||
        b.author?.toLowerCase().includes(query) ||
        b.publisher?.toLowerCase().includes(query)
    );
  }

  // Sort
  filtered.sort((a, b) => {
    const aVal = (a as any)[sort] ?? "";
    const bVal = (b as any)[sort] ?? "";
    if (order === "asc") {
      return aVal > bVal ? 1 : -1;
    }
    return aVal < bVal ? 1 : -1;
  });

  // Paginate
  const offset = (page - 1) * limit;
  const paginated = filtered.slice(offset, offset + limit);

  // Add copy counts
  return paginated.map((book) => {
    const copies = mockDb.copies.filter((c) => c.bookId === book.id && c.deletedAt === null);
    return {
      ...book,
      totalCopies: copies.length,
      availableCopies: copies.filter((c) => c.status === "available").length,
    };
  });
}

export async function mockCountBooks(params: MockFindBooksParams): Promise<number> {
  let filtered = mockDb.books.filter((b) => b.deletedAt === null);

  if (params.category) {
    filtered = filtered.filter((b) => b.category === params.category);
  }

  if (params.registeredBy) {
    filtered = filtered.filter((b) => b.registeredByDiscordId === params.registeredBy);
  }

  if (params.q) {
    const query = params.q.toLowerCase();
    filtered = filtered.filter(
      (b) =>
        b.title.toLowerCase().includes(query) ||
        b.author?.toLowerCase().includes(query) ||
        b.publisher?.toLowerCase().includes(query)
    );
  }

  return filtered.length;
}

export async function mockFindBookById(id: string): Promise<MockBook | null> {
  return mockDb.books.find((b) => b.id === id && b.deletedAt === null) ?? null;
}

export interface MockCopyWithLoan extends MockCopy {
  currentLoan: {
    id: string;
    discordUserId: string;
    discordUsername: string | null;
    borrowedAt: Date;
    dueDate: string | null;
  } | null;
}

export interface MockBookWithCopies extends MockBook {
  copies: MockCopyWithLoan[];
}

export async function mockFindBookByIdWithCopies(id: string): Promise<MockBookWithCopies | null> {
  const book = await mockFindBookById(id);
  if (!book) return null;

  const copies = mockDb.copies
    .filter((c) => c.bookId === id && c.deletedAt === null)
    .sort((a, b) => a.copyNumber - b.copyNumber);

  const copiesWithLoans: MockCopyWithLoan[] = copies.map((copy) => {
    const loan = mockDb.loans.find(
      (l) => l.copyId === copy.id && l.returnedAt === null && l.deletedAt === null
    );
    return {
      ...copy,
      currentLoan: loan
        ? {
            id: loan.id,
            discordUserId: loan.discordUserId,
            discordUsername: loan.discordUsername,
            borrowedAt: loan.borrowedAt,
            dueDate: loan.dueDate,
          }
        : null,
    };
  });

  return { ...book, copies: copiesWithLoans };
}

export async function mockFindBookByIsbn(isbn: string): Promise<MockBook | null> {
  return mockDb.books.find((b) => b.isbn === isbn && b.deletedAt === null) ?? null;
}

export async function mockInsertBook(data: Omit<MockBook, "id" | "createdAt" | "updatedAt" | "deletedAt">): Promise<MockBook> {
  const book: MockBook = {
    ...data,
    id: mockDb.generateId(),
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  mockDb.books.push(book);
  return book;
}

export async function mockUpdateBook(id: string, data: Partial<MockBook>): Promise<MockBook> {
  const index = mockDb.books.findIndex((b) => b.id === id);
  if (index === -1) throw new Error("Book not found");
  mockDb.books[index] = { ...mockDb.books[index], ...data, updatedAt: new Date() };
  return mockDb.books[index];
}

export async function mockSoftDeleteBook(id: string): Promise<void> {
  const now = new Date();
  const bookIndex = mockDb.books.findIndex((b) => b.id === id);
  if (bookIndex !== -1) {
    mockDb.books[bookIndex].deletedAt = now;
    mockDb.books[bookIndex].updatedAt = now;
  }
  // 関連コピーも削除
  mockDb.copies.forEach((c) => {
    if (c.bookId === id) c.deletedAt = now;
  });
}

export async function mockGetNextCopyNumber(bookId: string): Promise<number> {
  const copies = mockDb.copies.filter((c) => c.bookId === bookId);
  if (copies.length === 0) return 1;
  return Math.max(...copies.map((c) => c.copyNumber)) + 1;
}

export async function mockInsertCopy(data: Omit<MockCopy, "id" | "createdAt" | "deletedAt">): Promise<MockCopy> {
  const copy: MockCopy = {
    ...data,
    id: mockDb.generateId(),
    deletedAt: null,
    createdAt: new Date(),
  };
  mockDb.copies.push(copy);
  return copy;
}

export async function mockInsertCopies(data: Omit<MockCopy, "id" | "createdAt" | "deletedAt">[]): Promise<MockCopy[]> {
  return Promise.all(data.map((d) => mockInsertCopy(d)));
}

export async function mockSearchBooks(
  query: string,
  params: { page?: number; limit?: number }
): Promise<MockBookWithCopiesCount[]> {
  const { page = 1, limit = 20 } = params;
  const q = query.toLowerCase();

  let filtered = mockDb.books.filter(
    (b) =>
      b.deletedAt === null &&
      (b.title.toLowerCase().includes(q) ||
        b.author?.toLowerCase().includes(q) ||
        b.publisher?.toLowerCase().includes(q) ||
        b.description?.toLowerCase().includes(q) ||
        b.tags.some((t) => t.toLowerCase().includes(q)))
  );

  filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const offset = (page - 1) * limit;
  const paginated = filtered.slice(offset, offset + limit);

  return paginated.map((book) => {
    const copies = mockDb.copies.filter((c) => c.bookId === book.id && c.deletedAt === null);
    return {
      ...book,
      totalCopies: copies.length,
      availableCopies: copies.filter((c) => c.status === "available").length,
    };
  });
}

export async function mockCountSearchBooks(query: string): Promise<number> {
  const q = query.toLowerCase();
  return mockDb.books.filter(
    (b) =>
      b.deletedAt === null &&
      (b.title.toLowerCase().includes(q) ||
        b.author?.toLowerCase().includes(q) ||
        b.publisher?.toLowerCase().includes(q) ||
        b.description?.toLowerCase().includes(q) ||
        b.tags.some((t) => t.toLowerCase().includes(q)))
  ).length;
}

// ============================================================================
// Copy Repository Mock Functions
// ============================================================================

export async function mockFindCopiesByBookId(bookId: string): Promise<MockCopy[]> {
  return mockDb.copies.filter((c) => c.bookId === bookId && c.deletedAt === null);
}

export async function mockFindCopyById(id: string): Promise<MockCopy | null> {
  return mockDb.copies.find((c) => c.id === id && c.deletedAt === null) ?? null;
}

export async function mockUpdateCopy(id: string, data: Partial<MockCopy>): Promise<MockCopy> {
  const index = mockDb.copies.findIndex((c) => c.id === id);
  if (index === -1) throw new Error("Copy not found");
  mockDb.copies[index] = { ...mockDb.copies[index], ...data };
  return mockDb.copies[index];
}

export async function mockSoftDeleteCopy(id: string): Promise<void> {
  const index = mockDb.copies.findIndex((c) => c.id === id);
  if (index !== -1) {
    mockDb.copies[index].deletedAt = new Date();
  }
}

export async function mockFindCurrentLoanByCopyId(copyId: string): Promise<MockLoan | null> {
  return (
    mockDb.loans.find(
      (l) => l.copyId === copyId && l.returnedAt === null && l.deletedAt === null
    ) ?? null
  );
}

export interface MockCopyWithBook extends MockCopy {
  book: {
    id: string;
    title: string;
  };
}

export async function mockFindCopiesByOwner(ownerDiscordId: string): Promise<MockCopyWithBook[]> {
  const copies = mockDb.copies.filter(
    (c) => c.ownerDiscordId === ownerDiscordId && c.deletedAt === null
  );

  return copies
    .map((copy) => {
      const book = mockDb.books.find((b) => b.id === copy.bookId && b.deletedAt === null);
      if (!book) return null;
      return {
        ...copy,
        book: { id: book.id, title: book.title },
      };
    })
    .filter((c): c is MockCopyWithBook => c !== null);
}

// ============================================================================
// Loan Repository Mock Functions
// ============================================================================

export interface MockLoanWithBook extends MockLoan {
  copy: {
    id: string;
    copyNumber: number;
    book: {
      id: string;
      title: string;
      author: string | null;
      isbn: string | null;
    };
  };
}

export interface MockFindLoansParams {
  status?: "active" | "returned" | "all";
  discordUserId?: string;
  limit?: number;
  offset?: number;
}

export async function mockFindLoans(params: MockFindLoansParams): Promise<MockLoanWithBook[]> {
  const { status = "all", discordUserId, limit = 20, offset = 0 } = params;

  let filtered = mockDb.loans.filter((l) => l.deletedAt === null);

  if (status === "active") {
    filtered = filtered.filter((l) => l.returnedAt === null);
  } else if (status === "returned") {
    filtered = filtered.filter((l) => l.returnedAt !== null);
  }

  if (discordUserId) {
    filtered = filtered.filter((l) => l.discordUserId === discordUserId);
  }

  filtered.sort((a, b) => b.borrowedAt.getTime() - a.borrowedAt.getTime());

  const paginated = filtered.slice(offset, offset + limit);

  return paginated
    .map((loan) => {
      const copy = mockDb.copies.find((c) => c.id === loan.copyId);
      if (!copy) return null;
      const book = mockDb.books.find((b) => b.id === copy.bookId);
      if (!book) return null;
      return {
        ...loan,
        copy: {
          id: copy.id,
          copyNumber: copy.copyNumber,
          book: {
            id: book.id,
            title: book.title,
            author: book.author,
            isbn: book.isbn,
          },
        },
      };
    })
    .filter((l): l is MockLoanWithBook => l !== null);
}

export async function mockFindActiveLoanByCopyId(copyId: string): Promise<MockLoanWithBook | null> {
  const loan = mockDb.loans.find(
    (l) => l.copyId === copyId && l.returnedAt === null && l.deletedAt === null
  );
  if (!loan) return null;

  const copy = mockDb.copies.find((c) => c.id === copyId);
  if (!copy) return null;
  const book = mockDb.books.find((b) => b.id === copy.bookId);
  if (!book) return null;

  return {
    ...loan,
    copy: {
      id: copy.id,
      copyNumber: copy.copyNumber,
      book: {
        id: book.id,
        title: book.title,
        author: book.author,
        isbn: book.isbn,
      },
    },
  };
}

export async function mockInsertLoan(data: Omit<MockLoan, "id" | "deletedAt">): Promise<MockLoan> {
  const loan: MockLoan = {
    ...data,
    id: mockDb.generateId(),
    deletedAt: null,
  };
  mockDb.loans.push(loan);
  return loan;
}

export async function mockUpdateLoan(id: string, data: Partial<MockLoan>): Promise<MockLoan> {
  const index = mockDb.loans.findIndex((l) => l.id === id);
  if (index === -1) throw new Error("Loan not found");
  mockDb.loans[index] = { ...mockDb.loans[index], ...data };
  return mockDb.loans[index];
}

export async function mockCountLoans(params: Omit<MockFindLoansParams, "limit" | "offset">): Promise<number> {
  const { status = "all", discordUserId } = params;

  let filtered = mockDb.loans.filter((l) => l.deletedAt === null);

  if (status === "active") {
    filtered = filtered.filter((l) => l.returnedAt === null);
  } else if (status === "returned") {
    filtered = filtered.filter((l) => l.returnedAt !== null);
  }

  if (discordUserId) {
    filtered = filtered.filter((l) => l.discordUserId === discordUserId);
  }

  return filtered.length;
}

export async function mockUpdateCopyStatus(copyId: string, status: string): Promise<void> {
  const index = mockDb.copies.findIndex((c) => c.id === copyId);
  if (index !== -1) {
    mockDb.copies[index].status = status;
  }
}

export async function mockFindCopyWithBook(copyId: string) {
  const copy = mockDb.copies.find((c) => c.id === copyId && c.deletedAt === null);
  if (!copy) return null;

  const book = mockDb.books.find((b) => b.id === copy.bookId && b.deletedAt === null);
  if (!book) return null;

  return {
    ...copy,
    book: {
      id: book.id,
      title: book.title,
      author: book.author,
      isbn: book.isbn,
    },
  };
}

// ============================================================================
// Utility Functions
// ============================================================================

export async function mockGetCategories(): Promise<string[]> {
  const categories = new Set<string>();
  for (const book of mockDb.books) {
    if (book.category && book.deletedAt === null) {
      categories.add(book.category);
    }
  }
  return Array.from(categories).sort();
}

export async function mockInsertAuditLog(_data: any): Promise<void> {
  // モックでは監査ログを無視
}
