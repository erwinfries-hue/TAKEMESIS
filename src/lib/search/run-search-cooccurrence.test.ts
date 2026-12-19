import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env/server", () => ({
  serverEnv: { RELEVANCE_COOCCURRENCE_ENABLED: true },
}));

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

describe("runSearchWithAdapters with RELEVANCE_COOCCURRENCE_ENABLED=true (#3, research-quality analysis, 2026-12-19)", () => {
  it("excludes a record whose two concepts only match far apart in the text, which would pass with the flag off", async () => {
    const record = makeRecord({
      title: "Filler Study",
      abstract: `alpha ${Array(20).fill("filler").join(" ")} beta`,
    });

    const result = await runSearchWithAdapters("alpha beta", "lernen-bildung", [fakeAdapter([record])], "en");

    expect(result.includedCount).toBe(0);
    expect(result.excludedByReason.not_relevant).toBe(1);
  });

  it("still includes a record whose two concepts genuinely appear close together", async () => {
    const record = makeRecord({
      title: "Alpha and Beta Together",
      abstract: "This study examines alpha and beta directly.",
    });

    const result = await runSearchWithAdapters("alpha beta", "lernen-bildung", [fakeAdapter([record])], "en");

    expect(result.includedCount).toBe(1);
  });
});
