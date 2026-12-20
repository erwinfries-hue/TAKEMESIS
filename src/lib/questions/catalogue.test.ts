import { describe, expect, it } from "vitest";
import { getApprovedQuestionsByTopic } from "./catalogue";
import { InMemoryCanonicalQuestionRepository } from "./in-memory-canonical-question-repository";
import type { CanonicalQuestionRepository } from "./canonical-question-repository";
import { approveScientifically } from "./status-transitions";

describe("getApprovedQuestionsByTopic", () => {
  it("returns only scientifically approved questions for the given topic, as a public-safe view", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const approved = await repo.create({
      topicSlug: "ernaehrung-supplements",
      questionDe: "Hilft Kreatin beim Muskelaufbau?",
      questionEn: "Does creatine help with muscle building?",
      questionFr: "La créatine aide-t-elle à développer la masse musculaire ?",
      questionType: "intervention",
    });
    await repo.update(approved.id, { questionQualityNotes: "internal note — must never leak" });
    await approveScientifically(repo, approved.id, { actor: "erwin" });
    await repo.create({
      topicSlug: "ernaehrung-supplements",
      questionDe: "Nicht freigegeben?",
      questionEn: "Not approved?",
      questionFr: "x",
      questionType: "intervention",
    });

    const result = await getApprovedQuestionsByTopic("ernaehrung-supplements", repo);

    expect(result).toHaveLength(1);
    expect(result[0]?.questionEn).toBe("Does creatine help with muscle building?");
    expect(result[0]).not.toHaveProperty("questionQualityNotes");
    expect(result[0]).not.toHaveProperty("purchaseCount");
  });

  it("returns an empty list for a topic with no approved questions, rather than throwing", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const result = await getApprovedQuestionsByTopic("ernaehrung-supplements", repo);
    expect(result).toEqual([]);
  });

  it("degrades to an empty list rather than ever failing the public page, if the repository throws", async () => {
    const throwingRepo: CanonicalQuestionRepository = {
      findById: async () => {
        throw new Error("db down");
      },
      findByDedupKey: async () => {
        throw new Error("db down");
      },
      create: async () => {
        throw new Error("db down");
      },
      update: async () => {
        throw new Error("db down");
      },
      transitionStatus: async () => {
        throw new Error("db down");
      },
      listByStatus: async () => {
        throw new Error("db down");
      },
      listApprovedByTopic: async () => {
        throw new Error("db down");
      },
      listByTopic: async () => {
        throw new Error("db down");
      },
    };
    const result = await getApprovedQuestionsByTopic("ernaehrung-supplements", throwingRepo);
    expect(result).toEqual([]);
  });
});
