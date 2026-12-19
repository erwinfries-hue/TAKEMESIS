import { describe, expect, it, vi } from "vitest";

const mockServerEnv = vi.hoisted(() => ({ RANKING_CITATION_COUNT_ENABLED: true }));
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

describe("runSearchWithAdapters and RANKING_CITATION_COUNT_ENABLED", () => {
  it("ranks an equally-relevant, highly-cited record above an uncited one once the flag is on", async () => {
    mockServerEnv.RANKING_CITATION_COUNT_ENABLED = true;
    const uncited = makeRecord({ title: "Alpha Beta Study", abstract: "alpha beta", citationCount: 0 });
    const highlyCited = makeRecord({
      title: "Alpha Beta Study Replication",
      abstract: "alpha beta",
      citationCount: 5000,
    });

    const result = await runSearchWithAdapters(
      "alpha beta",
      "lernen-bildung",
      [fakeAdapter([uncited, highlyCited])],
      "en",
    );

    expect(result.detailed[0].deduped.record.citationCount).toBe(5000);
  });

  it("never lets citation count affect ranking order when the flag is off (default)", async () => {
    mockServerEnv.RANKING_CITATION_COUNT_ENABLED = false;
    try {
      const uncited = makeRecord({ title: "Alpha Beta Study", abstract: "alpha beta", citationCount: 0 });
      const highlyCited = makeRecord({
        title: "Alpha Beta Study Replication",
        abstract: "alpha beta",
        citationCount: 5000,
      });

      const result = await runSearchWithAdapters(
        "alpha beta",
        "lernen-bildung",
        [fakeAdapter([uncited, highlyCited])],
        "en",
      );

      // Both records are otherwise identical in every scored dimension —
      // with the flag off, order falls back to provider rank (index order
      // within this one fake adapter), never citation count.
      expect(result.detailed[0].deduped.record.citationCount).toBe(0);
    } finally {
      mockServerEnv.RANKING_CITATION_COUNT_ENABLED = true;
    }
  });
});
