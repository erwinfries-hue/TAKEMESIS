import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env/server", () => ({
  serverEnv: {
    AI_EXTRACTION_ENABLED: true,
    ANTHROPIC_API_KEY: "test-key",
    RATE_LIMIT_SECRET: "test-secret",
  },
}));

import { checkResearchability } from "./researchability";
import type { RateLimiter } from "@/lib/security/rate-limiter";

const TEST_IP = "203.0.113.1";

/**
 * Red-team finding (2026-12-19): the AI branch of this check runs
 * deliberately *before* checkFreeSearchLimit (search/page.tsx) — by
 * design, so a non-researchable question doesn't burn the free-search
 * quota — but that also meant it ran before ANY rate limit at all. Same
 * pattern as report-chat-route-handler-rate-limited.test.ts.
 */
describe("checkResearchability — rate limiting (RESEARCHABILITY_AI_DAILY_LIMIT)", () => {
  it("skips the AI call and fails open once the per-IP daily AI budget is exhausted", async () => {
    const classifyResearchability = vi.fn();
    const rateLimiter: RateLimiter = {
      consume: vi.fn().mockResolvedValue({ allowed: false, remaining: 0 }),
    };

    const result = await checkResearchability("Warum ist der Eiffelturm so hoch?", "de", TEST_IP, {
      classifyResearchability,
      rateLimiter,
    });

    expect(result).toEqual({ researchable: true, source: "ai_rate_limited" });
    expect(classifyResearchability).not.toHaveBeenCalled();
  });

  it("calls the AI classifier normally while under the daily AI budget", async () => {
    const classifyResearchability = vi.fn().mockResolvedValue(true);
    const rateLimiter: RateLimiter = {
      consume: vi.fn().mockResolvedValue({ allowed: true, remaining: 49 }),
    };

    const result = await checkResearchability("Warum ist der Eiffelturm so hoch?", "de", TEST_IP, {
      classifyResearchability,
      rateLimiter,
    });

    expect(result).toEqual({ researchable: true, source: "ai" });
    expect(classifyResearchability).toHaveBeenCalledTimes(1);
  });
});
