import "server-only";
import type { Locale } from "@/lib/i18n/config";
import { serverEnv } from "@/lib/env/server";
import { classifySingleQuestion as defaultClassifySingleQuestion } from "@/lib/ai/single-question-classification";
import { dailyWindowKey, hashRateLimitKey } from "@/lib/security/rate-limit-key";
import { getRateLimiter } from "@/lib/security/get-rate-limiter";
import type { RateLimiter } from "@/lib/security/rate-limiter";
import { SINGLE_QUESTION_CHECK_AI_DAILY_LIMIT } from "@/lib/security/limits";

export interface SingleQuestionCheckResult {
  isSingleQuestion: boolean;
  /** Only set when isSingleQuestion is false — each independent question found, for the clarification screen. */
  bundledQuestions: string[] | null;
  /** Admin/analytics visibility only — never surfaced to the user. */
  source: "ai" | "ai_unavailable" | "ai_rate_limited";
}

export interface CheckSingleQuestionDeps {
  classifySingleQuestion?: typeof defaultClassifySingleQuestion;
  rateLimiter?: RateLimiter;
}

/**
 * Runs after the high-risk check and before domain classification (see
 * /search/page.tsx) — a bundled-questions submission would otherwise
 * confuse topDomainCandidates() too, not just the eventual search. Skipped
 * entirely for the DOI-lookup flow (comparing a known study, not a
 * freeform question) and the Claim Auditor flow (claimOriginal is already
 * decomposed into individual sub-claims upstream, each handled on its own
 * — see claim-decomposition.ts).
 *
 * AI-unavailable (not configured, or the call itself errors) always fails
 * open: this check must never be the reason a legitimate question is
 * blocked when AI isn't provisioned, same graceful-degradation contract as
 * every other AI-gated feature in this app (checkResearchability,
 * buildAiWidenedSearchQuery).
 *
 * `clientIdentifier` gates only the AI call (same reasoning as
 * RESEARCHABILITY_AI_DAILY_LIMIT): this runs before checkFreeSearchLimit by
 * design, so it needs its own independent budget. Exhausting it fails open
 * the same way AI-unavailable does — it only ever stops the AI spend,
 * never blocks a real visitor's search.
 */
export async function checkSingleQuestion(
  question: string,
  locale: Locale,
  clientIdentifier: string,
  deps: CheckSingleQuestionDeps = {},
): Promise<SingleQuestionCheckResult> {
  if (!serverEnv.SINGLE_QUESTION_CHECK_ENABLED || !serverEnv.AI_EXTRACTION_ENABLED || !serverEnv.ANTHROPIC_API_KEY) {
    return { isSingleQuestion: true, bundledQuestions: null, source: "ai_unavailable" };
  }

  const rateLimiter = deps.rateLimiter ?? getRateLimiter();
  const hashedKey = hashRateLimitKey(`single-question-check-ai:${clientIdentifier}`);
  if (hashedKey) {
    const { allowed } = await rateLimiter.consume(
      dailyWindowKey(hashedKey),
      SINGLE_QUESTION_CHECK_AI_DAILY_LIMIT,
    );
    if (!allowed) {
      return { isSingleQuestion: true, bundledQuestions: null, source: "ai_rate_limited" };
    }
  }

  const classifySingleQuestion = deps.classifySingleQuestion ?? defaultClassifySingleQuestion;
  try {
    const result = await classifySingleQuestion(question, locale);
    if (result === null) {
      return { isSingleQuestion: true, bundledQuestions: null, source: "ai_unavailable" };
    }
    return { ...result, source: "ai" };
  } catch (error) {
    console.error("Single-question AI check failed — failing open:", error);
    return { isSingleQuestion: true, bundledQuestions: null, source: "ai_unavailable" };
  }
}
