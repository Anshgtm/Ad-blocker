import { neon } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { drizzle as drizzleNodePg } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

type CloakDb =
  | ReturnType<typeof drizzleNeon<typeof schema>>
  | ReturnType<typeof drizzleNodePg<typeof schema>>;

let _db: CloakDb | null = null;
let _pool: Pool | null = null;

function isNeonHttpUrl(url: string): boolean {
  return (
    url.includes("neon.tech") ||
    url.includes("neon-http") ||
    process.env.VERCEL_ENV !== undefined
  );
}

/**
 * Lazy database accessor (safe during Next.js build when DATABASE_URL is absent).
 * Uses Neon HTTP on Vercel/Neon and standard pg Pool for local PostgreSQL 18.
 */
export function getDb(): CloakDb {
  if (_db) return _db;

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL is not configured. Run `vercel env pull` or set DATABASE_URL in .env.local.",
    );
  }

  if (isNeonHttpUrl(databaseUrl)) {
    const sql = neon(databaseUrl);
    _db = drizzleNeon(sql, { schema });
  } else {
    _pool = new Pool({
      connectionString: databaseUrl,
      max: 10,
      idleTimeoutMillis: 30_000,
    });
    _db = drizzleNodePg(_pool, { schema });
  }

  return _db;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}
