import { describe, expect, it } from "vitest";
import { InMemoryCanonicalQuestionRepository } from "./in-memory-canonical-question-repository";
import type { CreateCanonicalQuestionInput } from "./types";

const CREATINE_QUESTION: CreateCanonicalQuestionInput = {
  topicSlug: "ernaehrung-supplements",
  questionDe: "Hilft Kreatin beim Muskelaufbau?",
  questionEn: "Does creatine help with muscle building?",
  questionFr: "La créatine aide-t-elle à développer la masse musculaire ?",
  questionType: "intervention",
  signalSource: "manual",
};

describe("InMemoryCanonicalQuestionRepository", () => {
  it("creates a candidate with status CANDIDATE and a seeded status history entry", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const question = await repo.create(CREATINE_QUESTION);

    expect(question.status).toBe("CANDIDATE");
    expect(question.scientificApproved).toBe(false);
    expect(question.marketingApproved).toBe(false);
    expect(question.statusHistory).toHaveLength(1);
    expect(question.statusHistory[0]?.status).toBe("CANDIDATE");
  });

  it("returns null for findById on an unknown id", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    expect(await repo.findById("nonexistent")).toBeNull();
  });

  it("finds an existing question by its dedup key, case-insensitively", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    await repo.create(CREATINE_QUESTION);

    const found = await repo.findByDedupKey(
      "ernaehrung-supplements",
      "intervention",
      "DOES CREATINE HELP WITH MUSCLE BUILDING?",
    );
    expect(found).not.toBeNull();
    expect(found?.questionDe).toBe(CREATINE_QUESTION.questionDe);
  });

  it("does not match across different topics or question types", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    await repo.create(CREATINE_QUESTION);

    expect(await repo.findByDedupKey("fitness-leistungsfaehigkeit", "intervention", CREATINE_QUESTION.questionEn)).toBeNull();
    expect(await repo.findByDedupKey("ernaehrung-supplements", "association", CREATINE_QUESTION.questionEn)).toBeNull();
  });

  it("appends a status-history entry and updates status on transitionStatus", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const question = await repo.create(CREATINE_QUESTION);

    const updated = await repo.transitionStatus(question.id, "QUESTION_STRUCTURED", "question-engineering completed");

    expect(updated.status).toBe("QUESTION_STRUCTURED");
    expect(updated.statusHistory).toHaveLength(2);
    expect(updated.statusHistory[1]).toMatchObject({
      status: "QUESTION_STRUCTURED",
      reason: "question-engineering completed",
    });
  });

  it("update() merges a patch without touching unrelated fields", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const question = await repo.create(CREATINE_QUESTION);

    const updated = await repo.update(question.id, { population: "Healthy adults", outcome: "Lean body mass" });

    expect(updated.population).toBe("Healthy adults");
    expect(updated.outcome).toBe("Lean body mass");
    expect(updated.questionEn).toBe(CREATINE_QUESTION.questionEn);
  });

  it("update() throws for an unknown id rather than silently creating a row", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    await expect(repo.update("nonexistent", { population: "x" })).rejects.toThrow();
  });

  it("listByStatus filters correctly and respects the optional limit", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const a = await repo.create(CREATINE_QUESTION);
    const b = await repo.create({ ...CREATINE_QUESTION, questionEn: "Does creatine affect cognition?" });
    await repo.transitionStatus(a.id, "QUESTION_STRUCTURED", "x");

    const candidates = await repo.listByStatus("CANDIDATE");
    expect(candidates.map((q) => q.id)).toEqual([b.id]);

    const structured = await repo.listByStatus("QUESTION_STRUCTURED", 1);
    expect(structured).toHaveLength(1);
  });

  it("listApprovedByTopic only returns scientifically approved questions for that topic", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const approved = await repo.create(CREATINE_QUESTION);
    await repo.create({ ...CREATINE_QUESTION, questionEn: "Does creatine affect cognition?" });
    await repo.update(approved.id, { scientificApproved: true });

    const result = await repo.listApprovedByTopic("ernaehrung-supplements");
    expect(result.map((q) => q.id)).toEqual([approved.id]);
  });

  it("listByTopic returns every question in a topic regardless of status or approval", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const candidate = await repo.create(CREATINE_QUESTION);
    const structured = await repo.create({ ...CREATINE_QUESTION, questionEn: "Does creatine affect cognition?" });
    await repo.transitionStatus(structured.id, "QUESTION_STRUCTURED", "x");
    await repo.create({ ...CREATINE_QUESTION, topicSlug: "fitness-leistungsfaehigkeit" });

    const result = await repo.listByTopic("ernaehrung-supplements");
    expect(result.map((q) => q.id).sort()).toEqual([candidate.id, structured.id].sort());
  });
});
