import { describe, expect, it } from "vitest";
import {
  approveQuestionForMarketing,
  approveQuestionScientifically,
  createCandidateManually,
  runPreflightForCandidate,
  transitionCandidateManually,
  type CandidateActionDeps,
} from "./candidate-actions";
import { InMemoryCanonicalQuestionRepository } from "./in-memory-canonical-question-repository";
import { InMemoryAuditLogRepository } from "@/lib/admin/in-memory-audit-log-repository";
import type { CreateCanonicalQuestionInput } from "./types";

const CREATINE_QUESTION: CreateCanonicalQuestionInput = {
  topicSlug: "ernaehrung-supplements",
  questionDe: "Hilft Kreatin beim Muskelaufbau?",
  questionEn: "Does creatine help with muscle building?",
  questionFr: "La créatine aide-t-elle à développer la masse musculaire ?",
  questionType: "intervention",
  signalSource: "manual",
};

function makeDeps(): CandidateActionDeps {
  return {
    repository: new InMemoryCanonicalQuestionRepository(),
    auditLogRepository: new InMemoryAuditLogRepository(),
    adminEmail: "erwin@tekmesis.com",
  };
}

describe("createCandidateManually", () => {
  it("creates a question directly at QUESTION_STRUCTURED and logs the action", async () => {
    const deps = makeDeps();
    const { question } = await createCandidateManually(deps, CREATINE_QUESTION);

    expect(question.status).toBe("QUESTION_STRUCTURED");
    const log = await deps.auditLogRepository.listRecent();
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({
      adminEmail: "erwin@tekmesis.com",
      action: "create_candidate_question",
      targetId: question.id,
    });
  });
});

describe("runPreflightForCandidate", () => {
  // Found 2026-12-23 (Final-Launch-Audit Testblock 1): this hits the real
  // source APIs (no fake adapters here, unlike preflight-benchmark-parity.
  // test.ts), and vitest's 5000ms default timeout is too tight for 4 live
  // network round-trips under real-world latency/rate-limiting — observed
  // failing in this exact session's own live retrieval sweep. Not a defect
  // in the preflight pipeline itself, just this test's patience.
  it("runs the real preflight pipeline and logs the resulting status", async () => {
    const deps = makeDeps();
    const { question } = await createCandidateManually(deps, CREATINE_QUESTION);

    const updated = await runPreflightForCandidate(deps, question.id, "en");

    expect(["PREFLIGHTED", "EVIDENCE_READY", "SUSPENDED"]).toContain(updated.status);
    const log = await deps.auditLogRepository.listRecent();
    expect(log[0]).toMatchObject({ action: "run_preflight", targetId: question.id });
  }, 30000);
});

describe("createCandidateManually — duplicate flagging (P0.3 wiring)", () => {
  it("returns no likely duplicates when the topic has no existing questions", async () => {
    const deps = makeDeps();
    const { likelyDuplicates } = await createCandidateManually(deps, CREATINE_QUESTION);
    expect(likelyDuplicates).toEqual([]);
  });

  it("flags a near-duplicate within the same topic and logs it, without blocking creation", async () => {
    const deps = makeDeps();
    await createCandidateManually(deps, CREATINE_QUESTION);

    const { question: second, likelyDuplicates } = await createCandidateManually(deps, {
      ...CREATINE_QUESTION,
      questionEn: "Does creatine support muscle building?",
    });

    // Never blocks or rejects creation (Auftrag B5) — the candidate exists regardless.
    expect(second.status).toBe("QUESTION_STRUCTURED");
    expect(likelyDuplicates).toHaveLength(1);
    expect(likelyDuplicates[0].question.questionEn).toBe(CREATINE_QUESTION.questionEn);
    expect(likelyDuplicates[0].similarity).toBeGreaterThanOrEqual(0.6);

    const log = await deps.auditLogRepository.listRecent();
    expect(log[0]).toMatchObject({ action: "flag_likely_duplicates", targetId: second.id });
  });

  it("does not flag an unrelated question in a different topic", async () => {
    const deps = makeDeps();
    await createCandidateManually(deps, CREATINE_QUESTION);

    const { likelyDuplicates } = await createCandidateManually(deps, {
      ...CREATINE_QUESTION,
      topicSlug: "gesundheit-praevention",
      questionEn: "Does acupuncture help with chronic pain?",
    });

    expect(likelyDuplicates).toEqual([]);
  });
});

describe("transitionCandidateManually", () => {
  it("reactivates a SUSPENDED candidate back to CANDIDATE and logs the action", async () => {
    const deps = makeDeps();
    const { question } = await createCandidateManually(deps, CREATINE_QUESTION);
    await deps.repository.transitionStatus(question.id, "SUSPENDED", "preflight failed");

    const updated = await transitionCandidateManually(deps, question.id, "CANDIDATE");

    expect(updated.status).toBe("CANDIDATE");
    const log = await deps.auditLogRepository.listRecent();
    expect(log[0]).toMatchObject({ action: "transition_candidate", targetId: question.id, metadata: { to: "CANDIDATE" } });
  });

  it("resolves a REVIEW_REQUIRED row to any of its admin-only targets", async () => {
    const deps = makeDeps();
    const { question } = await createCandidateManually(deps, CREATINE_QUESTION);
    await deps.repository.transitionStatus(question.id, "EVIDENCE_READY", "x");
    await deps.repository.transitionStatus(question.id, "REVIEW_REQUIRED", "new study found");

    const updated = await transitionCandidateManually(deps, question.id, "SUSPENDED");
    expect(updated.status).toBe("SUSPENDED");
  });

  it("rejects a transition the state machine doesn't allow (never a silent no-op)", async () => {
    const deps = makeDeps();
    const { question } = await createCandidateManually(deps, CREATINE_QUESTION);
    await expect(transitionCandidateManually(deps, question.id, "REPORT_VERIFIED")).rejects.toThrow(
      /not an allowed transition/,
    );
  });
});

describe("approveQuestionScientifically / approveQuestionForMarketing", () => {
  it("sets scientificApproved and logs the admin action", async () => {
    const deps = makeDeps();
    const { question } = await createCandidateManually(deps, CREATINE_QUESTION);

    const updated = await approveQuestionScientifically(deps, question.id);

    expect(updated.scientificApproved).toBe(true);
    expect(updated.scientificApprovedBy).toBe("erwin@tekmesis.com");
    const log = await deps.auditLogRepository.listRecent();
    expect(log[0]).toMatchObject({ action: "approve_scientific", targetId: question.id });
  });

  it("sets marketingApproved independently and logs the admin action", async () => {
    const deps = makeDeps();
    const { question } = await createCandidateManually(deps, CREATINE_QUESTION);

    const updated = await approveQuestionForMarketing(deps, question.id);

    expect(updated.marketingApproved).toBe(true);
    expect(updated.scientificApproved).toBe(false);
    const log = await deps.auditLogRepository.listRecent();
    expect(log[0]).toMatchObject({ action: "approve_marketing", targetId: question.id });
  });
});
