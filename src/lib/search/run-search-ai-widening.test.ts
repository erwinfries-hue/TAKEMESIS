import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env/server", () => ({
  serverEnv: {
    QUESTION_TRANSLATION_AI_ENABLED: true,
    AI_EXTRACTION_ENABLED: true,
    ANTHROPIC_API_KEY: "test-key",
    AI_MODEL: "claude-haiku-4-5-20251001",
  },
}));

vi.mock("./question-translation-ai", () => ({
  // Deliberately reproduces docs/OPEN_RISKS.md #29's real incident: a
  // translation that correctly includes the generic, over-matching word
  // "stable" (the actual bare-word AI output that flooded a sold report
  // with unrelated hits: horse stables, water-stable soil, stable
  // isotopes...). This test proves the safety design this tier is built
  // around: even this exact risky word, once it reaches the search query,
  // can only widen *recall* — it must never let an off-topic record clear
  // *screening*, since screening still runs on the untouched, mechanical
  // ("stabiler", not "stable") concepts.
  translateQuestionWithAi: vi.fn().mockResolvedValue("What methods help build stable habits?"),
}));

import type { SourceAdapter } from "@/lib/source-adapters/types";
import { runSearchWithAdapters } from "./run-search";
import { makeRecord } from "./test-fixtures";

function fakeAdapterCapturingQuery(records: ReturnType<typeof makeRecord>[]) {
  const search = vi.fn().mockResolvedValue(records);
  const adapter: SourceAdapter = {
    capabilities: { id: "openalex", name: "openalex", domainCoverage: "broad_discovery", requiresApiKey: false },
    search,
    async checkStatus() {
      return { source: "openalex", ok: true, checkedAt: new Date().toISOString() };
    },
  };
  return { adapter, search };
}

describe("runSearchWithAdapters with QUESTION_TRANSLATION_AI_ENABLED=true", () => {
  it("widens the fetch query with the AI translation but still excludes an off-topic record via the unaffected, mechanical screening concepts (docs/OPEN_RISKS.md #29's real incident, reproduced safely)", async () => {
    const offTopicRecord = makeRecord({
      title: "Water-Stable Soil Aggregates Under Variable Moisture",
      abstract:
        "We measured the stability of water-stable soil aggregates across several agricultural plots.",
    });
    const { adapter, search } = fakeAdapterCapturingQuery([offTopicRecord]);

    const result = await runSearchWithAdapters(
      "Welche Methoden helfen beim Aufbau stabiler Gewohnheiten?",
      "psychologie-wohlbefinden",
      [adapter],
      "de",
    );

    // Recall side: the adapter actually received the widened query — the
    // feature did something, this isn't a silent no-op.
    const sentQuery = search.mock.calls[0][0].query as string;
    expect(sentQuery).toContain("stable");

    // Safety side: the off-topic "stable soil" record is still correctly
    // excluded, because screening never sees "stable" — only the original,
    // mechanical "stabiler" (which this record's English text never
    // contains) is used for the relevance gate.
    expect(result.includedCount).toBe(0);
    expect(result.excludedByReason.not_relevant).toBe(1);
  });

  it("includes a genuinely relevant record whose text actually matches the mechanical (German-derived) concepts", async () => {
    const relevantRecord = makeRecord({
      title: "Building Lasting Habits: A Review",
      abstract: "This review examines methods for building habits that are maintained over the long term.",
    });
    const { adapter } = fakeAdapterCapturingQuery([relevantRecord]);

    const result = await runSearchWithAdapters(
      "Welche Methoden helfen beim Aufbau stabiler Gewohnheiten?",
      "psychologie-wohlbefinden",
      [adapter],
      "de",
    );

    expect(result.includedCount).toBe(1);
  });
});
