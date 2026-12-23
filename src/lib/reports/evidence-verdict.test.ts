import { describe, expect, it } from "vitest";
import type { NormalizedRecord } from "@/lib/source-adapters/types";
import type { SearchRunResult } from "@/lib/search/run-search";
import { NO_FILTERS } from "@/lib/search/filters";
import { makeRecord } from "@/lib/search/test-fixtures";
import { assessEligibility } from "@/lib/eligibility/eligibility";
import { buildPremiumReportData, type PremiumReportData } from "./premium-report";
import type { ClaimVerificationItem } from "@/lib/ai/claim-verification";
import {
  buildEvidenceForAgainst,
  buildSynthesisConfidenceRadar,
  classifyComparisonRows,
  deriveEvidenceVerdict,
  explainContradiction,
} from "./evidence-verdict";

function fakeSearchResult(records: NormalizedRecord[]): SearchRunResult {
  const scored = records.map((record) => ({
    deduped: { record, mergedFromSources: [record.source] },
    score: 0,
  }));
  return {
    query: "Hilft X gegen Y?",
    topicSlug: "lernen-bildung",
    searchDate: "2026-07-25T12:00:00.000Z",
    screeningVersion: "screening-v2",
    candidateCount: records.length,
    duplicatesRemoved: 0,
    includedCount: records.length,
    excludedByReason: { retracted: 0, protocol_only: 0, insufficient_detail: 0, not_relevant: 0, animal_production_context: 0 },
    filtersApplied: NO_FILTERS,
    excludedByFilterCount: 0,
    perSource: [{ source: "openalex", ok: true, recordCount: records.length }],
    rankedIncluded: scored,
    detailed: scored,
  };
}

function buildReport(records: NormalizedRecord[]): PremiumReportData {
  const result = fakeSearchResult(records);
  return buildPremiumReportData({ searchResult: result, eligibility: assessEligibility(result), locale: "de" });
}

function withClaims(
  report: PremiumReportData,
  claims: ClaimVerificationItem[] | null,
): PremiumReportData {
  return { ...report, claimVerifications: claims };
}

function claim(
  classification: ClaimVerificationItem["classification"],
  supportingStudyIds: string[] = [],
): ClaimVerificationItem {
  return { statement: "s", supportingStudyIds, classification, limitationsNote: null };
}

