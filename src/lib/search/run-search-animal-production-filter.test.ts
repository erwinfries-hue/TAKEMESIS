import { describe, expect, it, vi } from "vitest";

const mockServerEnv = vi.hoisted(() => ({ RELEVANCE_ANIMAL_PRODUCTION_FILTER_ENABLED: true }));
vi.mock("@/lib/env/server", () => ({ serverEnv: mockServerEnv }));

import type { SourceAdapter } from "@/lib/source-adapters/types";
import { runSearchWithAdapters } from "./run-search";
import { makeRecord } from "./test-fixtures";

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

describe("runSearchWithAdapters and RELEVANCE_ANIMAL_PRODUCTION_FILTER_ENABLED", () => {
  it("the real production case this fixes (2026-12-19): excludes a farmed-fish creatine study for a human creatine question once the flag is on", async () => {
    mockServerEnv.RELEVANCE_ANIMAL_PRODUCTION_FILTER_ENABLED = true;
    const fishStudy = makeRecord({
      title:
        "Dietary creatine differentially regulates growth, hepatic lipid metabolism and muscle characteristics in largemouth bass",
    });
    const humanStudy = makeRecord({
      title: "Creatine Supplementation for Muscle Growth: A Scoping Review of Randomized Clinical Trials",
    });

    const result = await runSearchWithAdapters(
      "creatine muscle growth",
      "ernaehrung-supplements",
      [fakeAdapter([fishStudy, humanStudy])],
      "en",
    );

    expect(result.includedCount).toBe(1);
    expect(result.rankedIncluded[0].deduped.record.title).toBe(humanStudy.title);
    expect(result.excludedByReason.animal_production_context).toBe(1);
  });

  it("never excludes the same fish study when the flag is off (default) — included like any other term-matching record", async () => {
    mockServerEnv.RELEVANCE_ANIMAL_PRODUCTION_FILTER_ENABLED = false;
    try {
      const fishStudy = makeRecord({
        title:
          "Dietary creatine differentially regulates growth, hepatic lipid metabolism and muscle characteristics in largemouth bass",
      });

      const result = await runSearchWithAdapters(
        "creatine muscle growth",
        "ernaehrung-supplements",
        [fakeAdapter([fishStudy])],
        "en",
      );

      expect(result.includedCount).toBe(1);
      expect(result.excludedByReason.animal_production_context).toBe(0);
    } finally {
      mockServerEnv.RELEVANCE_ANIMAL_PRODUCTION_FILTER_ENABLED = true;
    }
  });
});
