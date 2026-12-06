export async function POST(request: Request) {
  // Harmless compliance lab endpoint used by /demo-site to simulate disguised 1st-party beacons
  await request.text().catch(() => "");
  return Response.json({ received: true, lab: "cloakaudit-demo-collector" });
}
