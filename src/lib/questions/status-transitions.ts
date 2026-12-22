import type { CanonicalQuestionRepository } from "./canonical-question-repository";
import type { CanonicalQuestion, CanonicalQuestionStatus } from "./types";

/**
 * docs/EVIDENCE_QUESTION_ENGINE_PLAN.md P0.5 / docs/
 * EVIDENCE_QUESTION_ENGINE_ARCHITECTURE.md §5. The single source of truth
 * for which `canonical_questions` status transitions exist at all, and
 * which of those a background job may make on its own versus which always
 * need a deliberate admin action (Auftrag E5/E6, and the AI-Governance Red
 * Team finding in docs/EVIDENCE_QUESTION_ENGINE_CONCEPT.md §12 — a cron
 * must never be the thing that finally approves or permanently locks a
 * question).
 *
 * `REVIEW_REQUIRED -> anything` and `SUSPENDED -> CANDIDATE` are
 * deliberately excluded from CRON_SAFE: once a question is flagged for
 * review or suspended, only an admin resolves it (Auftrag §14 No-Go:
 * "Keine automatische Reaktivierung gesperrter Fragen ohne
 * Qualitätsprüfung"). Likewise `EVIDENCE_READY -> REPORT_VERIFIED` is
 * admin-only: generating a Verified Report Asset (Model B,
 * docs/EVIDENCE_QUESTION_ENGINE_CONCEPT.md §3-C) is a deliberate selection
 * of the P0 pilot's 3-5 highest-demand questions, never an automatic
 * side effect of a passing preflight.
 */
interface Transition {
  from: CanonicalQuestionStatus;
  to: CanonicalQuestionStatus;
}

const CRON_SAFE_TRANSITIONS: readonly Transition[] = [
  { from: "CANDIDATE", to: "QUESTION_STRUCTURED" },
  { from: "CANDIDATE", to: "SUSPENDED" },
  { from: "QUESTION_STRUCTURED", to: "PREFLIGHTED" },
  { from: "QUESTION_STRUCTURED", to: "EVIDENCE_READY" },
  { from: "QUESTION_STRUCTURED", to: "SUSPENDED" },
  { from: "PREFLIGHTED", to: "REVIEW_REQUIRED" },
  { from: "EVIDENCE_READY", to: "REVIEW_REQUIRED" },
  { from: "REPORT_VERIFIED", to: "REVIEW_REQUIRED" },
];

const ADMIN_ONLY_TRANSITIONS: readonly Transition[] = [
  { from: "REVIEW_REQUIRED", to: "QUESTION_STRUCTURED" },
  { from: "REVIEW_REQUIRED", to: "PREFLIGHTED" },
  { from: "REVIEW_REQUIRED", to: "EVIDENCE_READY" },
  { from: "REVIEW_REQUIRED", to: "REPORT_VERIFIED" },
  { from: "REVIEW_REQUIRED", to: "SUSPENDED" },
  { from: "EVIDENCE_READY", to: "REPORT_VERIFIED" },
  { from: "SUSPENDED", to: "CANDIDATE" },
];

function includesTransition(list: readonly Transition[], from: CanonicalQuestionStatus, to: CanonicalQuestionStatus): boolean {
  return list.some((t) => t.from === from && t.to === to);
}

export function isCronSafeTransition(from: CanonicalQuestionStatus, to: CanonicalQuestionStatus): boolean {
  return includesTransition(CRON_SAFE_TRANSITIONS, from, to);
}

export function isAdminOnlyTransition(from: CanonicalQuestionStatus, to: CanonicalQuestionStatus): boolean {
  return includesTransition(ADMIN_ONLY_TRANSITIONS, from, to);
}

/**
 * Every admin-only target reachable from a given status, for rendering a
 * generic "move to..." control in the admin cockpit (P0.8 follow-up: a
 * SUSPENDED or REVIEW_REQUIRED row previously had no UI path forward at
 * all — a dead end, not an intentional restriction). Reads directly from
 * ADMIN_ONLY_TRANSITIONS so the cockpit can never drift from the state
 * machine's own rules by hardcoding a transition list separately.
 */