describe("deriveEvidenceVerdict", () => {
  it("is insufficient_evidence when confidence is not_assessed, regardless of claims", () => {
    const report = withClaims(buildReport([]), [claim("supported")]);
    expect(deriveEvidenceVerdict(report)).toBe("insufficient_evidence");
  });

  it("falls back to insufficient_evidence from confidence alone when claimVerifications never ran and confidence is very_uncertain", () => {
    // deriveConfidenceLabel (teaser.ts) never actually produces
    // "very_uncertain" today — it's a defined ConfidenceLabel value
    // reserved for a future AI-assessed confidence model (see its doc
    // comment). Set it directly to prove this function still handles it
    // correctly if/when that model starts producing it.
    const report = withClaims({ ...buildReport([makeRecord()]), confidenceLabel: "very_uncertain" }, null);
    expect(deriveEvidenceVerdict(report)).toBe("insufficient_evidence");
  });

  it("falls back to partially_supported (never higher) from a 'limited' structural confidence alone", () => {
    const records = [makeRecord({ dataCompleteness: "abstract" }), makeRecord({ dataCompleteness: "abstract" })];
    const report = withClaims(buildReport(records), null);
    expect(report.confidenceLabel).toBe("limited");
    expect(deriveEvidenceVerdict(report)).toBe("partially_supported");
  });

  it("never escalates to mostly_supported from structural confidence alone (no independent claim check ran)", () => {
    const records = Array.from({ length: 9 }, () =>
      makeRecord({ dataCompleteness: "abstract", publicationType: "rct" }),
    );
    const report = withClaims(buildReport(records), null);
    expect(deriveEvidenceVerdict(report)).toBe("partially_supported");
  });

  // Two records at minimum throughout below: assessEligibility needs at
  // least LIMITATIONS_MIN_INCLUDED_STUDIES included studies to avoid
  // "not_eligible" (-> confidenceLabel "not_assessed"), which would
  // short-circuit to "insufficient_evidence" before the claims are ever
  // considered and make these tests pass for the wrong reason.
  function eligibleTwoRecordReport(claims: ClaimVerificationItem[]) {
    const records = [makeRecord({ dataCompleteness: "abstract" }), makeRecord({ dataCompleteness: "abstract" })];
    return withClaims(buildReport(records), claims);
  }

  it("is mostly_supported only when every independently verified claim is supported", () => {
    const report = eligibleTwoRecordReport([claim("supported"), claim("supported")]);
    expect(deriveEvidenceVerdict(report)).toBe("mostly_supported");
  });

  it("is contradictory when claims disagree (some supported, some contradicted)", () => {
    const report = eligibleTwoRecordReport([claim("supported"), claim("contradicted")]);
    expect(deriveEvidenceVerdict(report)).toBe("contradictory");
  });

  it("is not_convincing when claims are contradicted with no supporting claim at all", () => {
    const report = eligibleTwoRecordReport([claim("contradicted"), claim("contradicted")]);
    expect(deriveEvidenceVerdict(report)).toBe("not_convincing");
  });

  it("is insufficient_evidence when every claim is inconclusive", () => {
    const report = eligibleTwoRecordReport([claim("inconclusive"), claim("inconclusive")]);
    expect(deriveEvidenceVerdict(report)).toBe("insufficient_evidence");
  });

  it("is partially_supported for a supported+partially_supported mix with no contradiction", () => {
    const report = eligibleTwoRecordReport([claim("supported"), claim("partially_supported")]);
    expect(deriveEvidenceVerdict(report)).toBe("partially_supported");
  });
});

describe("buildEvidenceForAgainst", () => {
  it("returns null when claim verification never ran — never an empty-but-present result", () => {
    const report = withClaims(buildReport([makeRecord()]), null);
    expect(buildEvidenceForAgainst(report)).toBeNull();
  });

  it("returns null when claimVerifications is an empty array", () => {
    const report = withClaims(buildReport([makeRecord()]), []);
    expect(buildEvidenceForAgainst(report)).toBeNull();
  });

  it("groups studies into supporting/contradicting/neutral by classification", () => {
    const records = [
      makeRecord({ title: "Study A", authors: ["A"], year: 2020 }),
      makeRecord({ title: "Study B", authors: ["B"], year: 2021 }),
      makeRecord({ title: "Study C", authors: ["C"], year: 2022 }),
    ];
    const report = buildReport(records);
    const [a, b, c] = report.profiles;

    // IDs are the "S1"/"S2"/"S3" positional tokens report-enrichment.ts
    // assigns for the AI round-trip (see evidence-verdict.ts's
    // buildEvidenceForAgainst doc comment) — never the citation text.
    const withVerifications = withClaims(report, [
      claim("supported", ["S1"]),
      claim("contradicted", ["S2"]),
      claim("inconclusive", ["S3"]),
    ]);

    const result = buildEvidenceForAgainst(withVerifications);
    expect(result).not.toBeNull();
    expect(result!.supporting.map((p) => p.citation)).toEqual([a.citation]);
    expect(result!.contradicting.map((p) => p.citation)).toEqual([b.citation]);
    // inconclusive-only references land in neutral, never silently "supporting".
    expect(result!.neutralOrUnclassified.map((p) => p.citation)).toEqual([c.citation]);
  });

  it("still matches a study with a long, punctuation-heavy citation (regression: join must use the positional token, never the citation text, since an LLM cannot be relied on to echo a long citation back byte-for-byte)", () => {
    const records = [
      makeRecord({
        title:
          "Exercise combined with creatine supplementation for skeletal muscle hypertrophy: mechanistic basis, nutritional context, and applications.",
        authors: ["Huang H", "Zhang H", "Fan M", "Wang L", "Li Y"],
        year: 2027,
      }),
    ];
    const report = buildReport(records);
    const [a] = report.profiles;
    const withVerifications = withClaims(report, [claim("supported", ["S1"])]);
    const result = buildEvidenceForAgainst(withVerifications);
    expect(result!.supporting.map((p) => p.citation)).toEqual([a.citation]);
    expect(result!.neutralOrUnclassified).toEqual([]);
  });

  it("treats partially_supported the same as supported for grouping purposes", () => {
    const records = [makeRecord({ title: "Study A", authors: ["A"], year: 2020 })];
    const report = buildReport(records);
    const [a] = report.profiles;
    const withVerifications = withClaims(report, [claim("partially_supported", ["S1"])]);
    const result = buildEvidenceForAgainst(withVerifications);
    expect(result!.supporting.map((p) => p.citation)).toEqual([a.citation]);
  });
});

