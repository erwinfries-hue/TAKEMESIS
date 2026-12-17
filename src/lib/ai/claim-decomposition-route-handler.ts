import "server-only";
import { z } from "zod";
import { serverEnv } from "@/lib/env/server";
import { decomposeClaim, type ClaimDecomposition } from "./claim-decomposition";
import { dailyWindowKey, hashRateLimitKey } from "@/lib/security/rate-limit-key";
import { getRateLimiter } from "@/lib/security/get-rate-limiter";
import type { RateLimiter } from "@/lib/security/rate-limiter";
import { CLAIM_AUDITOR_DAILY_LIMIT, MAX_QUESTION_LENGTH } from "@/lib/security/limits";

const REQUEST_SCHEMA = z.object({
  claim: z.string().min(1).max(MAX_QUESTION_LENGTH),
});

/**
 * Core logic behind POST /api/claim-audit, factored out for testability —
 * same pattern as report-chat-route-handler.ts.
 */
export async function handleClaimAuditRequest(
  request: Request,
  decomposeClaimFn: typeof decomposeClaim = decomposeClaim,
  rateLimiter: RateLimiter = getRateLimiter(),
): Promise<Response> {
  if (!serverEnv.CLAIM_AUDITOR_ENABLED || !serverEnv.ANTHROPIC_API_KEY) {
    return Response.json({ error: "Claim Auditor is not configured" }, { status: 503 });
  }

  const clientIdentifier =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const hashedKey = hashRateLimitKey(`claim-audit:${clientIdentifier}`);
  if (hashedKey) {
    const { allowed } = await rateLimiter.consume(dailyWindowKey(hashedKey), CLAIM_AUDITOR_DAILY_LIMIT);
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

  let result: ClaimDecomposition | null;
  try {
    result = await decomposeClaimFn(parsed.data.claim);
  } catch (error) {
    console.error("AI claim decomposition failed:", error);
    return Response.json({ error: "decomposition request failed" }, { status: 502 });
  }

  if (!result) {
    return Response.json({ error: "no decomposition available" }, { status: 502 });
  }

  return Response.json(result);
}
