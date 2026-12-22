import "server-only";
import type { CanonicalQuestionRepository } from "./canonical-question-repository";
import type { AuditLogRepository } from "@/lib/admin/audit-log-repository";
import { applyAdminTransition, approveForMarketing, approveScientifically } from "./status-transitions";
import { preflightCandidate } from "./preflight";
import { findLikelyDuplicates, type LikelyDuplicate } from "./duplicate-check";
import type { CanonicalQuestion, CanonicalQuestionStatus, CreateCanonicalQuestionInput } from "./types";
import type { Locale } from "@/lib/i18n/config";

/**
 * docs/EVIDENCE_QUESTION_ENGINE_PLAN.md P0.8 — the admin-cockpit business
 * logic, mirroring src/lib/admin/issue-actions.ts's pattern exactly: every
 * mutating action takes explicit deps (never a module-level singleton, so
 * it's unit-testable without a database) and records an audit-log entry,
 * the same accountability trail as every other admin action in this app.
 */
export interface CandidateActionDeps {
  repository: CanonicalQuestionRepository;
  auditLogRepository: AuditLogRepository;
  adminEmail: string;
}

/**
 * Manual candidate creation — the stand-in for Komponente B's AI-automated
 * question engineering (question-engineering.ts) while no Anthropic key is
 * provisioned (see docs/EVIDENCE_QUESTION_ENGINE_BENCHMARK.md §8). An admin
 * typing the structured scientific fields by hand is not AI-fabricated
 * content; it is simply Erwin (or a delegate) doing Komponente B manually,
 * exactly as docs/EVIDENCE_QUESTION_ENGINE_CONCEPT.md's Modell-A pilot
 * assumes for P0. Created directly at status QUESTION_STRUCTURED (skips
 * CANDIDATE, since the scientific structuring step is already done by the
 * human filling in the form) via a dedicated repository update — the one
 * legitimate exception to "every status change goes through
 * applyCronTransition/applyAdminTransition", since this is the row's very
 * first status and never a transition away from CANDIDATE.
 */
export interface CreateCandidateResult {
  question: CanonicalQuestion;
  /**
   * P0.3's duplicate-check module, finally wired in (previously built but
   * never called from anywhere — docs/EVIDENCE_QUESTION_ENGINE_PLAN.md
   * P0.3's own doc comment already names this exact call site). Never
   * blocks or merges anything (Auftrag B5) — the candidate is always
   * created; this is purely a flag for the admin to review.
   */
  likelyDuplicates: LikelyDuplicate[];
}

export async function createCandidateManually(
  deps: CandidateActionDeps,
  input: CreateCanonicalQuestionInput,
): Promise<CreateCandidateResult> {
  const created = await deps.repository.create(input);
  const structured = await deps.repository.update(created.id, { status: "QUESTION_STRUCTURED" });
  await deps.auditLogRepository.record({
    adminEmail: deps.adminEmail,
    action: "create_candidate_question",
    targetType: "canonical_question",
    targetId: created.id,
    metadata: { topicSlug: input.topicSlug, questionType: input.questionType },
  });

  const existingInTopic = await deps.repository.listByTopic(input.topicSlug);
  const likelyDuplicates = findLikelyDuplicates(
    input.questionEn,
    existingInTopic.filter((question) => question.id !== structured.id),
  );
  if (likelyDuplicates.length > 0) {
    await deps.auditLogRepository.record({
      adminEmail: deps.adminEmail,
      action: "flag_likely_duplicates",
      targetType: "canonical_question",
      targetId: structured.id,
      metadata: {
        duplicateIds: likelyDuplicates.map((entry) => entry.question.id),
        similarities: likelyDuplicates.map((entry) => entry.similarity),
      },
    });
  }

  return { question: structured, likelyDuplicates };
}

export async function runPreflightForCandidate(
  deps: CandidateActionDeps,
  id: string,
  locale: Locale,
): Promise<CanonicalQuestion> {
  const result = await preflightCandidate(deps.repository, id, locale);
  await deps.auditLogRepository.record({
    adminEmail: deps.adminEmail,
    action: "run_preflight",
    targetType: "canonical_question",
    targetId: id,
    metadata: { resultingStatus: result.status },
  });
  return result;
}

export async function approveQuestionScientifically(
  deps: CandidateActionDeps,
  id: string,
): Promise<CanonicalQuestion> {
  const result = await approveScientifically(deps.repository, id, { actor: deps.adminEmail });
  await deps.auditLogRepository.record({
    adminEmail: deps.adminEmail,
    action: "approve_scientific",
    targetType: "canonical_question",
    targetId: id,
  });
  return result;
}

export async function approveQuestionForMarketing(
  deps: CandidateActionDeps,
  id: string,
): Promise<CanonicalQuestion> {
  const result = await approveForMarketing(deps.repository, id, { actor: deps.adminEmail });
  await deps.auditLogRepository.record({
    adminEmail: deps.adminEmail,
    action: "approve_marketing",
    targetType: "canonical_question",
    targetId: id,
  });
  return result;
}

/**
 * Generic admin-only status move (docs/EVIDENCE_QUESTION_ENGINE_PLAN.md
 * P0.8 follow-up, 2026-12-22): previously a SUSPENDED or REVIEW_REQUIRED
 * row had no cockpit path forward at all — a dead end, since none of the
 * other action functions above change `status` for those rows. Delegates
 * to applyAdminTransition, which already rejects anything not listed in
 * status-transitions.ts's ADMIN_ONLY_TRANSITIONS, so this can never be used
 * to skip a step the state machine doesn't allow.
 */
export async function transitionCandidateManually(
  deps: CandidateActionDeps,
  id: string,
  to: CanonicalQuestionStatus,
): Promise<CanonicalQuestion> {
  const result = await applyAdminTransition(
    deps.repository,
    id,
    to,
    { actor: deps.adminEmail },
    "Manuelle Statusänderung im Admin-Cockpit",
  );
  await deps.auditLogRepository.record({
    adminEmail: deps.adminEmail,
    action: "transition_candidate",
    targetType: "canonical_question",
    targetId: id,
    metadata: { to },
  });
  return result;
}
