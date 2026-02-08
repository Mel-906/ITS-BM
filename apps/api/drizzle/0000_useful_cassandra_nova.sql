CREATE TABLE IF NOT EXISTS "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"discord_user_id" varchar(20) NOT NULL,
	"action" varchar(50) NOT NULL,
	"target_type" varchar(50),
	"target_id" uuid,
	"details" jsonb,
	"created_at" timestamp DEFAULT NOW()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "book_copies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"book_id" uuid NOT NULL,
	"copy_number" integer NOT NULL,
	"location" varchar(100),
	"condition" varchar(50),
	"notes" text,
	"status" varchar(20) DEFAULT 'available',
	"owner_discord_id" varchar(20),
	"owner_discord_username" varchar(100),
	"is_donated" boolean DEFAULT false,
	"deleted_at" timestamp,
	"created_at" timestamp DEFAULT NOW()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "books" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"isbn" varchar(13),
	"title" varchar(255) NOT NULL,
	"author" varchar(255),
	"publisher" varchar(255),
	"published_date" date,
	"cover_filename" varchar(255),
	"description" text,
	"category" varchar(100),
	"page_count" integer,
	"language" varchar(10) DEFAULT 'ja',
	"tags" text[],
	"registered_by_discord_id" varchar(20) NOT NULL,
	"registered_by_username" varchar(100),
	"deleted_at" timestamp,
	"created_at" timestamp DEFAULT NOW(),
	"updated_at" timestamp DEFAULT NOW()
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "loans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"copy_id" uuid NOT NULL,
	"discord_user_id" varchar(20) NOT NULL,
	"discord_username" varchar(100),
	"borrowed_at" timestamp DEFAULT NOW(),
	"due_date" date,
	"returned_at" timestamp,
	"notes" text,
	"deleted_at" timestamp
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_logs_discord_user_id_idx" ON "audit_logs" ("discord_user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_logs_action_idx" ON "audit_logs" ("action");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audit_logs_created_at_idx" ON "audit_logs" ("created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "book_copies_book_id_idx" ON "book_copies" ("book_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "book_copies_status_idx" ON "book_copies" ("status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "book_copies_owner_discord_id_idx" ON "book_copies" ("owner_discord_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "book_copies_deleted_at_idx" ON "book_copies" ("deleted_at");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "books_isbn_unique_idx" ON "books" ("isbn");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "books_title_idx" ON "books" ("title");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "books_category_idx" ON "books" ("category");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "books_registered_by_discord_id_idx" ON "books" ("registered_by_discord_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "books_deleted_at_idx" ON "books" ("deleted_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "loans_copy_id_idx" ON "loans" ("copy_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "loans_discord_user_id_idx" ON "loans" ("discord_user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "loans_returned_at_idx" ON "loans" ("returned_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "loans_deleted_at_idx" ON "loans" ("deleted_at");--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "book_copies" ADD CONSTRAINT "book_copies_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "loans" ADD CONSTRAINT "loans_copy_id_book_copies_id_fk" FOREIGN KEY ("copy_id") REFERENCES "book_copies"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
