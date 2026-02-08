/**
 * マイグレーション実行スクリプト
 * Docker の migrate サービスから呼び出される
 */
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("DATABASE_URL is required");
  process.exit(1);
}

const client = postgres(DATABASE_URL, { max: 1 });
const db = drizzle(client);

console.log("Running migrations...");

migrate(db, { migrationsFolder: "./drizzle" })
  .then(() => {
    console.log("Migrations completed successfully");
    return client.end();
  })
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error("Migration failed:", err);
    process.exit(1);
  });
