import { sql } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "@/db";

export async function GET() {
  let dbConnected = false;
  let dbError: string | null = null;

  if (isDatabaseConfigured()) {
    try {
      const db = getDb();
      await db.execute(sql`SELECT 1`);
      dbConnected = true;
    } catch (err) {
      dbError = err instanceof Error ? err.message : "Database query failed";
    }
  } else {
    dbError = "DATABASE_URL not set";
  }

  const aiGatewayConfigured = Boolean(
    process.env.AI_GATEWAY_API_KEY?.trim() ||
      process.env.VERCEL_OIDC_TOKEN?.trim(),
  );

  return Response.json({
    ok: dbConnected,
    dbConnected,
    dbError,
    aiGatewayConfigured,
    fastModel: process.env.AI_FAST_MODEL || "google/gemini-2.5-flash",
    reportModel: process.env.AI_REPORT_MODEL || "google/gemini-4-hydrogen",
  });
}
