import { describe, expect, it } from "vitest";
import type { SourceAdapter } from "@/lib/source-adapters/types";
import { makeRecord } from "@/lib/search/test-fixtures";
import { runSearchWithAdapters } from "@/lib/search/run-search";
import { comparePhrasings, summarizeSearchRun } from "./pilot-benchmark";

function fakeAdapter(records: ReturnType<typeof makeRecord>[]): SourceAdapter {
  return {
    capabilities: { id: "openalex", name: "openalex", domainCoverage: "broad_discovery", requiresApiKey: false },
    async search() {
      return records;
    },
    async checkStatus() {
      return { source: "openalex", ok: true, checkedAt: new Date().toISOString() };
    },
  };
}

describe("summarizeSearchRun", () => {
  it("reports 0 offTopicShare and the real eligibility for a clean, on-topic result", async () => {
    const records = Array.from({ length: 6 }, (_, i) =>
      makeRecord({
        title: `Creatine supplementation and muscle mass in healthy adults, study ${i}`,
        dataCompleteness: "full_text",
        publicationType: "rct",
      }),
    );
    const result = await runSearchWithAdapters(
      "Does creatine supplementation increase muscle mass in healthy adults?",
      "ernaehrung-supplements",
      [fakeAdapter(records)],
      "en",
    );
    const metrics = summarizeSearchRun("structured", result);
    expect(metrics.offTopicShare).toBe(0);
    expect(metrics.eligibility).toBe("eligible");
    expect(metrics.candidateCount).toBe(6);
  });

  it("reports 0 for an empty result rather than dividing by zero", async () => {
    const result = await runSearchWithAdapters("Obscure question", "ernaehrung-supplements", [fakeAdapter([])], "en");
    const metrics = summarizeSearchRun("structured", result);
    expect(metrics.offTopicShare).toBe(0);
    expect(metrics.candidateCount).toBe(0);
  });
});

describe("comparePhrasings", () => {
  it("returns both sides' metrics without collapsing them into one score", async () => {
    const goodRecords = Array.from({ length: 6 }, (_, i) =>
      makeRecord({
        title: `Creatine supplementation and muscle mass in healthy adults, study ${i}`,
        dataCompleteness: "full_text",
        publicationType: "rct",
      }),
    );
    const vagueResult = await runSearchWithAdapters("Macht Kreatin Muskeln?", "ernaehrung-supplements", [fakeAdapter([])], "de");
    const structuredResult = await runSearchWithAdapters(
      "Does creatine supplementation increase muscle mass in healthy adults?",
      "ernaehrung-supplements",
      [fakeAdapter(goodRecords)],
      "en",
    );

    const comparison = comparePhrasings(vagueResult, structuredResult);
    expect(comparison.marketPhrasing.eligibility).toBe("not_eligible");
    expect(comparison.structuredPhrasing.eligibility).toBe("eligible");
    expect(comparison).not.toHaveProperty("score");
  });
});
