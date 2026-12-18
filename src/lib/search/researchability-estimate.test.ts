import { describe, expect, it, vi } from "vitest";

// AI enabled so the "skips the AI fallback" test below is a real test of
// the skip flag, not a false pass from AI already being off by default.
vi.mock("@/lib/env/server", () => ({
  serverEnv: {
    ANTHROPIC_API_KEY: "test-key",
    AI_EXTRACTION_ENABLED: true,
    AI_MODEL: "test-model",
    AI_MAX_INPUT_CHARS: 24000,
  },
}));

import { estimateResearchability } from "./researchability-estimate";

describe("estimateResearchability", () => {
  it("returns the translated query and the hit count from the injected OpenAlex check", async () => {
    const result = await estimateResearchability("Does creatine help muscle growth?", "en", {
      estimateHitCount: async (translatedQuery) => {
        expect(translatedQuery).toContain("creatine");
        return 42;
      },
    });

    expect(result.estimatedHitCount).toBe(42);
    expect(result.translatedQuery).toContain("creatine");
  });

  it("surfaces null (not zero) when the hit-count check fails, never misrepresenting a hiccup as no evidence", async () => {
    const result = await estimateResearchability("Does creatine help muscle growth?", "en", {
      estimateHitCount: async () => null,
    });

    expect(result.estimatedHitCount).toBeNull();
  });

  it("skips the AI fallback even when the injected dep would otherwise translate something (fr is the only AI-learn locale)", async () => {
    let aiCalled = false;

    const result = await estimateResearchability(
      "Quel effet a la poudremagique sur la concentration ?",
      "fr",
      {
        estimateHitCount: async () => 5,
        buildSearchQueryDeps: {
          translateTermsWithAi: async () => {
            aiCalled = true;
            return new Map([["poudremagique", "magic powder"]]);
          },
        },
      },
    );

    expect(aiCalled).toBe(false);
    // Untranslated (dictionary/AI both skipped for this unknown term) rather than thrown or blocked.
    expect(result.translatedQuery.toLowerCase()).toContain("poudremagique");
  });
});
