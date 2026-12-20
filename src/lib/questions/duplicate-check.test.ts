import { describe, expect, it } from "vitest";
import { DUPLICATE_SIMILARITY_THRESHOLD, findLikelyDuplicates, questionSimilarity } from "./duplicate-check";
import { InMemoryCanonicalQuestionRepository } from "./in-memory-canonical-question-repository";

describe("questionSimilarity", () => {
  it("returns 1 for two phrasings that reduce to the same content words", () => {
    const similarity = questionSimilarity(
      "Does creatine help with muscle building in healthy adults?",
      "Does creatine improve muscle building in healthy adults?",
    );
    expect(similarity).toBe(1);
  });

  it("returns a low score for the documented non-duplicate example (muscle building vs. kidney harm)", () => {
    const similarity = questionSimilarity(
      "Does creatine help with muscle building?",
      "Does creatine harm kidney function?",
    );
    expect(similarity).toBeLessThan(DUPLICATE_SIMILARITY_THRESHOLD);
  });

  it("returns 0 when one side has no content words at all", () => {
    expect(questionSimilarity("Does it help?", "Does creatine help with muscle building?")).toBe(0);
  });

  it("is symmetric", () => {
    const a = "Does creatine affect cognitive performance?";
    const b = "Does creatine affect physical performance?";
    expect(questionSimilarity(a, b)).toBe(questionSimilarity(b, a));
  });
});

describe("findLikelyDuplicates", () => {
  it("flags a near-duplicate above the threshold and never auto-merges (returns a candidate list, not a merged row)", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const existing = await repo.create({
      topicSlug: "ernaehrung-supplements",
      questionDe: "Hilft Kreatin beim Muskelaufbau bei gesunden Erwachsenen?",
      questionEn: "Does creatine help with muscle building in healthy adults?",
      questionFr: "La créatine aide-t-elle à développer la masse musculaire chez les adultes en bonne santé ?",
      questionType: "intervention",
    });

    const duplicates = findLikelyDuplicates(
      "Does creatine improve muscle building in healthy adults?",
      [existing],
    );

    expect(duplicates).toHaveLength(1);
    expect(duplicates[0]?.question.id).toBe(existing.id);
    expect(duplicates[0]?.similarity).toBeGreaterThanOrEqual(DUPLICATE_SIMILARITY_THRESHOLD);
  });

  it("does not flag the documented non-duplicate example", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const existing = await repo.create({
      topicSlug: "ernaehrung-supplements",
      questionDe: "Hilft Kreatin beim Muskelaufbau?",
      questionEn: "Does creatine help with muscle building?",
      questionFr: "La créatine aide-t-elle à développer la masse musculaire ?",
      questionType: "intervention",
    });

    const duplicates = findLikelyDuplicates("Does creatine harm kidney function?", [existing]);
    expect(duplicates).toHaveLength(0);
  });

  it("sorts multiple matches most-similar first", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const weaker = await repo.create({
      topicSlug: "ernaehrung-supplements",
      questionDe: "Hilft Kreatin beim Muskelaufbau bei älteren Erwachsenen?",
      questionEn: "Does creatine help with muscle building in older adults?",
      questionFr: "x",
      questionType: "intervention",
    });
    const stronger = await repo.create({
      topicSlug: "ernaehrung-supplements",
      questionDe: "Hilft Kreatin beim Muskelaufbau bei gesunden Erwachsenen?",
      questionEn: "Does creatine help with muscle building in healthy adults?",
      questionFr: "x",
      questionType: "intervention",
    });

    const duplicates = findLikelyDuplicates(
      "Does creatine improve muscle building in healthy adults?",
      [weaker, stronger],
    );

    expect(duplicates[0]?.question.id).toBe(stronger.id);
  });
});
