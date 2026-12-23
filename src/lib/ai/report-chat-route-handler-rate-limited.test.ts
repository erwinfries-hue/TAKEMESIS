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
import { InMemoryReportRepository } from "@/lib/reports/in-memory-report-repository";
import { transitionReportStatus } from "@/lib/reports/report-service";
import { hashReportToken } from "@/lib/reports/token";
import { FAKE_SEARCH_STATS_FIXTURE, FAKE_TEASER_FIXTURE } from "@/lib/reports/report-test-fixtures";
import type { PremiumReportData } from "@/lib/reports/premium-report";

const TOKEN = "test-token-abc";

const FAKE_FINAL_PAYLOAD: PremiumReportData = {
  originalQuestion: "Does creatine help with muscle mass?",
  interpretedQuestion: null,
  locale: "de",
  reportVersion: "premium-v1",
  reportDate: new Date().toISOString(),
  searchDate: new Date().toISOString(),
  sourcesSearched: ["openalex"],
  sourcesUnavailable: [],
  candidateCount: 1,
  duplicatesRemoved: 0,
  includedCount: 1,
  studyTypeDistribution: [],
  publicationYearRange: { earliest: null, latest: null },
  confidenceLabel: "moderate",
  evidencePassport: {
    confidenceLabel: "moderate",
    studyTypeDistribution: [],
    analysisBasisDistribution: [],
    sourcesSearchedCount: 1,
    sourcesTotalCount: 1,
    publicationYearRange: { earliest: null, latest: null },
    correctedStudyCount: 0,
    unknownIntegrityCount: 0,
    includedCount: 1,
  },
  keyFindings: null,
  claimVerifications: null,
  comparison: [],
  profiles: [],
  aiSynthesisAttempted: false,
  synthesisAvailable: false,
  synthesisText: null,
  practicalInterpretationAvailable: false,
  practicalInterpretationText: null,
  sources: [],
};

async function setUpReadyReport() {
  const repository = new InMemoryReportRepository();
  const created = await repository.create({
    tokenHash: hashReportToken(TOKEN),
    originalQuestion: "Does creatine help with muscle mass?",
    locale: "de",
    domainSlug: "fitness-leistungsfaehigkeit",
    sourceRoute: null,
    eligibility: "eligible",
    priceVersion: "MVP-01",
    searchStats: FAKE_SEARCH_STATS_FIXTURE,
    previewPayload: FAKE_TEASER_FIXTURE,
  });
  await transitionReportStatus(repository, created.id, "preview_ready");
  await transitionReportStatus(repository, created.id, "checkout_started");
  await transitionReportStatus(repository, created.id, "paid", { email: "buyer@example.com" });
  await transitionReportStatus(repository, created.id, "processing");
  await transitionReportStatus(repository, created.id, "ready", { finalPayload: FAKE_FINAL_PAYLOAD });
  return repository;
}

function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/report/x/chat", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

const SAMPLE: ReportChatResult = { answer: "Adults.", answerableFromReport: true };

describe("handleReportChatRequest — rate limiting (LAUNCH_V2_PLAN.md PKG-7)", () => {
  it("returns 429 and never calls the AI function once the daily limit is exhausted", async () => {
    const reportRepository = await setUpReadyReport();
    const rateLimiter: RateLimiter = { consume: vi.fn().mockResolvedValue({ allowed: false, remaining: 0 }) };
    const askReportChatFn = vi.fn().mockResolvedValue(SAMPLE);

    const response = await handleReportChatRequest(TOKEN, jsonRequest({ followUpQuestion: "q" }), {
      reportRepository,
      askReportChatFn,
      rateLimiter,
    });

    expect(response.status).toBe(429);
    expect(askReportChatFn).not.toHaveBeenCalled();
  });

  it("proceeds normally while under the daily limit", async () => {
    const reportRepository = await setUpReadyReport();
    const rateLimiter: RateLimiter = { consume: vi.fn().mockResolvedValue({ allowed: true, remaining: 29 }) };
    const askReportChatFn = vi.fn().mockResolvedValue(SAMPLE);

    const response = await handleReportChatRequest(TOKEN, jsonRequest({ followUpQuestion: "q" }), {
      reportRepository,
      askReportChatFn,
      rateLimiter,
    });

    expect(response.status).toBe(200);
    expect(askReportChatFn).toHaveBeenCalledTimes(1);
  });
});
