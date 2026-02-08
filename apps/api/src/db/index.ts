import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.js";

// Mock mode check
export const isMockMode = !process.env.DATABASE_URL;

// Conditional database setup
let db: ReturnType<typeof drizzle<typeof schema>> | null = null;
let client: ReturnType<typeof postgres> | null = null;

if (!isMockMode) {
  // Create postgres connection
  client = postgres(process.env.DATABASE_URL!);
  // Create drizzle instance with schema
  db = drizzle(client, { schema });
}

if (isMockMode) {
  console.log("[DB] Running in MOCK MODE - no PostgreSQL connection");
}

// Export database instance (null in mock mode)
export { db, client };

// Export schema for convenience
export * from "./schema.js";
