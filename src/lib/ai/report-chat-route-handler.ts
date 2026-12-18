import "server-only";
import { z } from "zod";
import { serverEnv } from "@/lib/env/server";
import { askReportChat, REPORT_CHAT_MAX_QUESTION_CHARS, type ReportChatInput, type ReportChatResult } from "./report-chat";
import { dailyWindowKey, hashRateLimitKey } from "@/lib/security/rate-limit-key";
import { getRateLimiter } from "@/lib/security/get-rate-limiter";
import type { RateLimiter } from "@/lib/security/rate-limiter";
import { REPORT_CHAT_DAILY_LIMIT } from "@/lib/security/limits";
import { hashReportToken } from "@/lib/reports/token";
import { SupabaseReportRepository } from "@/lib/reports/supabase-report-repository";
import type { ReportRepository } from "@/lib/reports/report-repository";
import type { PremiumComparisonRow, PremiumStudyProfile } from "@/lib/reports/premium-report";

const REQUEST_SCHEMA = z.object({
  followUpQuestion: z.string().min(1).max(REPORT_CHAT_MAX_QUESTION_CHARS),
});

/**
 * Same mapping the client used to do itself (report-chat-widget.tsx)
 * before 2026-12-19 — moved server-side as part of closing the
 * unauthenticated-AI-cost finding below: the grounding data is now read
 * from the report this token actually owns, never from client input.
 */
function toStudyInput(
  profiles: PremiumStudyProfile[],
  comparison: PremiumComparisonRow[],
): ReportChatInput["studies"] {
  return profiles.map((profile, index) => ({
    citation: profile.citation,
    design: profile.design,
    fields: {
      population: profile.population,
      intervention: profile.intervention,
      outcome: profile.outcome,
      result: profile.result ?? comparison[index]?.keyFinding ?? null,
      uncertainty: profile.uncertainty,
      limitations: profile.limitations,
      fundingConflicts: profile.fundingConflicts,
    },
  }));
}

export interface ReportChatRouteDeps {
  reportRepository?: ReportRepository;
  askReportChatFn?: typeof askReportChat;
  rateLimiter?: RateLimiter;
}

/**
 * Core logic behind POST /api/report/[token]/chat, factored out for
 * testability — same pattern as check-updates-route-handler.ts.
 *
 * Red-team finding (2026-12-19): this used to be a flat, tokenless
 * /api/report-chat endpoint that trusted whatever `originalQuestion` and
 * `studies` the client sent in the request body, with only a per-IP daily
 * rate limit. Since AI_EXTRACTION_ENABLED/ANTHROPIC_API_KEY are live in
 * production, that meant: (1) no purchase was required at all — anyone
 * could call the endpoint directly with fabricated content and get real,
 * billed Anthropic responses, and (2) the public, unauthenticated
 * /example-report page rendered this same widget over placeholder data,
 * making it trivially discoverable. Fixed by requiring the report's own
 * token (the same trust model as the report viewer page and
 * check-updates — "the token in the URL is both the auth and the
 * identity") and deriving the AI's grounding input from the server's own
 * stored report, never from the request body.
 */
export async function handleReportChatRequest(
  token: string,
  request: Request,
  deps: ReportChatRouteDeps = {},
): Promise<Response> {
  if (!serverEnv.AI_EXTRACTION_ENABLED || !serverEnv.ANTHROPIC_API_KEY) {
    return Response.json({ error: "AI report chat is not configured" }, { status: 503 });
  }

  const reportRepository = deps.reportRepository ?? new SupabaseReportRepository();
  let report;
  try {
    report = await reportRepository.findByTokenHash(hashReportToken(token));
  } catch (error) {
    console.error("Report chat: failed to look up report", error);
    return Response.json({ error: "lookup failed" }, { status: 502 });
  }

  if (!report || report.revokedAt) {
    return Response.json({ error: "not found" }, { status: 404 });
  }
  if (report.status !== "ready" || !report.finalPayload) {
    return Response.json({ error: "report not ready" }, { status: 409 });
  }

  // Every call here is a real, billed Anthropic request (LAUNCH_V2_PLAN.md
  // PKG-7). Rate-limited by the report token itself now (a scarce,
  // purchase-tied identity) rather than by IP (trivially spread across
  // many addresses). Fails open (no check) if RATE_LIMIT_SECRET isn't
  // configured, same as every other rate-limited endpoint in this app.
  const rateLimiter = deps.rateLimiter ?? getRateLimiter();
  const hashedKey = hashRateLimitKey(`report-chat:${token}`);
  if (hashedKey) {
    const { allowed } = await rateLimiter.consume(dailyWindowKey(hashedKey), REPORT_CHAT_DAILY_LIMIT);
    if (!allowed) {
      return Response.json({ error: "rate_limited" }, { status: 429 });
    }
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 });
  }

  const parsed = REQUEST_SCHEMA.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "invalid request body" }, { status: 400 });
  }

  const askReportChatFn = deps.askReportChatFn ?? askReportChat;
  let result: ReportChatResult | null;
  try {
    result = await askReportChatFn({
      originalQuestion: report.finalPayload.originalQuestion,
      followUpQuestion: parsed.data.followUpQuestion,
      studies: toStudyInput(report.finalPayload.profiles, report.finalPayload.comparison),
    });
  } catch (error) {
    console.error("AI report chat failed:", error);
    return Response.json({ error: "chat request failed" }, { status: 502 });
  }

  if (!result) {
    return Response.json({ error: "no answer available" }, { status: 502 });
  }

  return Response.json(result);
}
