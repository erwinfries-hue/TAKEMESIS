import "server-only";
import type { Locale } from "@/lib/i18n/config";
import { serverEnv } from "@/lib/env/server";
import { adaptersForTopic } from "@/lib/source-adapters/registry";
import type { NormalizedRecord, SourceAdapter, SourceId } from "@/lib/source-adapters/types";
import { dedupeRecords, normalizeDoi } from "./dedupe";
import { screenRecords, SCREENING_VERSION, type ExclusionReason } from "./screening";
import { DEFAULT_WEIGHTS, rankRecords, type ScoredRecord } from "./ranking";
import { applyFilters, NO_FILTERS, type SearchFilters } from "./filters";
import { buildAiWidenedSearchQuery, buildSearchQueryConcepts } from "./query-translation";

/** Decision #8: max 15 studies in the detailed comparison/profile sections. */
export const DETAILED_RESULTS_CAP = 15;

export interface PerSourceResult {
  source: SourceId;
  ok: boolean;
  recordCount: number;
  error?: string;
}

export interface SearchRunResult {
  query: string;
  topicSlug: string;
  searchDate: string;
  screeningVersion: string;
  candidateCount: number;
  duplicatesRemoved: number;
  includedCount: number;
  excludedByReason: Record<ExclusionReason, number>;
  /** The user-chosen scope restrictions this run was executed with (NO_FILTERS if none). */
  filtersApplied: SearchFilters;
  /** How many otherwise-included studies were narrowed out by filtersApplied — distinct from excludedByReason (evidence-quality) and duplicatesRemoved. */
  excludedByFilterCount: number;
  perSource: PerSourceResult[];
  /** Every included, ranked record — this is what the source appendix must list in full (decision #8). */
  rankedIncluded: ScoredRecord[];
  /** Top DETAILED_RESULTS_CAP of rankedIncluded — what gets a full comparison/profile. */
  detailed: ScoredRecord[];
  /**
   * Debug aid only (`/admin/report-preview`) — a capped sample of excluded
   * records' titles + why, so a "0 included" result can be diagnosed from a
   * screenshot instead of guessed at. Optional so existing fixtures/tests
   * that construct a SearchRunResult literal don't need updating.
   */
  excludedSample?: Array<{
    title: string | null;
    source: SourceId;
    mergedFromSources: SourceId[];
    reason: ExclusionReason;
    hasAbstract: boolean;
  }>;
}

const EMPTY_EXCLUSION_COUNTS: Record<ExclusionReason, number> = {
  retracted: 0,
  protocol_only: 0,
  insufficient_detail: 0,
  not_relevant: 0,
  animal_production_context: 0,
};

/**
 * Core orchestration logic, parameterized over an explicit adapter list so
 * it's testable without real network access or fetch mocking (tests pass
 * fake SourceAdapter implementations directly). `runSearch` below is the
 * entry point real app code uses, which looks up the real routed adapters.
 */
