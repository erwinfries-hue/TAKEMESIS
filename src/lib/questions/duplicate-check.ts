import type { CanonicalQuestion } from "./types";

/**
 * docs/EVIDENCE_QUESTION_ENGINE_PLAN.md P0.3. Deliberately mechanical, no AI
 * call — this is the "günstiger Vorfilter" from docs/
 * EVIDENCE_QUESTION_ENGINE_CONCEPT.md §3-B: exact duplicates are already
 * blocked by `canonical_questions_dedup_idx` (P0.1), so this only needs to
 * catch near-duplicates (different phrasing, same underlying question)
 * within the same topic. Given the P0 pilot's small candidate volume
 * (docs/EVIDENCE_QUESTION_ENGINE_PLAN.md: 30-40 candidates), a cheap
 * term-overlap heuristic catches the realistic near-duplicate cases without
 * spending an AI call per comparison — the "KI-Vergleich nur für
 * Grenzfälle" step the concept sketches for the general case is
 * deliberately not built in P0, a documented scope trim (see the P0.3
 * commit), not an oversight.
 *
 * Never auto-merges anything (Auftrag B5: "dürfen nicht allein wegen
 * ähnlicher Formulierung zusammengelegt werden") — callers only use this to
 * flag likely duplicates for admin review (status-transitions.ts /
 * admin cockpit), never to silently reject or merge a candidate.
 */

/** Below this, two questions are treated as unrelated regardless of shared generic words. */
export const DUPLICATE_SIMILARITY_THRESHOLD = 0.6;

const GENERIC_STOPWORDS = new Set([
  "a", "an", "the", "of", "for", "and", "or", "to", "in", "on", "with", "is", "are", "does", "do", "did",
  "what", "which", "how", "about", "effect", "effects", "role", "study", "studies",
  "help", "helps", "helped", "helping", "affect", "affects", "affected", "improve", "improves", "improved",
]);

function tokenize(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !GENERIC_STOPWORDS.has(word));
  return new Set(words);
}

/** Jaccard similarity over the English question's content words — chosen as the comparison language since questionEn is already the dedup/search key (P0.1). */
export function questionSimilarity(questionEnA: string, questionEnB: string): number {
  const a = tokenize(questionEnA);
  const b = tokenize(questionEnB);
  if (a.size === 0 || b.size === 0) return 0;
  let intersectionSize = 0;
  for (const word of a) {
    if (b.has(word)) intersectionSize++;
  }
  const unionSize = a.size + b.size - intersectionSize;
  return unionSize === 0 ? 0 : intersectionSize / unionSize;
}

export interface LikelyDuplicate {
  question: CanonicalQuestion;
  similarity: number;
}

/**
 * Compares a candidate's English phrasing against every existing question
 * in the same topic (any status — a near-duplicate can be sitting at any
 * stage, not only among already-approved ones) and returns the ones above
 * `DUPLICATE_SIMILARITY_THRESHOLD`, most similar first.
 */
export function findLikelyDuplicates(
  candidateQuestionEn: string,
  existingInTopic: CanonicalQuestion[],
  threshold: number = DUPLICATE_SIMILARITY_THRESHOLD,
): LikelyDuplicate[] {
  return existingInTopic
    .map((question) => ({ question, similarity: questionSimilarity(candidateQuestionEn, question.questionEn) }))
    .filter((entry) => entry.similarity >= threshold)
    .sort((a, b) => b.similarity - a.similarity);
}