export function adminOnlyTransitionsFrom(from: CanonicalQuestionStatus): CanonicalQuestionStatus[] {
  return ADMIN_ONLY_TRANSITIONS.filter((transition) => transition.from === from).map((transition) => transition.to);
}

export function isKnownTransition(from: CanonicalQuestionStatus, to: CanonicalQuestionStatus): boolean {
  return isCronSafeTransition(from, to) || isAdminOnlyTransition(from, to);
}

async function requireQuestion(repository: CanonicalQuestionRepository, id: string): Promise<CanonicalQuestion> {
  const question = await repository.findById(id);
  if (!question) {
    throw new Error(`canonical_questions: no row with id ${id}`);
  }
  return question;
}

/**
 * The only way a background job (preflight queue, publication scan,
 * revalidation cron) may change `status`. Throws rather than silently
 * applying an unlisted transition — a job hitting this error means its own
 * logic computed a transition that was never designed in, which should
 * fail loudly rather than corrupt the status history.
 */
export async function applyCronTransition(
  repository: CanonicalQuestionRepository,
  id: string,
  to: CanonicalQuestionStatus,
  reason: string,
): Promise<CanonicalQuestion> {
  const current = await requireQuestion(repository, id);
  if (!isCronSafeTransition(current.status, to)) {
    throw new Error(
      `canonical_questions: ${current.status} -> ${to} is not a cron-safe transition for id ${id}; use an admin action instead.`,
    );
  }
  return repository.transitionStatus(id, to, reason);
}

export interface AdminActionContext {
  /** Non-empty admin identifier (e.g. an admin session's display name) — never left optional, so an admin-only action can never be invoked by code that forgot to supply one. */
  actor: string;
}

function requireActor(context: AdminActionContext): void {
  if (!context.actor || context.actor.trim().length === 0) {
    throw new Error("canonical_questions: admin actions require a non-empty actor identifier.");
  }
}

/** Resolves a REVIEW_REQUIRED row, or any other admin-only transition (Model B publication, candidate reactivation). Accepts a cron-safe transition too, so an admin can always do what a job could — never the reverse. */
export async function applyAdminTransition(
  repository: CanonicalQuestionRepository,
  id: string,
  to: CanonicalQuestionStatus,
  context: AdminActionContext,
  reason: string,
): Promise<CanonicalQuestion> {
  requireActor(context);
  const current = await requireQuestion(repository, id);
  if (!isKnownTransition(current.status, to)) {
    throw new Error(`canonical_questions: ${current.status} -> ${to} is not an allowed transition for id ${id}.`);
  }
  return repository.transitionStatus(id, to, `${reason} (admin: ${context.actor})`);
}

/** The only path that may set scientificApproved=true (Auftrag E5/E6: never a cron). */
export async function approveScientifically(
  repository: CanonicalQuestionRepository,
  id: string,
  context: AdminActionContext,
): Promise<CanonicalQuestion> {
  requireActor(context);
  await requireQuestion(repository, id);
  const now = new Date().toISOString();
  return repository.update(id, {
    scientificApproved: true,
    scientificApprovedBy: context.actor,
    scientificApprovedAt: now,
  });
}

/** The only path that may set marketingApproved=true — kept strictly separate from scientific approval (Auftrag F1: "Zwei getrennte Freigaben"). */
export async function approveForMarketing(
  repository: CanonicalQuestionRepository,
  id: string,
  context: AdminActionContext,
): Promise<CanonicalQuestion> {
  requireActor(context);
  await requireQuestion(repository, id);
  const now = new Date().toISOString();
  return repository.update(id, {
    marketingApproved: true,
    marketingApprovedBy: context.actor,
    marketingApprovedAt: now,
  });
}
