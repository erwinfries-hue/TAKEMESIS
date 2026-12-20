import type {
  CanonicalQuestion,
  CanonicalQuestionStatus,
  CanonicalQuestionUpdate,
  CreateCanonicalQuestionInput,
  StatusHistoryEntry,
} from "./types";

export interface CanonicalQuestionRepository {
  findById(id: string): Promise<CanonicalQuestion | null>;
  /** Exact-duplicate check mirroring `canonical_questions_dedup_idx` — case-insensitive on the English question within the same topic + question type. */
  findByDedupKey(topicSlug: string, questionType: string, questionEn: string): Promise<CanonicalQuestion | null>;
  create(input: CreateCanonicalQuestionInput): Promise<CanonicalQuestion>;
  update(id: string, patch: CanonicalQuestionUpdate): Promise<CanonicalQuestion>;
  /**
   * Appends one entry to `statusHistory` and sets `status` in the same
   * write — the only way `status` should ever change, so every transition
   * is traceable (docs/EVIDENCE_QUESTION_ENGINE_ARCHITECTURE.md §4).
   */
  transitionStatus(id: string, status: CanonicalQuestionStatus, reason: string): Promise<CanonicalQuestion>;
  listByStatus(status: CanonicalQuestionStatus, limit?: number): Promise<CanonicalQuestion[]>;
  /** Approved-for-catalogue questions for a topic, newest first — the public catalogue's only read path. */
  listApprovedByTopic(topicSlug: string): Promise<CanonicalQuestion[]>;
  /** Every question in a topic regardless of status — the duplicate check's comparison set (P0.3): a near-duplicate can exist at any status, not only among already-approved ones. */
  listByTopic(topicSlug: string): Promise<CanonicalQuestion[]>;
}

export function appendHistory(history: StatusHistoryEntry[], entry: StatusHistoryEntry): StatusHistoryEntry[] {
  return [...history, entry];
}
