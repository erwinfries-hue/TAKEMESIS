import "server-only";
import type { Locale } from "@/lib/i18n/config";
import { buildSearchQuery, type BuildSearchQueryDeps } from "./query-translation";
import { estimateHitCount as defaultEstimateHitCount } from "@/lib/source-adapters/openalex";

export interface ResearchabilityEstimateDeps {
  buildSearchQueryDeps?: BuildSearchQueryDeps;
  estimateHitCount?: typeof defaultEstimateHitCount;
}

export interface ResearchabilityEstimate {
  translatedQuery: string;
  /** null means "couldn't be estimated" (e.g. OpenAlex didn't respond in time) — never shown as zero. */
  estimatedHitCount: number | null;
}

/**
 * Backs the question-clarification screen's "Frage präzisieren" step
 * (LAUNCH_V2_QUALITY_AUDIT.md §1.6): shows the visitor the actual translated
 * search terms and a rough hit-count *before* they commit to a full search,
 * so a badly-phrased-but-answerable question can be caught and adjusted
 * early, not only after a failed search. Deliberately skips the AI-fallback
 * tier of `buildSearchQuery` (`skipAiFallback: true`) — this runs on every
 * visit to the clarification screen, not just completed searches, and must
 * not double the real search's own AI-translation cost/latency for a novel
 * term; the one-page-later real search still gets the full AI-assisted
 * translation unaffected.
 */
export async function estimateResearchability(
  question: string,
  locale: Locale,
  deps: ResearchabilityEstimateDeps = {},
): Promise<ResearchabilityEstimate> {
  const estimateHitCount = deps.estimateHitCount ?? defaultEstimateHitCount;
  const translatedQuery = await buildSearchQuery(question, locale, {
    ...deps.buildSearchQueryDeps,
    skipAiFallback: true,
  });
  const estimatedHitCount = await estimateHitCount(translatedQuery);
  return { translatedQuery, estimatedHitCount };
}
