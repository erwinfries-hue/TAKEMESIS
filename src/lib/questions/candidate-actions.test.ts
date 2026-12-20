import { describe, expect, it } from "vitest";
import {
  approveQuestionForMarketing,
  approveQuestionScientifically,
  createCandidateManually,
  runPreflightForCandidate,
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
    const question = await createCandidateManually(deps, CREATINE_QUESTION);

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
  it("runs the real preflight pipeline and logs the resulting status", async () => {
    const deps = makeDeps();
    const question = await createCandidateManually(deps, CREATINE_QUESTION);

    const updated = await runPreflightForCandidate(deps, question.id, "en");

    expect(["PREFLIGHTED", "EVIDENCE_READY", "SUSPENDED"]).toContain(updated.status);
    const log = await deps.auditLogRepository.listRecent();
    expect(log[0]).toMatchObject({ action: "run_preflight", targetId: question.id });
  });
});

describe("approveQuestionScientifically / approveQuestionForMarketing", () => {
  it("sets scientificApproved and logs the admin action", async () => {
    const deps = makeDeps();
    const question = await createCandidateManually(deps, CREATINE_QUESTION);

    const updated = await approveQuestionScientifically(deps, question.id);

    expect(updated.scientificApproved).toBe(true);
    expect(updated.scientificApprovedBy).toBe("erwin@tekmesis.com");
    const log = await deps.auditLogRepository.listRecent();
    expect(log[0]).toMatchObject({ action: "approve_scientific", targetId: question.id });
  });

  it("sets marketingApproved independently and logs the admin action", async () => {
    const deps = makeDeps();
    const question = await createCandidateManually(deps, CREATINE_QUESTION);

    const updated = await approveQuestionForMarketing(deps, question.id);

    expect(updated.marketingApproved).toBe(true);
    expect(updated.scientificApproved).toBe(false);
    const log = await deps.auditLogRepository.listRecent();
    expect(log[0]).toMatchObject({ action: "approve_marketing", targetId: question.id });
  });
});
