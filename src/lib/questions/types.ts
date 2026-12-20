/**
 * Domain types for `canonical_questions` (docs/EVIDENCE_QUESTION_ENGINE_ARCHITECTURE.md
 * §2). Mirrors the four-quality-dimensions split on the table: question
 * quality, evidence readiness, and report reliability are always separate
 * fields here too — callers must read all three rather than reach for a
 * combined score, because there isn't one.
 */

export const QUESTION_TYPES = [
  "intervention",
  "exposure_outcome",
  "diagnostic",
  "prognostic",
  "association",
  "other",
] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];

export const SIGNAL_SOURCES = ["search_console", "trends", "internal_aggregate", "news", "manual"] as const;
export type SignalSource = (typeof SIGNAL_SOURCES)[number];

export const QUESTION_QUALITY_STATUSES = ["not_assessed", "needs_revision", "ok"] as const;
export type QuestionQualityStatus = (typeof QUESTION_QUALITY_STATUSES)[number];

export const EVIDENCE_READINESS_STATUSES = ["not_assessed", "insufficient", "preflighted", "evidence_ready"] as const;
export type EvidenceReadinessStatus = (typeof EVIDENCE_READINESS_STATUSES)[number];

export const REPORT_RELIABILITY_STATUSES = ["not_assessed", "claim_auditor_passed", "claim_auditor_flagged"] as const;
export type ReportReliabilityStatus = (typeof REPORT_RELIABILITY_STATUSES)[number];

/**
 * docs/EVIDENCE_QUESTION_ENGINE_ARCHITECTURE.md §5 — the only state machine
 * for this table. `REVIEW_REQUIRED -> SUSPENDED` and any transition that
 * flips `scientificApproved`/`marketingApproved` to `true` must come from a
 * deliberate admin action, never a cron (see status-transitions.ts).
 */
export const CANONICAL_QUESTION_STATUSES = [
  "CANDIDATE",
  "QUESTION_STRUCTURED",
  "PREFLIGHTED",
  "EVIDENCE_READY",
  "REPORT_VERIFIED",
  "REVIEW_REQUIRED",
  "SUSPENDED",
] as const;
export type CanonicalQuestionStatus = (typeof CANONICAL_QUESTION_STATUSES)[number];

export interface StatusHistoryEntry {
  status: CanonicalQuestionStatus;
  at: string;
  reason: string;
}

export interface CanonicalQuestion {
  id: string;

  topicSlug: string;
  subtopicSlug: string | null;
  questionDe: string;
  questionEn: string;
  questionFr: string;
  originalMarketPhrasing: string | null;
  synonyms: string[];
  relatedQuestionIds: string[];

  questionType: QuestionType;
  population: string | null;
  interventionOrExposure: string | null;
  comparator: string | null;
  outcome: string | null;
  context: string | null;
  exclusionNotes: string | null;

  signalSource: SignalSource | null;
  signalDetectedAt: string | null;
  demandIndicator: number | null;
  marketPriorityScore: number | null;

  questionQualityStatus: QuestionQualityStatus;
  questionQualityNotes: string | null;
  evidenceReadinessStatus: EvidenceReadinessStatus;
  evidenceReadinessNotes: string | null;
  reportReliabilityStatus: ReportReliabilityStatus;
  reportReliabilityNotes: string | null;

  searchStrategyVersion: string | null;
  searchDatabases: string[];
  lastEvidenceCheckAt: string | null;
  nextEvidenceCheckAt: string | null;
  linkedStudyIds: string[];
  linkedReportId: string | null;
  reportVersion: number | null;

  status: CanonicalQuestionStatus;
  scientificApproved: boolean;
  scientificApprovedBy: string | null;
  scientificApprovedAt: string | null;
  marketingApproved: boolean;
  marketingApprovedBy: string | null;
  marketingApprovedAt: string | null;
  statusHistory: StatusHistoryEntry[];

  preflightCostCents: number | null;
  deepQualificationCostCents: number | null;
  reportCostCents: number | null;
  selectionCount: number;
  teaserStartCount: number;
  purchaseCount: number;
  errorCount: number;

  createdAt: string;
  updatedAt: string;
}

/** Fields a caller provides when first creating a candidate (A1/A2/A3) — the rest take their column defaults. */
export interface CreateCanonicalQuestionInput {
  topicSlug: string;
  subtopicSlug?: string | null;
  questionDe: string;
  questionEn: string;
  questionFr: string;
  originalMarketPhrasing?: string | null;
  questionType: QuestionType;
  signalSource?: SignalSource | null;
  demandIndicator?: number | null;
}

export type CanonicalQuestionUpdate = Partial<
  Omit<CanonicalQuestion, "id" | "createdAt" | "updatedAt" | "statusHistory">
>;
