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
  it("returns the translated query and the hit count from OpenAlex when it answers", async () => {
    const estimateHitCountCrossref = vi.fn();
    const result = await estimateResearchability("Does creatine help muscle growth?", "en", {
      estimateHitCountOpenAlex: async (translatedQuery) => {
        expect(translatedQuery).toContain("creatine");
        return 42;
      },
      estimateHitCountCrossref,
    });

    expect(result.estimatedHitCount).toBe(42);
    expect(result.translatedQuery).toContain("creatine");
    expect(estimateHitCountCrossref).not.toHaveBeenCalled();
  });

  it("falls back to Crossref when OpenAlex can't answer (found 2026-12-18 to be the flakier of the two)", async () => {
    const result = await estimateResearchability("Does creatine help muscle growth?", "en", {
      estimateHitCountOpenAlex: async () => null,
      estimateHitCountCrossref: async (translatedQuery) => {
        expect(translatedQuery).toContain("creatine");
        return 17;
      },
    });

    expect(result.estimatedHitCount).toBe(17);
  });

  it("surfaces null (not zero) when neither provider answers, never misrepresenting a hiccup as no evidence", async () => {
    const result = await estimateResearchability("Does creatine help muscle growth?", "en", {
      estimateHitCountOpenAlex: async () => null,
      estimateHitCountCrossref: async () => null,
    });

    expect(result.estimatedHitCount).toBeNull();
  });

  it("skips the AI fallback even when the injected dep would otherwise translate something (fr is the only AI-learn locale)", async () => {
    let aiCalled = false;

    const result = await estimateResearchability(
      "Quel effet a la poudremagique sur la concentration ?",
      "fr",
      {
        estimateHitCountOpenAlex: async () => 5,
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

  it("surfaces untranslatedTerms for a German question with a dictionary gap", async () => {
    const result = await estimateResearchability("Wirkt Zauberpulver auf Konzentration?", "de", {
      estimateHitCountOpenAlex: async () => 5,
    });

    expect(result.untranslatedTerms).toEqual(["zauberpulver"]);
  });

  it("no longer flags 'erfolgreich' as untranslated (dictionary gap closed 2026-12-18)", async () => {
    const result = await estimateResearchability("Welche Lernmethode ist erfolgreich?", "de", {
      estimateHitCountOpenAlex: async () => 5,
    });

    expect(result.untranslatedTerms).toEqual([]);
  });

  it("returns an empty untranslatedTerms list for English questions (nothing to translate from/to the same language)", async () => {
    const result = await estimateResearchability("Does creatine help muscle growth?", "en", {
      estimateHitCountOpenAlex: async () => 5,
    });

    expect(result.untranslatedTerms).toEqual([]);
  });
});
