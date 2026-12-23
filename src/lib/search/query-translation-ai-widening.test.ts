import { describe, expect, it, vi } from "vitest";

const mockServerEnv = vi.hoisted(() => ({
  QUESTION_TRANSLATION_AI_ENABLED: true,
  AI_EXTRACTION_ENABLED: true,
  ANTHROPIC_API_KEY: "test-key",
  AI_MODEL: "claude-haiku-4-5-20251001",
}));

vi.mock("@/lib/env/server", () => ({ serverEnv: mockServerEnv }));

import { buildAiWidenedSearchQuery } from "./query-translation";

describe("buildAiWidenedSearchQuery", () => {
  it("widens the mechanical query with new content words from the AI translation", async () => {
    const translateQuestionWithAi = vi
      .fn()
      .mockResolvedValue("Does chronic pain respond to acupuncture?");
    const result = await buildAiWidenedSearchQuery(
      // "Migräne" ("migraine") stands in for a genuinely still-untranslated
      // word — "Akupunktur"/"chronische"/"Schmerzen" all got real dictionary
      // entries 2026-12-23 (taxonomy-untranslated-terms-sweep.test.ts), so
      // this question alone would otherwise hit the cost-optimization skip
      // path (next test below) instead of exercising the widening logic.
      "Wirkt Akupunktur gegen chronische Migräne?",
      "de",
      "akupunktur chronic pain",
      { translateQuestionWithAi },
    );
    // "chronic"/"pain" are already in the mechanical query — only genuinely
    // new terms get appended, never duplicated.
    expect(result).toBe("akupunktur chronic pain respond acupuncture");
  });

  it("skips the AI call entirely when the mechanical pass already translated everything (cost optimization)", async () => {
    const translateQuestionWithAi = vi.fn().mockResolvedValue("should never be used");
    const result = await buildAiWidenedSearchQuery(
      "Hilft Kreatin beim Muskelaufbau?",
      "de",
      "creatine muscle growth",
      { translateQuestionWithAi },
    );
    expect(result).toBe("creatine muscle growth");
    expect(translateQuestionWithAi).not.toHaveBeenCalled();
  });

  it("returns the mechanical query unchanged when the AI translation is null", async () => {
    const translateQuestionWithAi = vi.fn().mockResolvedValue(null);
    const result = await buildAiWidenedSearchQuery(
      "Wirkt sich Grünfläche auf die psychische Gesundheit aus?",
      "de",
      "grünfläche mental health",
      { translateQuestionWithAi },
    );
    expect(result).toBe("grünfläche mental health");
  });

  it("returns the mechanical query unchanged, never throwing, when the AI call fails", async () => {
    const translateQuestionWithAi = vi.fn().mockRejectedValue(new Error("network error"));
    const result = await buildAiWidenedSearchQuery(
      "Wirkt sich Grünfläche auf die psychische Gesundheit aus?",
      "de",
      "grünfläche mental health",
      { translateQuestionWithAi },
    );
    expect(result).toBe("grünfläche mental health");
  });

  it("never calls the AI for French — French already has its own per-term fallback tier", async () => {
    const translateQuestionWithAi = vi.fn().mockResolvedValue("should never be used");
    const result = await buildAiWidenedSearchQuery(
      "Le café améliore-t-il l'espérance de vie ?",
      "fr",
      "coffee espérance vie",
      { translateQuestionWithAi },
    );
    expect(result).toBe("coffee espérance vie");
    expect(translateQuestionWithAi).not.toHaveBeenCalled();
  });
});

describe("buildAiWidenedSearchQuery with the feature flag off", () => {
  it("never calls the AI when QUESTION_TRANSLATION_AI_ENABLED is false", async () => {
    mockServerEnv.QUESTION_TRANSLATION_AI_ENABLED = false;
    try {
      const translateQuestionWithAi = vi.fn().mockResolvedValue("should never be used");
      const result = await buildAiWidenedSearchQuery(
        "Wirkt Akupunktur gegen chronische Schmerzen?",
        "de",
        "akupunktur chronic pain",
        { translateQuestionWithAi },
      );
      expect(result).toBe("akupunktur chronic pain");
      expect(translateQuestionWithAi).not.toHaveBeenCalled();
    } finally {
      mockServerEnv.QUESTION_TRANSLATION_AI_ENABLED = true;
    }
  });
});
