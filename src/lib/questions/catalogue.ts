import "server-only";
import { SupabaseCanonicalQuestionRepository } from "./supabase-canonical-question-repository";
import type { CanonicalQuestionRepository } from "./canonical-question-repository";
import type { CanonicalQuestion, CanonicalQuestionStatus } from "./types";

const defaultRepository = new SupabaseCanonicalQuestionRepository();

/**
 * The public catalogue's only read shape (docs/EVIDENCE_QUESTION_ENGINE_ARCHITECTURE.md §7):
 * never question_quality_notes, evidence_readiness_notes, cost fields, or
 * any other internal column — only what a visitor is meant to see.
 */
export interface CatalogueQuestionView {
  id: string;
  topicSlug: string;
  subtopicSlug: string | null;
  questionDe: string;
  questionEn: string;
  questionFr: string;
  status: CanonicalQuestionStatus;
  lastEvidenceCheckAt: string | null;
}

function toView(question: CanonicalQuestion): CatalogueQuestionView {
  return {
    id: question.id,
    topicSlug: question.topicSlug,
    subtopicSlug: question.subtopicSlug,
    questionDe: question.questionDe,
    questionEn: question.questionEn,
    questionFr: question.questionFr,
    status: question.status,
    lastEvidenceCheckAt: question.lastEvidenceCheckAt,
  };
}

/**
 * Scientifically-approved questions for one topic, newest first. Degrades
 * to an empty list on any failure — same graceful-degradation pattern as
 * getTrendingTopics (analytics/trending-topics.ts) — rather than ever
 * failing the public catalogue page. An empty result is also the correct,
 * honest state for as long as the P0 pilot hasn't approved any questions
 * yet (docs/EVIDENCE_QUESTION_ENGINE_PLAN.md P0.6: no fabricated
 * placeholder content).
 */
export async function getApprovedQuestionsByTopic(
  topicSlug: string,
  repository: CanonicalQuestionRepository = defaultRepository,
): Promise<CatalogueQuestionView[]> {
  try {
    const questions = await repository.listApprovedByTopic(topicSlug);
    return questions.map(toView);
  } catch (error) {
    console.error(`canonical_questions: failed to load catalogue questions for topic "${topicSlug}"`, error);
    return [];
  }
}
