import { describe, expect, it } from "vitest";
import type { SourceAdapter } from "@/lib/source-adapters/types";
import { makeRecord } from "@/lib/search/test-fixtures";
import {
  evidenceReadinessFromEligibility,
  preflightCandidate,
  runDeepQualification,
  runResearchabilityPreflight,
} from "./preflight";
import { InMemoryCanonicalQuestionRepository } from "./in-memory-canonical-question-repository";
import type { DeepQualificationResult } from "./preflight";
import type { ResearchabilityResult } from "@/lib/classification/researchability";

function fakeAdapter(id: SourceAdapter["capabilities"]["id"], records: ReturnType<typeof makeRecord>[]): SourceAdapter {
  return {
    capabilities: { id, name: id, domainCoverage: "broad_discovery", requiresApiKey: false },
    async search() {
      return records;
    },
    async checkStatus() {
      return { source: id, ok: true, checkedAt: new Date().toISOString() };
    },
  };
}

describe("runResearchabilityPreflight", () => {
  it("takes the fast path for a question containing a recognized relationship signal term, with no AI call needed", async () => {
    const result = await runResearchabilityPreflight("Does creatine help with muscle building?", "en");
    expect(result).toEqual({ researchable: true, source: "fast_path" });
  });
});

describe("evidenceReadinessFromEligibility", () => {
  it("maps eligible -> evidence_ready / EVIDENCE_READY", () => {
    expect(evidenceReadinessFromEligibility("eligible")).toEqual({
      evidenceReadinessStatus: "evidence_ready",
      status: "EVIDENCE_READY",
    });
  });

  it("maps eligible_with_limitations -> preflighted / PREFLIGHTED", () => {
    expect(evidenceReadinessFromEligibility("eligible_with_limitations")).toEqual({
      evidenceReadinessStatus: "preflighted",
      status: "PREFLIGHTED",
    });
  });

  it("maps not_eligible -> insufficient / SUSPENDED", () => {
    expect(evidenceReadinessFromEligibility("not_eligible")).toEqual({
      evidenceReadinessStatus: "insufficient",
      status: "SUSPENDED",
    });
  });
});

describe("runDeepQualification", () => {
  it("returns eligible for enough relevant, result-bearing hits", async () => {
    const records = Array.from({ length: 6 }, (_, i) =>
      makeRecord({
        title: `Creatine supplementation and muscle mass in healthy adults, study ${i}`,
        dataCompleteness: "full_text",
        publicationType: "rct",
      }),
    );
    const adapters = [fakeAdapter("openalex", records)];
    const result = await runDeepQualification(
      "Does creatine supplementation increase muscle mass in healthy adults?",
      "ernaehrung-supplements",
      "en",
      adapters,
    );
    expect(result.eligibility).toBe("eligible");
    expect(result.notEligibleReason).toBeNull();
    expect(result.searchStrategyVersion).toBe("preflight-v1");
  });

  it("returns not_eligible with a reason for a question with almost no hits", async () => {
    const adapters = [fakeAdapter("openalex", [])];
    const result = await runDeepQualification("Totally obscure unanswerable question", "ernaehrung-supplements", "en", adapters);
    expect(result.eligibility).toBe("not_eligible");
    expect(result.notEligibleReason).toBe("too_few_hits");
  });
});

describe("preflightCandidate", () => {
  it("persists SUSPENDED and never calls stage 2 when stage 1 says not researchable", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const question = await repo.create({
      topicSlug: "ernaehrung-supplements",
      questionDe: "x",
      questionEn: "x",
      questionFr: "x",
      questionType: "other",
    });

    const stage1Result: ResearchabilityResult = { researchable: false, source: "ai" };
    let stage2Called = false;
    const updated = await preflightCandidate(repo, question.id, "en", {
      runResearchabilityPreflight: async () => stage1Result,
      runDeepQualification: async (): Promise<DeepQualificationResult> => {
        stage2Called = true;
        throw new Error("should not be called");
      },
    });

    expect(stage2Called).toBe(false);
    expect(updated.status).toBe("SUSPENDED");
    expect(updated.evidenceReadinessStatus).toBe("insufficient");
    expect(updated.statusHistory.at(-1)?.status).toBe("SUSPENDED");
  });

  it("persists EVIDENCE_READY and the search strategy metadata when both stages pass", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const question = await repo.create({
      topicSlug: "ernaehrung-supplements",
      questionDe: "Hilft Kreatin beim Muskelaufbau?",
      questionEn: "Does creatine help with muscle building?",
      questionFr: "x",
      questionType: "intervention",
    });
    // Preflight runs after question-engineering in the real pipeline
    // (docs/EVIDENCE_QUESTION_ENGINE_ARCHITECTURE.md §4) — QUESTION_STRUCTURED
    // -> EVIDENCE_READY is cron-safe, CANDIDATE -> EVIDENCE_READY is not.
    await repo.transitionStatus(question.id, "QUESTION_STRUCTURED", "test setup");

    const stage2Result: DeepQualificationResult = {
      eligibility: "eligible",
      includedCount: 8,
      resultBearingCount: 6,
      notEligibleReason: null,
      searchStrategyVersion: "preflight-v1",
      searchDatabases: ["openalex", "crossref"],
    };
    const updated = await preflightCandidate(repo, question.id, "en", {
      runResearchabilityPreflight: async () => ({ researchable: true, source: "fast_path" }),
      runDeepQualification: async () => stage2Result,
    });

    expect(updated.status).toBe("EVIDENCE_READY");
    expect(updated.evidenceReadinessStatus).toBe("evidence_ready");
    expect(updated.searchDatabases).toEqual(["openalex", "crossref"]);
    expect(updated.lastEvidenceCheckAt).not.toBeNull();
  });

  it("throws for an unknown candidate id", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    await expect(preflightCandidate(repo, "nonexistent", "en")).rejects.toThrow();
  });
});
