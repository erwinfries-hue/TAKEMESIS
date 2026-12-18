import "server-only";
import type { Locale } from "@/lib/i18n/config";
import { buildSearchQuery, findUntranslatedTerms, type BuildSearchQueryDeps } from "./query-translation";
import { estimateHitCount as defaultEstimateHitCountOpenAlex } from "@/lib/source-adapters/openalex";
import { estimateHitCount as defaultEstimateHitCountCrossref } from "@/lib/source-adapters/crossref";

export interface ResearchabilityEstimateDeps {
  buildSearchQueryDeps?: BuildSearchQueryDeps;
  estimateHitCountOpenAlex?: typeof defaultEstimateHitCountOpenAlex;
  estimateHitCountCrossref?: typeof defaultEstimateHitCountCrossref;
}

export interface ResearchabilityEstimate {
  translatedQuery: string;
  /** null means "couldn't be estimated" (neither provider responded in time) — never shown as zero. */
  estimatedHitCount: number | null;
  /** Meaningful question words with no dictionary/compound-split match — see findUntranslatedTerms. */
  untranslatedTerms: string[];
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
 *
 * Tries OpenAlex first, then Crossref if that didn't answer — found
 * 2026-12-18 that OpenAlex is the flakier of the two from this deployment's
 * network path (see `/sources` live-status history), so a single-provider
 * estimate was going missing more often than it should.
 */
export async function estimateResearchability(
  question: string,
  locale: Locale,
  deps: ResearchabilityEstimateDeps = {},
): Promise<ResearchabilityEstimate> {
  const estimateHitCountOpenAlex = deps.estimateHitCountOpenAlex ?? defaultEstimateHitCountOpenAlex;
  const estimateHitCountCrossref = deps.estimateHitCountCrossref ?? defaultEstimateHitCountCrossref;
  const translatedQuery = await buildSearchQuery(question, locale, {
    ...deps.buildSearchQueryDeps,
    skipAiFallback: true,
  });
  const fromOpenAlex = await estimateHitCountOpenAlex(translatedQuery);
  const estimatedHitCount = fromOpenAlex ?? (await estimateHitCountCrossref(translatedQuery));
  const untranslatedTerms = findUntranslatedTerms(question, locale);
  return { translatedQuery, estimatedHitCount, untranslatedTerms };
}
