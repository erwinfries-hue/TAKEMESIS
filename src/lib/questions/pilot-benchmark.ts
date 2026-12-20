import type { SearchRunResult } from "@/lib/search/run-search";
import { assessEligibility, type EligibilityStatus } from "@/lib/eligibility/eligibility";

/**
 * docs/EVIDENCE_QUESTION_ENGINE_PLAN.md P0.7 ("Pilotbenchmark gegen
 * bestehendes TEKMESIS"). Pure KPI computation over two real
 * `SearchRunResult`s for the *same underlying question* — one phrased as a
 * typical unstructured market question, one precision-structured — so the
 * comparison is never contaminated by comparing different topics (Auftrag
 * 11.2's own warning: "damit nicht lediglich einfachere Themen bevorzugt
 * werden"). This module only computes metrics from whatever SearchRunResult
 * it is given; it never runs a search itself and never invents a result —
 * the actual live-network runs that produce real SearchRunResults live in
 * docs/EVIDENCE_QUESTION_ENGINE_BENCHMARK.md's own recorded pilot, not here.
 */

export interface PhrasingMetrics {
  label: string;
  candidateCount: number;
  includedCount: number;
  resultBearingCount: number;
  /** Share of all candidates excluded as off-topic (not_relevant + animal_production_context) — the same signal categorizeNotEligibleReason uses for "mostly_off_topic". */
  offTopicShare: number;
  eligibility: EligibilityStatus;
}

export function summarizeSearchRun(label: string, result: SearchRunResult): PhrasingMetrics {
  const eligibility = assessEligibility(result);
  const offTopicCount = result.excludedByReason.not_relevant + result.excludedByReason.animal_production_context;
  const offTopicShare = result.candidateCount > 0 ? offTopicCount / result.candidateCount : 0;
  return {
    label,
    candidateCount: result.candidateCount,
    includedCount: eligibility.includedCount,
    resultBearingCount: eligibility.resultBearingCount,
    offTopicShare,
    eligibility: eligibility.status,
  };
}

export interface PhrasingComparison {
  marketPhrasing: PhrasingMetrics;
  structuredPhrasing: PhrasingMetrics;
}

/**
 * The core P0.7 comparison: does the precision-structured phrasing reduce
 * the off-topic share and/or reach a better eligibility outcome than the
 * same underlying question asked as a typical vague market phrasing?
 * Returns the two sides' metrics side by side — the caller (the benchmark
 * report) draws the actual conclusion, since "better" here is a judgment
 * call across several KPIs, not a single number this function should
 * collapse on its own (same reasoning as never merging the four
 * canonical_questions quality dimensions into one score).
 */
export function comparePhrasings(
  marketPhrasingResult: SearchRunResult,
  structuredPhrasingResult: SearchRunResult,
): PhrasingComparison {
  return {
    marketPhrasing: summarizeSearchRun("market_phrasing", marketPhrasingResult),
    structuredPhrasing: summarizeSearchRun("structured_phrasing", structuredPhrasingResult),
  };
}
