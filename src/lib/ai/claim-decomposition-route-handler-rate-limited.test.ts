import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env/server", () => ({
  serverEnv: {
    ANTHROPIC_API_KEY: "test-key",
    CLAIM_AUDITOR_ENABLED: true,
    AI_MODEL: "test-model",
    RATE_LIMIT_SECRET: "test-secret",
  },
}));

import { handleClaimAuditRequest } from "./claim-decomposition-route-handler";
import type { ClaimDecomposition } from "./claim-decomposition";
import type { RateLimiter } from "@/lib/security/rate-limiter";

function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/claim-audit", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

const SAMPLE: ClaimDecomposition = {
  isCheckable: true,
  subClaims: ["Kreatin verbessert das Gedächtnis."],
  unclearTerms: [],
  derivedQuestion: "Verbessert Kreatin die Gedächtnisleistung?",
};

describe("handleClaimAuditRequest — rate limiting (LAUNCH_V2_PLAN.md PKG-10)", () => {
  it("returns 429 and never calls the AI function once the daily limit is exhausted", async () => {
    const rateLimiter: RateLimiter = { consume: vi.fn().mockResolvedValue({ allowed: false, remaining: 0 }) };
    const decomposeClaimFn = vi.fn().mockResolvedValue(SAMPLE);

    const response = await handleClaimAuditRequest(jsonRequest({ claim: "X" }), decomposeClaimFn, rateLimiter);

    expect(response.status).toBe(429);
    expect(decomposeClaimFn).not.toHaveBeenCalled();
  });

  it("proceeds normally while under the daily limit", async () => {
    const rateLimiter: RateLimiter = { consume: vi.fn().mockResolvedValue({ allowed: true, remaining: 19 }) };
    const decomposeClaimFn = vi.fn().mockResolvedValue(SAMPLE);

    const response = await handleClaimAuditRequest(jsonRequest({ claim: "X" }), decomposeClaimFn, rateLimiter);

    expect(response.status).toBe(200);
    expect(decomposeClaimFn).toHaveBeenCalledTimes(1);
  });
});
