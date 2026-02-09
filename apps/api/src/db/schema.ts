import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  date,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

// ============================================================================
// Users Table
// ============================================================================
export const users = pgTable(
  "users",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    coreMemberId: varchar("core_member_id", { length: 100 }).notNull().unique(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    name: varchar("name", { length: 255 }).notNull(),
    passwordHash: varchar("password_hash", { length: 255 }),
    setupToken: varchar("setup_token", { length: 255 }),
    setupTokenExpiresAt: timestamp("setup_token_expires_at"),
    createdAt: timestamp("created_at").default(sql`NOW()`),
    updatedAt: timestamp("updated_at").default(sql`NOW()`),
  },
  (table) => ({
    coreMemberIdIdx: uniqueIndex("users_core_member_id_idx").on(table.coreMemberId),
    emailIdx: uniqueIndex("users_email_idx").on(table.email),
  })
);

// ============================================================================
// Books Table
// ============================================================================
export const books = pgTable(
  "books",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    isbn: varchar("isbn", { length: 13 }),
    title: varchar("title", { length: 255 }).notNull(),
    author: varchar("author", { length: 255 }),
    publisher: varchar("publisher", { length: 255 }),
    publishedDate: date("published_date"),
    coverFilename: varchar("cover_filename", { length: 255 }),
    description: text("description"),
    category: varchar("category", { length: 100 }),
    pageCount: integer("page_count"),
    language: varchar("language", { length: 10 }).default("ja"),
    tags: text("tags").array(),
    registeredByDiscordId: varchar("registered_by_discord_id", {
      length: 20,
    }).notNull(),
    registeredByUsername: varchar("registered_by_username", { length: 100 }),
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("created_at").default(sql`NOW()`),
    updatedAt: timestamp("updated_at").default(sql`NOW()`),
  },
  (table) => ({
    isbnUniqueIdx: uniqueIndex("books_isbn_unique_idx").on(table.isbn),
    titleIdx: index("books_title_idx").on(table.title),
    categoryIdx: index("books_category_idx").on(table.category),
    registeredByIdx: index("books_registered_by_discord_id_idx").on(table.registeredByDiscordId),
    deletedAtIdx: index("books_deleted_at_idx").on(table.deletedAt),
  })
);

// ============================================================================
// Book Copies Table
// ============================================================================
export const bookCopies = pgTable(
  "book_copies",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    bookId: uuid("book_id")
      .notNull()
      .references(() => books.id),
    copyNumber: integer("copy_number").notNull(),
    location: varchar("location", { length: 100 }),
    condition: varchar("condition", { length: 50 }),
    notes: text("notes"),
    status: varchar("status", { length: 20 }).default("available"),
    ownerDiscordId: varchar("owner_discord_id", { length: 20 }),
    ownerDiscordUsername: varchar("owner_discord_username", { length: 100 }),
    isDonated: boolean("is_donated").default(false),
    deletedAt: timestamp("deleted_at"),
    createdAt: timestamp("created_at").default(sql`NOW()`),
  },
  (table) => ({
    bookIdIdx: index("book_copies_book_id_idx").on(table.bookId),
    statusIdx: index("book_copies_status_idx").on(table.status),
    ownerDiscordIdIdx: index("book_copies_owner_discord_id_idx").on(table.ownerDiscordId),
    deletedAtIdx: index("book_copies_deleted_at_idx").on(table.deletedAt),
  })
);

// ============================================================================
// Loans Table
// ============================================================================
export const loans = pgTable(
  "loans",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    copyId: uuid("copy_id")
      .notNull()
      .references(() => bookCopies.id),
    discordUserId: varchar("discord_user_id", { length: 20 }).notNull(),
    discordUsername: varchar("discord_username", { length: 100 }),
    borrowedAt: timestamp("borrowed_at").default(sql`NOW()`),
    dueDate: date("due_date"),
    returnedAt: timestamp("returned_at"),
    notes: text("notes"),
    deletedAt: timestamp("deleted_at"),
  },
  (table) => ({
    copyIdIdx: index("loans_copy_id_idx").on(table.copyId),
    discordUserIdIdx: index("loans_discord_user_id_idx").on(table.discordUserId),
    returnedAtIdx: index("loans_returned_at_idx").on(table.returnedAt),
    deletedAtIdx: index("loans_deleted_at_idx").on(table.deletedAt),
  })
);

// ============================================================================
// Audit Logs Table
// ============================================================================
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    discordUserId: varchar("discord_user_id", { length: 20 }).notNull(),
    action: varchar("action", { length: 50 }).notNull(),
    targetType: varchar("target_type", { length: 50 }),
    targetId: uuid("target_id"),
    details: jsonb("details"),
    createdAt: timestamp("created_at").default(sql`NOW()`),
  },
  (table) => ({
    discordUserIdIdx: index("audit_logs_discord_user_id_idx").on(table.discordUserId),
    actionIdx: index("audit_logs_action_idx").on(table.action),
    createdAtIdx: index("audit_logs_created_at_idx").on(table.createdAt),
  })
);

// ============================================================================
// Relations
// ============================================================================
export const booksRelations = relations(books, ({ many }) => ({
  copies: many(bookCopies),
}));

export const bookCopiesRelations = relations(bookCopies, ({ one, many }) => ({
  book: one(books, {
    fields: [bookCopies.bookId],
    references: [books.id],
  }),
  loans: many(loans),
}));

export const loansRelations = relations(loans, ({ one }) => ({
  copy: one(bookCopies, {
    fields: [loans.copyId],
    references: [bookCopies.id],
  }),
}));

// ============================================================================
// Type Exports
// ============================================================================
export type DbUser = typeof users.$inferSelect;
export type NewDbUser = typeof users.$inferInsert;

export type Book = typeof books.$inferSelect;
export type NewBook = typeof books.$inferInsert;

export type BookCopy = typeof bookCopies.$inferSelect;
export type NewBookCopy = typeof bookCopies.$inferInsert;

export type Loan = typeof loans.$inferSelect;
export type NewLoan = typeof loans.$inferInsert;

export type AuditLog = typeof auditLogs.$inferSelect;
export type NewAuditLog = typeof auditLogs.$inferInsert;