describe("classifyComparisonRows", () => {
  it("returns null when claim verification never ran — never an empty-but-present result", () => {
    const report = withClaims(buildReport([makeRecord()]), null);
    expect(classifyComparisonRows(report)).toBeNull();
  });

  it("returns null when claimVerifications is an empty array", () => {
    const report = withClaims(buildReport([makeRecord()]), []);
    expect(classifyComparisonRows(report)).toBeNull();
  });

  it("classifies each comparison row by index, aligned with report.comparison's order (same detailedRecords.map(...) order as report.profiles)", () => {
    const records = [
      makeRecord({ title: "Study A", authors: ["A"], year: 2020 }),
      makeRecord({ title: "Study B", authors: ["B"], year: 2021 }),
      makeRecord({ title: "Study C", authors: ["C"], year: 2022 }),
    ];
    const report = buildReport(records);
    const withVerifications = withClaims(report, [
      claim("supported", ["S1"]),
      claim("contradicted", ["S2"]),
      claim("inconclusive", ["S3"]),
    ]);

    expect(classifyComparisonRows(withVerifications)).toEqual([
      "supporting",
      "contradicting",
      "unclassified",
    ]);
  });

  it("treats partially_supported the same as supported", () => {
    const report = buildReport([makeRecord()]);
    const withVerifications = withClaims(report, [claim("partially_supported", ["S1"])]);
    expect(classifyComparisonRows(withVerifications)).toEqual(["supporting"]);
  });
});