export async function runSearchWithAdapters(
  question: string,
  topicSlug: string,
  adapters: SourceAdapter[],
  locale: Locale,
  filters: SearchFilters = NO_FILTERS,
  /**
   * Omits a specific DOI from the candidate pool entirely (before
   * candidateCount is computed) — used by the "compare a study you
   * already have" flow so the seed study, shown separately, doesn't also
   * turn up a second time in the comparison list it's being measured
   * against.
   */
  excludeDoi?: string,
): Promise<SearchRunResult> {
  const searchDate = new Date().toISOString();
  const perSource: PerSourceResult[] = [];
  const allRecords: NormalizedRecord[] = [];
  const normalizedExcludeDoi = excludeDoi ? normalizeDoi(excludeDoi) : null;
  // Used for both the adapter fetch AND the relevance screening/ranking
  // below — the fetched records' title/abstract text is realistically
  // always English (see query-translation.ts's module doc), so relevance
  // scoring has to compare against that same English-leaning query, not
  // the raw (often German) `question`. Screening the original German text
  // against English abstracts would reproduce the exact bug this module
  // fixes, just one step later. Only the *returned* `query` (below) and
  // anything downstream of this function (display, AI extraction) still
  // use the original, untranslated `question`.
  //
  // Built once as concept groups (one source term's translation per group)
  // rather than calling buildSearchQuery separately — screening needs the
  // groups to check per-concept relevance (see relevance.ts) and must stay
  // on this exact mechanical translation, never the AI-widened one below.
  const sourceQueryConcepts = await buildSearchQueryConcepts(question, locale);
  const mechanicalQuery = sourceQueryConcepts.flat().join(" ");
  // Widens the raw query sent to the adapters below only — sourceQueryConcepts
  // itself (used for screening a few lines down) is never touched by this,
  // so even a bad AI translation can only add candidates for that
  // unaffected, German-safe screening gate to reject, never relax it. See
  // query-translation.ts's buildAiWidenedSearchQuery for the full rationale.
  const sourceQuery = await buildAiWidenedSearchQuery(question, locale, mechanicalQuery);

  // Each source's failure is isolated — one adapter being down must not
  // prevent results from the others (docs/10, "Resilience").
  await Promise.all(
    adapters.map(async (adapter) => {
      try {
        const rawRecords = await adapter.search({ query: sourceQuery, limit: DETAILED_RESULTS_CAP });
        // providerRank: this source's own result order is its own relevance
        // ranking (see NormalizedRecord.providerRank's doc comment) —
        // captured here, once, right where each adapter's results come
        // back, before dedupe/screening/ranking ever touch them.
        const records = rawRecords
          .map((record, index) => ({ ...record, providerRank: index }))
          .filter(
            (record) => normalizedExcludeDoi === null || normalizeDoi(record.doi) !== normalizedExcludeDoi,
          );
        allRecords.push(...records);
        perSource.push({ source: adapter.capabilities.id, ok: true, recordCount: records.length });
      } catch (error) {
        perSource.push({
          source: adapter.capabilities.id,
          ok: false,
          recordCount: 0,
          error: error instanceof Error ? error.message : "unknown error",
        });
      }
    }),
  );

  const candidateCount = allRecords.length;
  const { records: deduped, duplicatesRemoved } = dedupeRecords(allRecords);
  const { included, excluded } = screenRecords(deduped, sourceQueryConcepts, {
    requireCoOccurrence: serverEnv.RELEVANCE_COOCCURRENCE_ENABLED,
    excludeAnimalProductionContext: serverEnv.RELEVANCE_ANIMAL_PRODUCTION_FILTER_ENABLED,
  });

  const excludedByReason: Record<ExclusionReason, number> = { ...EMPTY_EXCLUSION_COUNTS };
  for (const decision of excluded) {
    excludedByReason[decision.reason] += 1;
  }

  const { records: filteredIncluded, excludedByFilterCount } = applyFilters(included, filters);

  // Only the `citation` weight ever differs from DEFAULT_WEIGHTS here — see
  // ranking.ts's own doc comment for why citation count is a flagged,
  // additive signal rather than always-on.
  const rankingWeights = serverEnv.RANKING_CITATION_COUNT_ENABLED
    ? { ...DEFAULT_WEIGHTS, citation: 1 }
    : DEFAULT_WEIGHTS;
  const rankedIncluded = rankRecords(filteredIncluded, sourceQuery, { weights: rankingWeights });
  const detailed = rankedIncluded.slice(0, DETAILED_RESULTS_CAP);

  return {
    query: question,
    topicSlug,
    searchDate,
    screeningVersion: SCREENING_VERSION,
    candidateCount,
    duplicatesRemoved,
    includedCount: filteredIncluded.length,
    excludedByReason,
    filtersApplied: filters,
    excludedByFilterCount,
    perSource,
    rankedIncluded,
    detailed,
    excludedSample: excluded.slice(0, 40).map((decision) => ({
      title: decision.record.record.title,
      source: decision.record.record.source,
      mergedFromSources: decision.record.mergedFromSources,
      reason: decision.reason,
      hasAbstract: Boolean(decision.record.record.abstract),
    })),
  };
}

export async function runSearch(
  question: string,
  topicSlug: string,
  locale: Locale,
  filters: SearchFilters = NO_FILTERS,
  excludeDoi?: string,
): Promise<SearchRunResult> {
  return runSearchWithAdapters(
    question,
    topicSlug,
    adaptersForTopic(topicSlug),
    locale,
    filters,
    excludeDoi,
  );
}
