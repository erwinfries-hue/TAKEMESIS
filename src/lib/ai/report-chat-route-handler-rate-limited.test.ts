import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env/server", () => ({
  serverEnv: {
    ANTHROPIC_API_KEY: "test-key",
    AI_EXTRACTION_ENABLED: true,
    AI_MODEL: "test-model",
    AI_MAX_INPUT_CHARS: 24000,
    RATE_LIMIT_SECRET: "test-secret",
  },
}));

import { handleReportChatRequest } from "./report-chat-route-handler";
import type { ReportChatResult } from "./report-chat";
import type { RateLimiter } from "@/lib/security/rate-limiter";

function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/report-chat", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

const VALID_BODY = {
  originalQuestion: "Does creatine help with muscle mass?",
  followUpQuestion: "What population was studied?",
  studies: [{ citation: "Author (2022). A trial.", design: "rct", fields: null }],
};

const SAMPLE: ReportChatResult = { answer: "Adults.", answerableFromReport: true };

describe("handleReportChatRequest — rate limiting (LAUNCH_V2_PLAN.md PKG-7)", () => {
  it("returns 429 and never calls the AI function once the daily limit is exhausted", async () => {
    const rateLimiter: RateLimiter = { consume: vi.fn().mockResolvedValue({ allowed: false, remaining: 0 }) };
    const askReportChatFn = vi.fn().mockResolvedValue(SAMPLE);

    const response = await handleReportChatRequest(jsonRequest(VALID_BODY), askReportChatFn, rateLimiter);

    expect(response.status).toBe(429);
    expect(askReportChatFn).not.toHaveBeenCalled();
  });

  it("proceeds normally while under the daily limit", async () => {
    const rateLimiter: RateLimiter = { consume: vi.fn().mockResolvedValue({ allowed: true, remaining: 29 }) };
    const askReportChatFn = vi.fn().mockResolvedValue(SAMPLE);

    const response = await handleReportChatRequest(jsonRequest(VALID_BODY), askReportChatFn, rateLimiter);

    expect(response.status).toBe(200);
    expect(askReportChatFn).toHaveBeenCalledTimes(1);
  });
});
