import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env/server", () => ({
  serverEnv: {
    ANTHROPIC_API_KEY: "test-key",
    AI_EXTRACTION_ENABLED: true,
    AI_MODEL: "test-model",
    AI_MAX_INPUT_CHARS: 24000,
  },
}));

import { makeRecord } from "@/lib/search/test-fixtures";
import { buildPremiumReportData } from "@/lib/reports/premium-report";
import { assessEligibility } from "@/lib/eligibility/eligibility";
import type { SearchRunResult } from "@/lib/search/run-search";
import { NO_FILTERS } from "@/lib/search/filters";
import { InMemoryStudyCacheRepository } from "@/lib/studies/in-memory-study-cache-repository";
import type { StudyCacheRepository } from "@/lib/studies/study-cache-repository";
import type { ExtractedStudyFields } from "./study-extraction";
import type { ReportSynthesisResult } from "./report-synthesis";
import { enrichPremiumReportWithAi } from "./report-enrichment";

function fakeSearchResult() {
  const record = makeRecord({ title: "A Trial", abstract: "An abstract." });
  const scored = [{ deduped: { record, mergedFromSources: [record.source] }, score: 0 }];
  const result: SearchRunResult = {
    query: "Does X help with Y?",
    topicSlug: "lernen-bildung",
    searchDate: "2026-07-25T12:00:00.000Z",
    screeningVersion: "screening-v2",
    candidateCount: 1,
    duplicatesRemoved: 0,
    includedCount: 1,
    excludedByReason: { retracted: 0, protocol_only: 0, insufficient_detail: 0, not_relevant: 0, animal_production_context: 0 },
    filtersApplied: NO_FILTERS,
    excludedByFilterCount: 0,
    perSource: [{ source: "openalex", ok: true, recordCount: 1 }],
    rankedIncluded: scored,
    detailed: scored,
  };
  return { result, record };
}

const FIELDS: ExtractedStudyFields = {
  population: "Adults",
  intervention: "X",
  outcome: "Y",
  result: "Increase in Y",
  uncertainty: null,
  limitations: "Small sample",
  fundingConflicts: null,
};

const SYNTHESIS: ReportSynthesisResult = {
  keyFindings: ["X modestly increases Y."],
  synthesis: "The one included study shows a small positive effect.",
  practicalInterpretation: "General orientation only, not individualized advice.",
};

describe("enrichPremiumReportWithAi (AI_EXTRACTION_ENABLED=true, mocked env)", () => {
  it("populates profiles, comparison, key findings, and synthesis text from the injected AI functions", async () => {
    const { result, record } = fakeSearchResult();
    const report = buildPremiumReportData({
      searchResult: result,
      eligibility: assessEligibility(result),
      locale: "de",
    });

    const extractStudyFields = vi.fn().mockResolvedValue(FIELDS);
    const synthesizeReport = vi.fn().mockResolvedValue(SYNTHESIS);
    const verifyClaims = vi.fn();

    const enriched = await enrichPremiumReportWithAi(
      { report, detailedRecords: [record] },
      { extractStudyFields, synthesizeReport, verifyClaims },
    );

    expect(enriched.profiles[0]).toMatchObject(FIELDS);
    expect(enriched.comparison[0].outcome).toBe(FIELDS.outcome);
    expect(enriched.comparison[0].keyFinding).toBe(FIELDS.result);
    expect(enriched.comparison[0].limitations).toBe(FIELDS.limitations);
    expect(enriched.keyFindings).toEqual(SYNTHESIS.keyFindings);
    expect(enriched.aiSynthesisAttempted).toBe(true);
    expect(enriched.synthesisAvailable).toBe(true);
    expect(enriched.synthesisText).toBe(SYNTHESIS.synthesis);
    expect(enriched.practicalInterpretationAvailable).toBe(true);
    expect(enriched.practicalInterpretationText).toBe(SYNTHESIS.practicalInterpretation);
    // CLAIM_VERIFICATION_ENABLED is unset in this file's mocked env — the
    // independent verification pass must stay off by its own kill-switch
    // even though AI_EXTRACTION_ENABLED is on.
    expect(verifyClaims).not.toHaveBeenCalled();
    expect(enriched.claimVerifications).toBeNull();
  });

  it("falls back to the unchanged report if the AI call throws — never crashes, never fabricates", async () => {
    const { result, record } = fakeSearchResult();
    const report = buildPremiumReportData({
      searchResult: result,
      eligibility: assessEligibility(result),
      locale: "de",
    });

    const extractStudyFields = vi.fn().mockRejectedValue(new Error("AI is down"));
    const synthesizeReport = vi.fn();

    const enriched = await enrichPremiumReportWithAi(
      { report, detailedRecords: [record] },
      { extractStudyFields, synthesizeReport },
    );

    // Everything else falls back unchanged, but aiSynthesisAttempted must
    // still flip to true: a genuine attempt was made (and failed) here, so
    // the report must not read as "AI never configured" (Final-Launch-Audit
    // finding, 2026-12-23 — PendingAiNotice's synthesisFailed reason depends
    // on this distinction).
    expect(enriched).toEqual({ ...report, aiSynthesisAttempted: true });
    expect(enriched.keyFindings).toBeNull();
    expect(enriched.synthesisAvailable).toBe(false);
  });

  it("flips aiSynthesisAttempted to true even when the synthesis call itself returns null (malformed AI response, schema validation failed) — the exact failure mode a real paid report with 36 included studies hit (Final-Launch-Audit, 2026-12-23)", async () => {
    const { result, record } = fakeSearchResult();
    const report = buildPremiumReportData({
      searchResult: result,
      eligibility: assessEligibility(result),
      locale: "de",
    });

    const extractStudyFields = vi.fn().mockResolvedValue(FIELDS);
    // synthesizeReport itself never throws on a malformed model response —
    // it catches the schema-validation failure internally and resolves null
    // (see report-synthesis.ts) — so this mock mirrors that real contract.
    const synthesizeReport = vi.fn().mockResolvedValue(null);

    const enriched = await enrichPremiumReportWithAi(
      { report, detailedRecords: [record] },
      { extractStudyFields, synthesizeReport },
    );

    expect(enriched.aiSynthesisAttempted).toBe(true);
    expect(enriched.synthesisAvailable).toBe(false);
    expect(enriched.keyFindings).toBeNull();
  });

  it("never touches the structural studySubject signal — AI extraction has no concept of it (Final-Launch-Audit L-10/BUG-04)", async () => {
    const animalRecord = makeRecord({
      title: "Stem cell therapy improves cardiac function",
      meshHeadings: ["Animals", "Swine"],
    });
    const scored = [{ deduped: { record: animalRecord, mergedFromSources: [animalRecord.source] }, score: 0 }];
    const result: SearchRunResult = {
      ...fakeSearchResult().result,
      rankedIncluded: scored,
      detailed: scored,
    };
    const report = buildPremiumReportData({
      searchResult: result,
      eligibility: assessEligibility(result),
      locale: "de",
    });
    expect(report.profiles[0].studySubject).toBe("animal");

    const extractStudyFields = vi.fn().mockResolvedValue(FIELDS);
    const synthesizeReport = vi.fn().mockResolvedValue(SYNTHESIS);

    const enriched = await enrichPremiumReportWithAi(
      { report, detailedRecords: [animalRecord] },
      { extractStudyFields, synthesizeReport, verifyClaims: vi.fn() },
    );

    // Even though AI extraction ran and replaced population/outcome/etc.,
    // the animal flag — which AI extraction knows nothing about — is still
    // there afterwards, exactly as the structural build set it.
    expect(enriched.profiles[0].studySubject).toBe("animal");
    expect(enriched.comparison[0].studySubject).toBe("animal");
    expect(enriched.sources[0].studySubject).toBe("animal");
  });
});

