import "server-only";
import type { Locale } from "@/lib/i18n/config";
import type { SourceAdapter } from "@/lib/source-adapters/types";
import { adaptersForTopic } from "@/lib/source-adapters/registry";
import { runSearchWithAdapters } from "@/lib/search/run-search";
import {
  assessEligibility,
  categorizeNotEligibleReason,
  type EligibilityStatus,
  type NotEligibleReason,
} from "@/lib/eligibility/eligibility";
import {
  checkResearchability as defaultCheckResearchability,
  type CheckResearchabilityDeps,
  type ResearchabilityResult,
} from "@/lib/classification/researchability";
import type { CanonicalQuestionRepository } from "./canonical-question-repository";
import { applyCronTransition } from "./status-transitions";
import type { CanonicalQuestion, EvidenceReadinessStatus } from "./types";

/**
 * Fixed, job-level identifier for Stufe 1's AI rate limit — this runs from
 * the catalogue-maintenance job, not on behalf of a single visitor, same
 * reasoning as question-engineering-check.ts's JOB_RATE_LIMIT_KEY. Keeps
 * the preflight job's own AI budget separate from any real visitor's
 * researchability quota.
 */
const PREFLIGHT_JOB_CLIENT_IDENTIFIER = "canonical-questions-preflight-job";

export type StageOneResult = ResearchabilityResult;

/**
 * docs/EVIDENCE_QUESTION_ENGINE_PLAN.md P0.4, Stufe 1 ("Lightweight
 * Preflight"). Deliberately a thin pass-through, not a reimplementation —
 * checkResearchability already *is* the cheap fast-path-plus-AI-fallback
 * check the concept asks for (docs/EVIDENCE_QUESTION_ENGINE_CONCEPT.md §2).
 */
export async function runResearchabilityPreflight(
  questionEn: string,
  locale: Locale,
  deps: CheckResearchabilityDeps = {},
): Promise<StageOneResult> {
  return defaultCheckResearchability(questionEn, locale, PREFLIGHT_JOB_CLIENT_IDENTIFIER, deps);
}

export interface DeepQualificationResult {
  eligibility: EligibilityStatus;
  includedCount: number;
  resultBearingCount: number;
  notEligibleReason: NotEligibleReason | null;
  searchStrategyVersion: string;
  searchDatabases: string[];
}

/** Bumped whenever the search/eligibility pipeline's behavior changes materially enough that an old preflight result should be considered stale — same role as PREMIUM_REPORT_VERSION. */
export const PREFLIGHT_STRATEGY_VERSION = "preflight-v1";

/**
 * docs/EVIDENCE_QUESTION_ENGINE_PLAN.md P0.4, Stufe 2 ("Deep Evidence
 * Qualification"). Calls the exact same `runSearchWithAdapters` +
 * `assessEligibility` pair that `/search/page.tsx` and the admin
 * `checkExampleQuestionsForTopicWithAdapters` tool already use — by
 * construction, this can never produce a different EligibilityStatus than
 * the live search path for the same question/topic/locale, since it is
 * the same two function calls, not a reimplementation. See
 * preflight-benchmark-parity.test.ts for the regression test that guards
 * this across all 50 benchmark questions (docs/EVIDENCE_QUESTION_ENGINE_PLAN.md's
 * P0.4 acceptance criterion).
 */
export async function runDeepQualification(
  questionEn: string,
  topicSlug: string,
  locale: Locale,
  adapters: SourceAdapter[] = adaptersForTopic(topicSlug),
): Promise<DeepQualificationResult> {
  const searchResult = await runSearchWithAdapters(questionEn, topicSlug, adapters, locale);
  const eligibility = assessEligibility(searchResult);
  const notEligibleReason =
    eligibility.status === "not_eligible" ? categorizeNotEligibleReason(searchResult) : null;
  return {
    eligibility: eligibility.status,
    includedCount: eligibility.includedCount,
    resultBearingCount: eligibility.resultBearingCount,
    notEligibleReason,
    searchStrategyVersion: PREFLIGHT_STRATEGY_VERSION,
    searchDatabases: searchResult.perSource.map((s) => s.source),
  };
}

