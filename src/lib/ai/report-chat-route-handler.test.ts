import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env/server", () => ({
  serverEnv: {
    ANTHROPIC_API_KEY: "test-key",
    AI_EXTRACTION_ENABLED: true,
    AI_MODEL: "test-model",
    AI_MAX_INPUT_CHARS: 24000,
  },
}));

import { handleReportChatRequest } from "./report-chat-route-handler";
import type { ReportChatResult } from "./report-chat";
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
  profiles: [{ citation: "Author (2022). A trial.", design: "rct", source: "openalex", sourceUrl: null, doi: null, dataCompleteness: "abstract", studySubject: "unknown", population: null, intervention: null, outcome: null, result: null, uncertainty: null, limitations: null, fundingConflicts: null }],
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
  const report = await transitionReportStatus(repository, created.id, "ready", {
    finalPayload: FAKE_FINAL_PAYLOAD,
  });
  return { repository, report };
}

function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/report/x/chat", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

describe("handleReportChatRequest", () => {
  it("returns 404 when no report matches the token", async () => {
    const response = await handleReportChatRequest("no-such-token", jsonRequest({ followUpQuestion: "q" }), {
      reportRepository: new InMemoryReportRepository(),
    });
    expect(response.status).toBe(404);
  });

  it("returns 404 for a revoked report (red-team finding, 2026-12-19: the token is the only auth, so a revoked report must be rejected here too)", async () => {
    const { repository, report } = await setUpReadyReport();
    await repository.update(report.id, { revokedAt: new Date().toISOString() });

    const response = await handleReportChatRequest(TOKEN, jsonRequest({ followUpQuestion: "q" }), {
      reportRepository: repository,
    });
    expect(response.status).toBe(404);
  });

  it("returns 409 when the report isn't ready yet", async () => {
    const repository = new InMemoryReportRepository();
    await repository.create({
      tokenHash: hashReportToken(TOKEN),
      originalQuestion: "q",
      locale: "de",
      domainSlug: "lernen-bildung",
      sourceRoute: null,
      eligibility: "eligible",
      priceVersion: "MVP-01",
      searchStats: FAKE_SEARCH_STATS_FIXTURE,
      previewPayload: FAKE_TEASER_FIXTURE,
    });
    const response = await handleReportChatRequest(TOKEN, jsonRequest({ followUpQuestion: "q" }), {
      reportRepository: repository,
    });
    expect(response.status).toBe(409);
  });

  it("returns 400 for a malformed JSON body", async () => {
    const { repository } = await setUpReadyReport();
    const request = new Request("http://localhost/api/report/x/chat", { method: "POST", body: "not json" });
    const response = await handleReportChatRequest(TOKEN, request, { reportRepository: repository });
    expect(response.status).toBe(400);
  });

  it("returns 400 when the body fails schema validation", async () => {
    const { repository } = await setUpReadyReport();
    const response = await handleReportChatRequest(TOKEN, jsonRequest({}), { reportRepository: repository });
    expect(response.status).toBe(400);
  });

  it("returns 400 when the follow-up question exceeds the length cap", async () => {
    const { repository } = await setUpReadyReport();
    const response = await handleReportChatRequest(
      TOKEN,
      jsonRequest({ followUpQuestion: "a".repeat(1000) }),
      { reportRepository: repository },
    );
    expect(response.status).toBe(400);
  });

  it("derives the AI input from the server's own stored report, ignoring anything else in the request body", async () => {
    const { repository } = await setUpReadyReport();
    const sample: ReportChatResult = { answer: "Adults.", answerableFromReport: true };
    const askReportChatFn = vi.fn().mockResolvedValue(sample);

    const response = await handleReportChatRequest(
      TOKEN,
      jsonRequest({
        followUpQuestion: "What population was studied?",
        // A malicious/stale client sending its own studies/originalQuestion must be ignored entirely.
        originalQuestion: "Something completely different",
        studies: [{ citation: "Fabricated (2099). Fake.", design: "rct", fields: null }],
      }),
      { reportRepository: repository, askReportChatFn },
    );

    expect(response.status).toBe(200);
    expect(askReportChatFn).toHaveBeenCalledWith(
      expect.objectContaining({
        originalQuestion: "Does creatine help with muscle mass?",
        followUpQuestion: "What population was studied?",
        studies: [expect.objectContaining({ citation: "Author (2022). A trial." })],
      }),
    );
  });

  it("returns 502 when the AI call returns null", async () => {
    const { repository } = await setUpReadyReport();
    const askReportChatFn = vi.fn().mockResolvedValue(null);
    const response = await handleReportChatRequest(TOKEN, jsonRequest({ followUpQuestion: "q" }), {
      reportRepository: repository,
      askReportChatFn,
    });
    expect(response.status).toBe(502);
  });

  it("returns 502 when the AI call throws", async () => {
    const { repository } = await setUpReadyReport();
    const askReportChatFn = vi.fn().mockRejectedValue(new Error("network error"));
    const response = await handleReportChatRequest(TOKEN, jsonRequest({ followUpQuestion: "q" }), {
      reportRepository: repository,
      askReportChatFn,
    });
    expect(response.status).toBe(502);
  });
});
