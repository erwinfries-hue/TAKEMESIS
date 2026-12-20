import "server-only";
import { serverEnv } from "@/lib/env/server";
import {
  engineerScientificQuestions as defaultEngineerScientificQuestions,
  type StructuredQuestionCandidate,
} from "@/lib/ai/question-engineering";
import { dailyWindowKey, hashRateLimitKey } from "@/lib/security/rate-limit-key";
import { getRateLimiter } from "@/lib/security/get-rate-limiter";
import type { RateLimiter } from "@/lib/security/rate-limiter";
import { QUESTION_ENGINEERING_AI_DAILY_LIMIT } from "@/lib/security/limits";

/** Fixed, job-level rate-limit key — this runs from a catalogue-maintenance job, not per visitor, so the budget in docs/EVIDENCE_QUESTION_ENGINE_ARCHITECTURE.md §6 is a shared daily cap across every candidate processed that day, not a per-IP one (contrast with SINGLE_QUESTION_CHECK_AI_DAILY_LIMIT, which is per clientIdentifier). */
const JOB_RATE_LIMIT_KEY = "question-engineering-job";

export interface QuestionEngineeringCheckResult {
  structuredQuestions: StructuredQuestionCandidate[] | null;
  /** Admin/analytics visibility only — never surfaced to a user; this check has no public-facing path. */
  source: "ai" | "ai_unavailable" | "ai_rate_limited";
}

export interface CheckQuestionEngineeringDeps {
  engineerScientificQuestions?: typeof defaultEngineerScientificQuestions;
  rateLimiter?: RateLimiter;
}

/**
 * Wraps engineerScientificQuestions with the same flag/rate-limit/fail-open
 * contract as every other AI gate in this app (checkResearchability,
 * checkSingleQuestion). `structuredQuestions: null` always means "leave the
 * candidate at status CANDIDATE and retry on a later job run" — never an
 * error the caller needs to handle specially, and never a reason to
 * advance the candidate on bad or missing data.
 */
export async function checkQuestionEngineering(
  marketPhrasing: string,
  topicName: string,
  deps: CheckQuestionEngineeringDeps = {},
): Promise<QuestionEngineeringCheckResult> {
  if (!serverEnv.QUESTION_ENGINEERING_AI_ENABLED || !serverEnv.AI_EXTRACTION_ENABLED || !serverEnv.ANTHROPIC_API_KEY) {
    return { structuredQuestions: null, source: "ai_unavailable" };
  }

  const rateLimiter = deps.rateLimiter ?? getRateLimiter();
  const hashedKey = hashRateLimitKey(JOB_RATE_LIMIT_KEY);
  if (hashedKey) {
    const { allowed } = await rateLimiter.consume(dailyWindowKey(hashedKey), QUESTION_ENGINEERING_AI_DAILY_LIMIT);
    if (!allowed) {
      return { structuredQuestions: null, source: "ai_rate_limited" };
    }
  }

  const engineerScientificQuestions = deps.engineerScientificQuestions ?? defaultEngineerScientificQuestions;
  try {
    const result = await engineerScientificQuestions(marketPhrasing, topicName);
    if (result === null) {
      return { structuredQuestions: null, source: "ai_unavailable" };
    }
    return { structuredQuestions: result, source: "ai" };
  } catch (error) {
    console.error("Question-engineering AI check failed — leaving candidate unchanged:", error);
    return { structuredQuestions: null, source: "ai_unavailable" };
  }
}