describe("enrichPremiumReportWithAi — study cache (read-through)", () => {
  it("reuses a cached extraction and never calls the AI client on a cache hit", async () => {
    const { result, record } = fakeSearchResult();
    const report = buildPremiumReportData({
      searchResult: result,
      eligibility: assessEligibility(result),
      locale: "de",
    });

    const studyCache = new InMemoryStudyCacheRepository();
    await studyCache.upsert({ record, aiFields: FIELDS });

    const extractStudyFields = vi.fn();
    const synthesizeReport = vi.fn().mockResolvedValue(SYNTHESIS);

    const enriched = await enrichPremiumReportWithAi(
      { report, detailedRecords: [record] },
      { extractStudyFields, synthesizeReport, studyCache },
    );

    expect(extractStudyFields).not.toHaveBeenCalled();
    expect(enriched.profiles[0]).toMatchObject(FIELDS);
  });

  it("extracts live on a cache miss and writes the result through to the cache", async () => {
    const { result, record } = fakeSearchResult();
    const report = buildPremiumReportData({
      searchResult: result,
      eligibility: assessEligibility(result),
      locale: "de",
    });

    const studyCache = new InMemoryStudyCacheRepository();
    const extractStudyFields = vi.fn().mockResolvedValue(FIELDS);
    const synthesizeReport = vi.fn().mockResolvedValue(SYNTHESIS);

    const enriched = await enrichPremiumReportWithAi(
      { report, detailedRecords: [record], topicSlug: result.topicSlug },
      { extractStudyFields, synthesizeReport, studyCache },
    );

    expect(extractStudyFields).toHaveBeenCalledTimes(1);
    expect(enriched.profiles[0]).toMatchObject(FIELDS);

    // Write-through happens fire-and-forget — flush microtasks before asserting.
    await new Promise((resolve) => setTimeout(resolve, 0));
    const cached = await studyCache.findByKey(
      record.doi ? { doi: record.doi } : { source: record.source, sourceId: record.sourceId },
    );
    expect(cached?.aiFields).toEqual(FIELDS);
    expect(cached?.topicSlugs).toEqual([result.topicSlug]);
  });

  it("extracts live when the cache lookup itself fails, without crashing", async () => {
    const { result, record } = fakeSearchResult();
    const report = buildPremiumReportData({
      searchResult: result,
      eligibility: assessEligibility(result),
      locale: "de",
    });

    const studyCache: StudyCacheRepository = {
      findByKey: vi.fn().mockRejectedValue(new Error("cache unavailable")),
      upsert: vi.fn().mockRejectedValue(new Error("cache unavailable")),
      findRecentByTopic: vi.fn().mockResolvedValue([]),
    };
    const extractStudyFields = vi.fn().mockResolvedValue(FIELDS);
    const synthesizeReport = vi.fn().mockResolvedValue(SYNTHESIS);

    const enriched = await enrichPremiumReportWithAi(
      { report, detailedRecords: [record] },
      { extractStudyFields, synthesizeReport, studyCache },
    );

    expect(extractStudyFields).toHaveBeenCalledTimes(1);
    expect(enriched.profiles[0]).toMatchObject(FIELDS);
  });
});
