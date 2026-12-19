import { describe, expect, it } from "vitest";
import {
  computeProviderRankScore,
  computeRecencyScore,
  publicationTypeWeight,
  rankRecords,
  scoreRecord,
} from "./ranking";
import { makeRecord } from "./test-fixtures";

function wrap(record: ReturnType<typeof makeRecord>) {
  return { record, mergedFromSources: [record.source] };
}

describe("publicationTypeWeight", () => {
  it("weights meta-analyses highest and protocols at zero", () => {
    expect(publicationTypeWeight("meta_analysis")).toBeGreaterThan(
      publicationTypeWeight("rct"),
    );
    expect(publicationTypeWeight("rct")).toBeGreaterThan(publicationTypeWeight("case_report"));
    expect(publicationTypeWeight("protocol")).toBe(0);
  });
});

describe("computeRecencyScore", () => {
  it("scores 1 for the current year and fades to 0 by 20 years old", () => {
    expect(computeRecencyScore(2026, 2026)).toBe(1);
    expect(computeRecencyScore(2006, 2026)).toBe(0);
    expect(computeRecencyScore(1990, 2026)).toBe(0);
  });

  it("returns 0 for an unknown year rather than penalizing unfairly hard or guessing", () => {
    expect(computeRecencyScore(null, 2026)).toBe(0);
  });
});

describe("computeProviderRankScore", () => {
  it("scores 1 at rank 0, fading as rank increases", () => {
    expect(computeProviderRankScore(0)).toBe(1);
    expect(computeProviderRankScore(1)).toBeCloseTo(0.5);
    expect(computeProviderRankScore(14)).toBeCloseTo(1 / 15);
  });

  it("scores 0 when no source ever ranked the record", () => {
    expect(computeProviderRankScore(undefined)).toBe(0);
  });
});

describe("scoreRecord / rankRecords", () => {
  it("research-quality analysis 2026-12-19: breaks a tie in favor of the record a source itself ranked higher, without overriding relevance/study design", () => {
    const rankedFirstBySource = wrap(
      makeRecord({ title: "Same Title", publicationType: "rct", providerRank: 0 }),
    );
    const rankedLastBySource = wrap(
      makeRecord({ title: "Same Title", publicationType: "rct", providerRank: 14 }),
    );

    const ranked = rankRecords([rankedLastBySource, rankedFirstBySource], "same title");
    expect(ranked[0].deduped).toBe(rankedFirstBySource);

    // Still just a minor tie-breaker (weight 1) — a genuinely more relevant
    // or better-designed record always wins regardless of provider rank.
    const lowRankButRelevantMeta = wrap(
      makeRecord({
        title: "Spaced Repetition Meta-Analysis",
        publicationType: "meta_analysis",
        providerRank: 14,
      }),
    );
    const topRankButIrrelevant = wrap(
      makeRecord({ title: "Completely Unrelated", publicationType: "case_report", providerRank: 0 }),
    );
    const rankedByRelevance = rankRecords(
      [topRankButIrrelevant, lowRankButRelevantMeta],
      "spaced repetition",
    );
    expect(rankedByRelevance[0].deduped).toBe(lowRankButRelevantMeta);
  });

  it("ranks a highly relevant meta-analysis above an irrelevant one", () => {
    const relevant = wrap(
      makeRecord({
        title: "Spaced Repetition Improves Long-Term Retention",
        publicationType: "meta_analysis",
        dataCompleteness: "abstract",
        abstract: "spaced repetition retention",
      }),
    );
    const irrelevant = wrap(
      makeRecord({
        title: "Unrelated Topic Entirely",
        publicationType: "meta_analysis",
      }),
    );

    const ranked = rankRecords([irrelevant, relevant], "spaced repetition retention");
    expect(ranked[0].deduped).toBe(relevant);
  });

  it("prefers a stronger study design when relevance ties", () => {
    const rct = wrap(
      makeRecord({ title: "Sleep and Melatonin", publicationType: "rct" }),
    );
    const caseReport = wrap(
      makeRecord({ title: "Sleep and Melatonin", publicationType: "case_report" }),
    );

    const ranked = rankRecords([caseReport, rct], "sleep melatonin");
    expect(ranked[0].deduped).toBe(rct);
  });

  it("does not let recency alone override relevance and study design", () => {
    const oldButRelevantMeta = wrap(
      makeRecord({
        title: "Spaced Repetition Meta-Analysis",
        publicationType: "meta_analysis",
        year: 2000,
      }),
    );
    const newButIrrelevant = wrap(
      makeRecord({ title: "Completely Unrelated", publicationType: "case_report", year: 2026 }),
    );

    const ranked = rankRecords([newButIrrelevant, oldButRelevantMeta], "spaced repetition");
    expect(ranked[0].deduped).toBe(oldButRelevantMeta);
  });

  it("applies a small penalty for corrected records without excluding them", () => {
    const base = makeRecord({ title: "Same Title", retractionStatus: "none" });
    const corrected = makeRecord({ title: "Same Title", retractionStatus: "corrected" });

    const scoreBase = scoreRecord(wrap(base), "same title");
    const scoreCorrected = scoreRecord(wrap(corrected), "same title");
    expect(scoreCorrected).toBeLessThan(scoreBase);
  });
});
