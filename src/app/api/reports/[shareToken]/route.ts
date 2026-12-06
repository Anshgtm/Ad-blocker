import type { NextRequest } from "next/server";
import { getScanWithRequestsByShareToken } from "@/lib/scanner/persist-scan";

function renderMarkdownReport(
  data: NonNullable<Awaited<ReturnType<typeof getScanWithRequestsByShareToken>>>,
): string {
  const { scan, requests } = data;
  const ai = scan.aiSummaryJson;
  const preViolations = requests.filter((r) => r.isPreConsentViolation);

  const lines: string[] = [
    `# CloakAudit Compliance & Privacy Report`,
    ``,
    `- **Target URL:** ${scan.url}`,
    `- **Domain:** ${scan.domain}`,
    `- **Risk Score:** ${scan.riskScore}/100 (Grade ${ai?.complianceGrade || "N/A"})`,
    `- **Pre-Consent Violations:** ${scan.preConsentCount}`,
    `- **CNAME-Cloaked Endpoints:** ${scan.cnameCloakedCount}`,
    `- **Fourth-Party Piggybacks:** ${scan.fourthPartyCount}`,
    `- **Pre-Consent Fingerprinting APIs:** ${scan.fingerprintingCount}`,
    `- **Reject All Effective:** ${scan.rejectWorks === null ? "Not Tested / Missing" : scan.rejectWorks ? "Yes" : "No"}`,
    `- **Analysis Engine:** ${scan.aiMode === "gateway" ? "Vercel AI Gateway" : "Deterministic Privacy Policy Engine"}`,
    ``,
    `## Executive Summary`,
    ``,
    ai?.plainEnglishLeakSummary || "No summary generated.",
    ``,
    `## Key Violations`,
    ``,
    ...(scan.leakedDataSummaryJson.length
      ? scan.leakedDataSummaryJson.map((v) => `- ${v}`)
      : ["- None detected"]),
    ``,
    `## Pre-Consent Trackers (${preViolations.length})`,
    ``,
    ...preViolations.slice(0, 30).map(
      (r) =>
        `- \`${r.domain}\` (${r.category}${r.isCnameCloaked ? ", CNAME-cloaked" : ""}${r.isFourthParty ? `, 4th-party via ${r.piggybackedVia}` : ""}) — ${r.vendorName || "Unlisted"}`,
    ),
    ``,
    `## Remediation Plan`,
    ``,
    ...(ai?.remediationPlan.flatMap((item, idx) => [
      `### ${idx + 1}. ${item.title} (${item.severity.toUpperCase()})`,
      `- **Offending Tag/Script:** ${item.offendingScriptOrTag}`,
      `- **Why It Matters:** ${item.whyItMatters}`,
      `- **Fix:** ${item.fixSummary}`,
      ``,
      "```ts",
      item.codeSnippet,
      "```",
      ``,
    ]) || []),
  ];

  return lines.join("\n");
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ shareToken: string }> },
) {
  const { shareToken } = await params;
  const data = await getScanWithRequestsByShareToken(shareToken);
  if (!data) {
    return Response.json({ error: "Report not found" }, { status: 404 });
  }

  const format = request.nextUrl.searchParams.get("format");

  if (format === "markdown") {
    const md = renderMarkdownReport(data);
    return new Response(md, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="cloakaudit-${data.scan.domain}.md"`,
      },
    });
  }

  if (format === "json") {
    return new Response(JSON.stringify(data, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="cloakaudit-${data.scan.domain}.json"`,
      },
    });
  }

  return Response.json(data);
}
