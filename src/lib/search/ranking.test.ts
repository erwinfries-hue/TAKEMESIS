import { describe, expect, it } from "vitest";
import {
  computeCitationScore,
  computeProviderRankScore,
  computeRecencyScore,
  DEFAULT_WEIGHTS,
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

describe("computeCitationScore", () => {
  it("scores 0 for zero, negative, or unknown citation counts", () => {
    expect(computeCitationScore(0)).toBe(0);
    expect(computeCitationScore(-1)).toBe(0);
    expect(computeCitationScore(undefined)).toBe(0);
  });

  it("scores on a log10 scale, capped at 1.0", () => {
    expect(computeCitationScore(10)).toBeCloseTo(Math.log10(11) / 4, 5);
    expect(computeCitationScore(100)).toBeCloseTo(0.5, 2);
    expect(computeCitationScore(1000)).toBeCloseTo(0.75, 2);
    expect(computeCitationScore(10_000)).toBeCloseTo(1, 5);
    // A landmark paper with 100,000+ citations still caps at 1.0 — never
    // lets one outlier swamp every other ranking signal.
    expect(computeCitationScore(1_000_000)).toBe(1);
  });
});

describe("scoreRecord / rankRecords", () => {
  it("DEFAULT_WEIGHTS.citation is 0 — citation count has no effect unless explicitly enabled", () => {
    const uncited = wrap(makeRecord({ title: "Same Title", citationCount: 0 }));
    const highlyCited = wrap(makeRecord({ title: "Same Title", citationCount: 50_000 }));
    expect(scoreRecord(uncited, "same title")).toBe(scoreRecord(highlyCited, "same title"));
  });

  it("research-quality analysis 2026-12-19 (RANKING_CITATION_COUNT_ENABLED): a well-cited record outranks an equally-relevant uncited one once the weight is turned on, without overriding a genuinely better study design", () => {
    const weights = { ...DEFAULT_WEIGHTS, citation: 1 };
    const uncited = wrap(makeRecord({ title: "Same Title", citationCount: 0 }));
    const highlyCited = wrap(makeRecord({ title: "Same Title", citationCount: 5000 }));

    const ranked = rankRecords([uncited, highlyCited], "same title", { weights });
    expect(ranked[0].deduped).toBe(highlyCited);

    // Still just a minor tie-breaker — a genuinely better study design wins
    // regardless of citation count, same spirit as the provider-rank test
    // above.
    const highlyCitedCaseReport = wrap(
      makeRecord({ title: "Same Title", publicationType: "case_report", citationCount: 50_000 }),
    );
    const uncitedMeta = wrap(
      makeRecord({ title: "Same Title", publicationType: "meta_analysis", citationCount: 0 }),
    );
    const rankedByDesign = rankRecords([highlyCitedCaseReport, uncitedMeta], "same title", {
      weights,
    });
    expect(rankedByDesign[0].deduped).toBe(uncitedMeta);
  });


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
