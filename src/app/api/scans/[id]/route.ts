import type { NextRequest } from "next/server";
import { getScanWithRequestsById } from "@/lib/scanner/persist-scan";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return Response.json({ error: "Invalid scan ID" }, { status: 400 });
  }

  const data = await getScanWithRequestsById(id);
  if (!data) {
    return Response.json({ error: "Scan not found" }, { status: 404 });
  }

  return Response.json(data);
}
