import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env/server", () => ({
  serverEnv: {
    ANTHROPIC_API_KEY: "test-key",
    AI_EXTRACTION_ENABLED: true,
    CLAIM_VERIFICATION_ENABLED: true,
    AI_MODEL: "test-model",
    AI_MAX_INPUT_CHARS: 24000,
  },
}));

import { makeRecord } from "@/lib/search/test-fixtures";
import { buildPremiumReportData } from "@/lib/reports/premium-report";
import { assessEligibility } from "@/lib/eligibility/eligibility";
import type { SearchRunResult } from "@/lib/search/run-search";
import { NO_FILTERS } from "@/lib/search/filters";
import type { ExtractedStudyFields } from "./study-extraction";
import type { ReportSynthesisResult } from "./report-synthesis";
import type { ClaimVerificationResult } from "./claim-verification";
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

const VERIFICATION: ClaimVerificationResult = {
  claims: [
    {
      statement: "X modestly increases Y.",
      supportingStudyIds: ["study-1"],
      classification: "supported",
      limitationsNote: "Small sample.",
    },
  ],
};

function buildReport(result: SearchRunResult) {
  return buildPremiumReportData({
    searchResult: result,
    eligibility: assessEligibility(result),
    locale: "de",
  });
}

describe("enrichPremiumReportWithAi — claim verification (CLAIM_VERIFICATION_ENABLED=true)", () => {
  it("populates claimVerifications from the injected verifyClaims function", async () => {
    const { result, record } = fakeSearchResult();
    const report = buildReport(result);

    const extractStudyFields = vi.fn().mockResolvedValue(FIELDS);
    const synthesizeReport = vi.fn().mockResolvedValue(SYNTHESIS);
    const verifyClaims = vi.fn().mockResolvedValue(VERIFICATION);

    const enriched = await enrichPremiumReportWithAi(
      { report, detailedRecords: [record] },
      { extractStudyFields, synthesizeReport, verifyClaims },
    );

    expect(verifyClaims).toHaveBeenCalledTimes(1);
    expect(verifyClaims).toHaveBeenCalledWith(
      expect.objectContaining({ claims: SYNTHESIS.keyFindings }),
    );
    expect(enriched.claimVerifications).toEqual(VERIFICATION.claims);
  });

  it("leaves claimVerifications null when the verification pass returns null (AI unavailable/malformed)", async () => {
    const { result, record } = fakeSearchResult();
    const report = buildReport(result);

    const extractStudyFields = vi.fn().mockResolvedValue(FIELDS);
    const synthesizeReport = vi.fn().mockResolvedValue(SYNTHESIS);
    const verifyClaims = vi.fn().mockResolvedValue(null);

    const enriched = await enrichPremiumReportWithAi(
      { report, detailedRecords: [record] },
      { extractStudyFields, synthesizeReport, verifyClaims },
    );

    expect(enriched.claimVerifications).toBeNull();
    // The report must still carry its synthesis — a failed verification
    // pass must not degrade the rest of an otherwise-successful enrichment.
    expect(enriched.keyFindings).toEqual(SYNTHESIS.keyFindings);
    expect(enriched.synthesisAvailable).toBe(true);
  });

  it("never claims verification happened when there are no key findings to verify", async () => {
    const { result, record } = fakeSearchResult();
    const report = buildReport(result);

    const extractStudyFields = vi.fn().mockResolvedValue(FIELDS);
    const synthesizeReport = vi.fn().mockResolvedValue(null);
    const verifyClaims = vi.fn();

    const enriched = await enrichPremiumReportWithAi(
      { report, detailedRecords: [record] },
      { extractStudyFields, synthesizeReport, verifyClaims },
    );

    expect(verifyClaims).not.toHaveBeenCalled();
    expect(enriched.claimVerifications).toBeNull();
  });
});
