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
    query: "Verbessert Kreatin die Gedächtnisleistung?",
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
  intervention: "Kreatin",
  outcome: "Gedächtnisleistung",
  result: "Leichte Verbesserung",
  uncertainty: null,
  limitations: "Kleine Stichprobe",
  fundingConflicts: null,
};

const SYNTHESIS: ReportSynthesisResult = {
  keyFindings: ["Kreatin verbessert die Gedächtnisleistung leicht."],
  synthesis: "Die eine eingeschlossene Studie zeigt einen kleinen positiven Effekt.",
  practicalInterpretation: "Allgemeine Orientierung, keine individuelle Beratung.",
};

const SUB_CLAIMS = ["Kreatin verbessert das Gedächtnis.", "Der Effekt beträgt 30%."];

const VERIFICATION: ClaimVerificationResult = {
  claims: [
    {
      statement: SYNTHESIS.keyFindings[0],
      supportingStudyIds: ["study-1"],
      classification: "supported",
      limitationsNote: null,
    },
    {
      statement: SUB_CLAIMS[0],
      supportingStudyIds: ["study-1"],
      classification: "supported",
      limitationsNote: null,
    },
    {
      statement: SUB_CLAIMS[1],
      supportingStudyIds: [],
      classification: "inconclusive",
      limitationsNote: "Keine der Studien misst eine konkrete Prozentangabe.",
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

describe("enrichPremiumReportWithAi — Claim Auditor sub-claims (LAUNCH_V2_PLAN.md PKG-10)", () => {
  it("appends the user's own sub-claims to the AI's key findings in the same verification call", async () => {
    const { result, record } = fakeSearchResult();
    const report = buildReport(result);

    const extractStudyFields = vi.fn().mockResolvedValue(FIELDS);
    const synthesizeReport = vi.fn().mockResolvedValue(SYNTHESIS);
    const verifyClaims = vi.fn().mockResolvedValue(VERIFICATION);

    const enriched = await enrichPremiumReportWithAi(
      { report, detailedRecords: [record], claimAuditorSubClaims: SUB_CLAIMS },
      { extractStudyFields, synthesizeReport, verifyClaims },
    );

    expect(verifyClaims).toHaveBeenCalledTimes(1);
    expect(verifyClaims).toHaveBeenCalledWith(
      expect.objectContaining({ claims: [...SYNTHESIS.keyFindings, ...SUB_CLAIMS] }),
    );
    expect(enriched.claimVerifications).toEqual(VERIFICATION.claims);
  });

  it("still verifies the sub-claims even when synthesis itself returns null (not gated on synthesis succeeding)", async () => {
    const { result, record } = fakeSearchResult();
    const report = buildReport(result);

    const extractStudyFields = vi.fn().mockResolvedValue(FIELDS);
    const synthesizeReport = vi.fn().mockResolvedValue(null);
    const verifyClaims = vi.fn().mockResolvedValue({
      claims: [VERIFICATION.claims[1], VERIFICATION.claims[2]],
    });

    const enriched = await enrichPremiumReportWithAi(
      { report, detailedRecords: [record], claimAuditorSubClaims: SUB_CLAIMS },
      { extractStudyFields, synthesizeReport, verifyClaims },
    );

    expect(verifyClaims).toHaveBeenCalledWith(expect.objectContaining({ claims: SUB_CLAIMS }));
    expect(enriched.claimVerifications).toEqual([VERIFICATION.claims[1], VERIFICATION.claims[2]]);
  });

  it("behaves exactly as before (unaffected) when claimAuditorSubClaims is null", async () => {
    const { result, record } = fakeSearchResult();
    const report = buildReport(result);

    const extractStudyFields = vi.fn().mockResolvedValue(FIELDS);
    const synthesizeReport = vi.fn().mockResolvedValue(SYNTHESIS);
    const verifyClaims = vi.fn().mockResolvedValue({ claims: [VERIFICATION.claims[0]] });

    const enriched = await enrichPremiumReportWithAi(
      { report, detailedRecords: [record], claimAuditorSubClaims: null },
      { extractStudyFields, synthesizeReport, verifyClaims },
    );

    expect(verifyClaims).toHaveBeenCalledWith(expect.objectContaining({ claims: SYNTHESIS.keyFindings }));
    expect(enriched.claimVerifications).toEqual([VERIFICATION.claims[0]]);
  });
});