/**
 * Maps a Stufe-2 EligibilityStatus to the canonical_questions evidence
 * dimension and status (docs/EVIDENCE_QUESTION_ENGINE_ARCHITECTURE.md §4) —
 * the only place this mapping is defined, so it can never drift between
 * callers. Deliberately derived *only* from EligibilityStatus, never from
 * includedCount/resultBearingCount directly (Auftrag C4: raw hit count
 * must never stand in for a quality judgment on its own — EligibilityStatus
 * already encodes that judgment).
 */
export function evidenceReadinessFromEligibility(eligibility: EligibilityStatus): {
  evidenceReadinessStatus: EvidenceReadinessStatus;
  status: "EVIDENCE_READY" | "PREFLIGHTED" | "SUSPENDED";
} {
  switch (eligibility) {
    case "eligible":
      return { evidenceReadinessStatus: "evidence_ready", status: "EVIDENCE_READY" };
    case "eligible_with_limitations":
      return { evidenceReadinessStatus: "preflighted", status: "PREFLIGHTED" };
    case "not_eligible":
      return { evidenceReadinessStatus: "insufficient", status: "SUSPENDED" };
  }
}

export interface PreflightCandidateDeps {
  runResearchabilityPreflight?: typeof runResearchabilityPreflight;
  runDeepQualification?: typeof runDeepQualification;
}

/**
 * Orchestrates both stages for one CANDIDATE/QUESTION_STRUCTURED row and
 * persists the result — the function the preflight queue cron (P1) will
 * call per candidate. Stufe 1 failing (not researchable) short-circuits
 * before any network call to the 4 sources, same cost-saving order as
 * /search/page.tsx. Every outcome goes through `applyCronTransition`
 * (status-transitions.ts), so it is always traceable in `statusHistory`
 * (docs/EVIDENCE_QUESTION_ENGINE_ARCHITECTURE.md §4) and can never land on
 * a status this job isn't allowed to set on its own (e.g. REPORT_VERIFIED,
 * which is admin-only — Model B is never an automatic side effect of a
 * passing preflight).
 */
export async function preflightCandidate(
  repository: CanonicalQuestionRepository,
  id: string,
  locale: Locale,
  deps: PreflightCandidateDeps = {},
): Promise<CanonicalQuestion> {
  const question = await repository.findById(id);
  if (!question) {
    throw new Error(`canonical_questions: no row with id ${id}`);
  }

  const stageOne = deps.runResearchabilityPreflight ?? runResearchabilityPreflight;
  const stage1 = await stageOne(question.questionEn, locale);
  if (!stage1.researchable) {
    await repository.update(id, {
      evidenceReadinessStatus: "insufficient",
      evidenceReadinessNotes: "Stufe 1 (Researchability): nicht recherchierbar.",
      lastEvidenceCheckAt: new Date().toISOString(),
    });
    return applyCronTransition(repository, id, "SUSPENDED", `Stufe-1-Preflight: nicht recherchierbar (${stage1.source})`);
  }

  const stageTwo = deps.runDeepQualification ?? runDeepQualification;
  const stage2 = await stageTwo(question.questionEn, question.topicSlug, locale);
  const { evidenceReadinessStatus, status } = evidenceReadinessFromEligibility(stage2.eligibility);

  await repository.update(id, {
    evidenceReadinessStatus,
    evidenceReadinessNotes: stage2.notEligibleReason
      ? `Nicht eignungsfähig: ${stage2.notEligibleReason}`
      : `${stage2.includedCount} eingeschlossene, ${stage2.resultBearingCount} ergebnistragende Treffer.`,
    searchStrategyVersion: stage2.searchStrategyVersion,
    searchDatabases: stage2.searchDatabases,
    lastEvidenceCheckAt: new Date().toISOString(),
  });

  return applyCronTransition(repository, id, status, `Stufe-2-Preflight: ${stage2.eligibility}`);
}
