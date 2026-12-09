import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getDb, isDatabaseConfigured } from "@/db";
import { unbreakRules } from "@/db/schema";

const patchSchema = z.object({
  active: z.boolean(),
});

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isDatabaseConfigured()) {
    return Response.json({ error: "Database not configured" }, { status: 500 });
  }
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid payload" }, { status: 400 });
  }

  const [updated] = await getDb()
    .update(unbreakRules)
    .set({ active: parsed.data.active })
    .where(eq(unbreakRules.id, id))
    .returning();

  if (!updated) {
    return Response.json({ error: "Rule not found" }, { status: 404 });
  }
  return Response.json({ rule: updated });
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isDatabaseConfigured()) {
    return Response.json({ error: "Database not configured" }, { status: 500 });
  }
  const { id } = await params;
  await getDb().delete(unbreakRules).where(eq(unbreakRules.id, id));
  return Response.json({ deleted: true });
}
