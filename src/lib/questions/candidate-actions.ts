import "server-only";
import type { CanonicalQuestionRepository } from "./canonical-question-repository";
import type { AuditLogRepository } from "@/lib/admin/audit-log-repository";
import { approveForMarketing, approveScientifically } from "./status-transitions";
import { preflightCandidate } from "./preflight";
import type { CanonicalQuestion, CreateCanonicalQuestionInput } from "./types";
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
export async function createCandidateManually(
  deps: CandidateActionDeps,
  input: CreateCanonicalQuestionInput,
): Promise<CanonicalQuestion> {
  const created = await deps.repository.create(input);
  const structured = await deps.repository.update(created.id, { status: "QUESTION_STRUCTURED" });
  await deps.auditLogRepository.record({
    adminEmail: deps.adminEmail,
    action: "create_candidate_question",
    targetType: "canonical_question",
    targetId: created.id,
    metadata: { topicSlug: input.topicSlug, questionType: input.questionType },
  });
  return structured;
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
