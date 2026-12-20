import { randomUUID } from "node:crypto";
import type { CanonicalQuestionRepository } from "./canonical-question-repository";
import { appendHistory } from "./canonical-question-repository";
import type {
  CanonicalQuestion,
  CanonicalQuestionStatus,
  CanonicalQuestionUpdate,
  CreateCanonicalQuestionInput,
} from "./types";

/** In-process implementation for tests and local development without a database — same role as InMemoryStudyCacheRepository. */
export class InMemoryCanonicalQuestionRepository implements CanonicalQuestionRepository {
  private readonly questions = new Map<string, CanonicalQuestion>();

  async findById(id: string): Promise<CanonicalQuestion | null> {
    return this.questions.get(id) ?? null;
  }

  async findByDedupKey(topicSlug: string, questionType: string, questionEn: string): Promise<CanonicalQuestion | null> {
    const needle = questionEn.toLowerCase();
    for (const question of this.questions.values()) {
      if (
        question.topicSlug === topicSlug &&
        question.questionType === questionType &&
        question.questionEn.toLowerCase() === needle
      ) {
        return question;
      }
    }
    return null;
  }

  async create(input: CreateCanonicalQuestionInput): Promise<CanonicalQuestion> {
    const now = new Date().toISOString();
    const question: CanonicalQuestion = {
      id: randomUUID(),
      topicSlug: input.topicSlug,
      subtopicSlug: input.subtopicSlug ?? null,
      questionDe: input.questionDe,
      questionEn: input.questionEn,
      questionFr: input.questionFr,
      originalMarketPhrasing: input.originalMarketPhrasing ?? null,
      synonyms: [],
      relatedQuestionIds: [],
      questionType: input.questionType,
      population: null,
      interventionOrExposure: null,
      comparator: null,
      outcome: null,
      context: null,
      exclusionNotes: null,
      signalSource: input.signalSource ?? null,
      signalDetectedAt: input.signalSource ? now : null,
      demandIndicator: input.demandIndicator ?? null,
      marketPriorityScore: null,
      questionQualityStatus: "not_assessed",
      questionQualityNotes: null,
      evidenceReadinessStatus: "not_assessed",
      evidenceReadinessNotes: null,
      reportReliabilityStatus: "not_assessed",
      reportReliabilityNotes: null,
      searchStrategyVersion: null,
      searchDatabases: [],
      lastEvidenceCheckAt: null,
      nextEvidenceCheckAt: null,
      linkedStudyIds: [],
      linkedReportId: null,
      reportVersion: null,
      status: "CANDIDATE",
      scientificApproved: false,
      scientificApprovedBy: null,
      scientificApprovedAt: null,
      marketingApproved: false,
      marketingApprovedBy: null,
      marketingApprovedAt: null,
      statusHistory: [{ status: "CANDIDATE", at: now, reason: "created" }],
      preflightCostCents: null,
      deepQualificationCostCents: null,
      reportCostCents: null,
      selectionCount: 0,
      teaserStartCount: 0,
      purchaseCount: 0,
      errorCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.questions.set(question.id, question);
    return question;
  }

  async update(id: string, patch: CanonicalQuestionUpdate): Promise<CanonicalQuestion> {
    const existing = this.questions.get(id);
    if (!existing) throw new Error(`canonical_questions: no row with id ${id}`);
    const updated: CanonicalQuestion = { ...existing, ...patch, updatedAt: new Date().toISOString() };
    this.questions.set(id, updated);
    return updated;
  }

  async transitionStatus(id: string, status: CanonicalQuestionStatus, reason: string): Promise<CanonicalQuestion> {
    const existing = this.questions.get(id);
    if (!existing) throw new Error(`canonical_questions: no row with id ${id}`);
    const now = new Date().toISOString();
    const updated: CanonicalQuestion = {
      ...existing,
      status,
      statusHistory: appendHistory(existing.statusHistory, { status, at: now, reason }),
      updatedAt: now,
    };
    this.questions.set(id, updated);
    return updated;
  }

  async listByStatus(status: CanonicalQuestionStatus, limit?: number): Promise<CanonicalQuestion[]> {
    const matches = Array.from(this.questions.values()).filter((q) => q.status === status);
    return typeof limit === "number" ? matches.slice(0, limit) : matches;
  }

  async listApprovedByTopic(topicSlug: string): Promise<CanonicalQuestion[]> {
    return Array.from(this.questions.values())
      .filter((q) => q.topicSlug === topicSlug && q.scientificApproved)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async listByTopic(topicSlug: string): Promise<CanonicalQuestion[]> {
    return Array.from(this.questions.values()).filter((q) => q.topicSlug === topicSlug);
  }
}