describe("buildSynthesisConfidenceRadar", () => {
  it("returns null when claim verification never ran", () => {
    const report = withClaims(buildReport([makeRecord()]), null);
    expect(buildSynthesisConfidenceRadar(report)).toBeNull();
  });

  it("returns null when claimVerifications is an empty array", () => {
    const report = withClaims(buildReport([makeRecord()]), []);
    expect(buildSynthesisConfidenceRadar(report)).toBeNull();
  });

  it("returns null when every claim is inconclusive — nothing classifiable to measure agreement over", () => {
    const report = withClaims(buildReport([makeRecord()]), [claim("inconclusive")]);
    expect(buildSynthesisConfidenceRadar(report)).toBeNull();
  });

  it("returns null when there are no included study profiles", () => {
    const report = withClaims(buildReport([]), [claim("supported")]);
    expect(buildSynthesisConfidenceRadar(report)).toBeNull();
  });

  it("scores consistency as 1.0 when all classifiable claims agree in the same direction (all-supporting)", () => {
    const report = withClaims(buildReport([makeRecord()]), [
      claim("supported", ["S1"]),
      claim("partially_supported", ["S1"]),
    ]);
    expect(buildSynthesisConfidenceRadar(report)?.consistency).toBe(1);
  });

  it("scores consistency as 1.0 when all classifiable claims agree in the same direction (all-contradicting — direction-agnostic)", () => {
    const report = withClaims(buildReport([makeRecord()]), [claim("contradicted", ["S1"])]);
    expect(buildSynthesisConfidenceRadar(report)?.consistency).toBe(1);
  });

  it("scores consistency as 0.5 for an even supported/contradicted split", () => {
    const report = withClaims(buildReport([makeRecord()]), [
      claim("supported", ["S1"]),
      claim("contradicted", ["S1"]),
    ]);
    expect(buildSynthesisConfidenceRadar(report)?.consistency).toBe(0.5);
  });

  it("computes populationCoverage as the share of profiles with a non-null population — real 0 when AI extraction never ran", () => {
    const report = withClaims(buildReport([makeRecord(), makeRecord()]), [claim("supported", ["S1"])]);
    expect(buildSynthesisConfidenceRadar(report)?.populationCoverage).toBe(0);
  });

  it("computes populationCoverage from however many profiles actually have an extracted population", () => {
    const report = buildReport([makeRecord(), makeRecord()]);
    const withPopulation = {
      ...report,
      profiles: [
        { ...report.profiles[0], population: "Adults 18-40" },
        report.profiles[1],
      ],
      claimVerifications: [claim("supported", ["S1"])],
    };
    expect(buildSynthesisConfidenceRadar(withPopulation)?.populationCoverage).toBe(0.5);
  });

  it("caps evidenceBreadth at 1 and scales it against the same 8-study bar as the 'higher' confidence label", () => {
    const fourStudies = withClaims(buildReport([makeRecord(), makeRecord(), makeRecord(), makeRecord()]), [
      claim("supported", ["S1"]),
    ]);
    expect(buildSynthesisConfidenceRadar(fourStudies)?.evidenceBreadth).toBe(0.5);

    const manyStudies = withClaims(
      buildReport(Array.from({ length: 10 }, () => makeRecord())),
      [claim("supported", ["S1"])],
    );
    expect(buildSynthesisConfidenceRadar(manyStudies)?.evidenceBreadth).toBe(1);
  });
});

describe("explainContradiction", () => {
  it("says there is no disagreement when one side is empty", () => {
    const explanation = explainContradiction({ supporting: [], contradicting: [], neutralOrUnclassified: [] });
    expect(explanation.hasDisagreement).toBe(false);
    expect(explanation.determinable).toBe(false);
  });

  it("is not determinable when population/intervention are identical or unknown on both sides", () => {
    const supporting = [makeProfile({ population: "Adults", intervention: "X" })];
    const contradicting = [makeProfile({ population: "Adults", intervention: "X" })];
    const explanation = explainContradiction({ supporting, contradicting, neutralOrUnclassified: [] });
    expect(explanation.hasDisagreement).toBe(true);
    expect(explanation.determinable).toBe(false);
    expect(explanation.populationDiffers).toBe(false);
    expect(explanation.interventionDiffers).toBe(false);
  });

  it("flags a population difference found literally in the extracted text, never inferred", () => {
    const supporting = [makeProfile({ population: "Adults 18-30", intervention: "X" })];
    const contradicting = [makeProfile({ population: "Adults 65+", intervention: "X" })];
    const explanation = explainContradiction({ supporting, contradicting, neutralOrUnclassified: [] });
    expect(explanation.determinable).toBe(true);
    expect(explanation.populationDiffers).toBe(true);
    expect(explanation.interventionDiffers).toBe(false);
  });

  it("flags an intervention difference", () => {
    const supporting = [makeProfile({ population: "Adults", intervention: "Daily dosing" })];
    const contradicting = [makeProfile({ population: "Adults", intervention: "Weekly dosing" })];
    const explanation = explainContradiction({ supporting, contradicting, neutralOrUnclassified: [] });
    expect(explanation.interventionDiffers).toBe(true);
  });
});

function makeProfile(overrides: { population?: string | null; intervention?: string | null }) {
  return {
    citation: "A (2020). X.",
    design: "rct" as const,
    source: "openalex" as const,
    sourceUrl: null,
    doi: null,
    dataCompleteness: "abstract" as const,
    studySubject: "unknown" as const,
    population: overrides.population ?? null,
    intervention: overrides.intervention ?? null,
    outcome: null,
    result: null,
    uncertainty: null,
    limitations: null,
    fundingConflicts: null,
  };
}
