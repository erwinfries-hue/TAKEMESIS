import "server-only";
import { fetchJson, STATUS_CHECK_MAX_RETRIES, STATUS_CHECK_TIMEOUT_MS } from "./http";
import { inferPublicationType } from "./publication-type";
import type {
  NormalizedRecord,
  RetractionStatus,
  SourceAdapter,
  SourceSearchParams,
  SourceStatus,
} from "./types";
import { serverEnv } from "@/lib/env/server";

interface EuropePmcResult {
  id?: string;
  source?: string;
  pmid?: string;
  doi?: string;
  title?: string;
  authorString?: string;
  journalTitle?: string;
  pubYear?: string;
  pubTypeList?: { pubType?: string[] };
  abstractText?: string;
  isOpenAccess?: string;
  /** Live-verified 2026-12-19 present even in resultType=lite (see buildSearchUrl) — unlike meshHeadingList below, no enrichment fetch needed for this field. */
  citedByCount?: number;
  /** Only present with resultType=core (see buildSearchUrl) — geographic terms among these feed mesh-geography.ts's study-region filter. */
  meshHeadingList?: { meshHeading?: Array<{ descriptorName?: string }> };
}

interface EuropePmcResponse {
  resultList?: { result?: EuropePmcResult[] };
}

function extractAuthors(authorString: string | undefined): string[] {
  if (!authorString) {
    return [];
  }
  return authorString
    .split(",")
    .map((name) => name.trim())
    .filter((name) => name.length > 0);
}

function extractRetractionStatus(pubTypes: string[]): RetractionStatus {
  const joined = pubTypes.join(" ").toLowerCase();
  if (joined.includes("retraction")) {
    return "retracted";
  }
  if (joined.includes("corrected") || joined.includes("erratum")) {
    return "corrected";
  }
  return "unknown";
}

function extractMeshHeadings(result: EuropePmcResult): string[] | undefined {
  const headings = (result.meshHeadingList?.meshHeading ?? [])
    .map((heading) => heading.descriptorName?.trim())
    .filter((term): term is string => Boolean(term));
  return headings.length > 0 ? headings : undefined;
}

function toNormalizedRecord(result: EuropePmcResult, fetchedAt: string): NormalizedRecord {
  const pubTypes = result.pubTypeList?.pubType ?? [];
  const abstract = result.abstractText?.trim() || null;
  const year = result.pubYear ? Number.parseInt(result.pubYear, 10) : null;

  return {
    source: "europe_pmc",
    sourceId: result.id ?? result.pmid ?? "",
    doi: result.doi ?? null,
    title: result.title ?? null,
    authors: extractAuthors(result.authorString),
    venue: result.journalTitle ?? null,
    year: Number.isNaN(year) ? null : year,
    publicationType: inferPublicationType(result.title, ...pubTypes),
    abstract,
    isOpenAccess:
      result.isOpenAccess === "Y" ? true : result.isOpenAccess === "N" ? false : null,
    retractionStatus: extractRetractionStatus(pubTypes),
    subjectConcepts: [],
    sourceUrl:
      result.source && result.id
        ? `https://europepmc.org/article/${result.source}/${result.id}`
        : null,
    dataCompleteness: abstract ? "abstract" : "metadata_only",
    fetchedAt,
    meshHeadings: extractMeshHeadings(result),
    citationCount: result.citedByCount,
  };
}

interface EuropePmcEnrichment {
  abstract: string | null;
  meshHeadings: string[] | undefined;
}

/**
 * Live-verified 2026-12-19 (same night as the lite/core timeout finding
 * above, docs/LAUNCH_V2_READINESS.md): switching the main search to
 * resultType=lite fixed the timeout, but "lite" never returns abstractText
 * at all — a real regression this introduced, caught via a full-pipeline
 * live test (Erwin's own "Multitasking und Arbeitsleistung" showcase
 * question): with no abstract text, Europe PMC's genuinely on-topic,
 * title-only results (e.g. "Associations Between Individual Differences in
 * Cognitive Control Capacity and Multitasking Performance") failed
 * relevance screening, while generic OpenAlex/Crossref HR papers with full
 * abstracts passed on incidental keyword overlap instead.
 *
 * The fix is the same enrichment-call pattern ncbi.ts already uses
 * (cheap/fast search, then a second, separate, best-effort call for the
 * expensive fields) — but Europe PMC's own bulk core lookup for N ids in
 * one boolean OR query is NOT fast (measured live: 15 ids batched in one
 * `(EXT_ID:1 OR EXT_ID:2 OR ...) AND SRC:...` query took 24s, since core's
 * per-record cost scales with how many records it renders, not how the
 * query was expressed). N parallel single-ID core lookups measured live
 * at ~2-4s each, ~4.3s wall-clock for all 15 together — well under budget.
 * Each lookup is scoped to EXT_ID+its own SRC (not hardcoded to "MED") so
 * this also works for Europe PMC's non-Medline sources (preprints, PMC-only
 * records, etc).
 *
 * Best-effort only, same resilience contract as ncbi.ts's efetch
 * enrichment: any single lookup failing just leaves that one record at its
 * lite-search metadata (dataCompleteness stays "metadata_only"), never
 * fails the whole search over one slow/erroring id.
 */
function buildEnrichmentLookupUrl(id: string, source: string): string {
  const url = new URL(`${BASE_URL()}/search`);
  url.searchParams.set("query", `EXT_ID:${id} AND SRC:${source}`);
  url.searchParams.set("format", "json");
  url.searchParams.set("resultType", "core");
  url.searchParams.set("pageSize", "1");
  return url.toString();
}

const ENRICHMENT_TIMEOUT_MS = 8000;
const ENRICHMENT_MAX_RETRIES = 1;

async function fetchCoreEnrichment(
  results: EuropePmcResult[],
): Promise<Map<string, EuropePmcEnrichment>> {
  const lookups = results.filter(
    (result): result is EuropePmcResult & { id: string; source: string } =>
      Boolean(result.id && result.source),
  );

  const settled = await Promise.allSettled(
    lookups.map(async (result) => {
      const data = (await fetchJson(buildEnrichmentLookupUrl(result.id, result.source), {
        source: "europe_pmc",
        timeoutMs: ENRICHMENT_TIMEOUT_MS,
        maxRetries: ENRICHMENT_MAX_RETRIES,
      })) as EuropePmcResponse;
      const core = data.resultList?.result?.[0];
      return { id: result.id, core };
    }),
  );

  const enrichment = new Map<string, EuropePmcEnrichment>();
  for (const outcome of settled) {
    if (outcome.status !== "fulfilled" || !outcome.value.core) {
      continue;
    }
    const { id, core } = outcome.value;
    const abstract = core.abstractText?.trim() || null;
    const meshHeadings = extractMeshHeadings(core);
    if (abstract || meshHeadings) {
      enrichment.set(id, { abstract, meshHeadings });
    }
  }
  return enrichment;
}

const BASE_URL = () => serverEnv.EUROPE_PMC_BASE_URL;

function buildSearchUrl(params: SourceSearchParams): string {
  const url = new URL(`${BASE_URL()}/search`);
  url.searchParams.set("query", params.query);
  url.searchParams.set("format", "json");
  url.searchParams.set("pageSize", String(params.limit ?? 15));
  // "lite", not "core". Live-verified 2026-12-19 (first time this sandbox
  // had outbound network access to check): "core" — which this used to
  // request directly, to get abstractText and meshHeadingList for the
  // study-region filter (mesh-geography.ts, decision #6) — routinely took
  // >20s per request against the real Europe PMC API for a broad term
  // search, well past this app's 10s per-attempt timeout (http.ts), so
  // EVERY real search request to this adapter failed on all 3 attempts,
  // 100% of the time, with no error ever surfacing to a user (fails open,
  // same as any unavailable source). "lite" answers in well under a second
  // for the same query, but never includes abstractText or meshHeadingList
  // at all — fetchCoreEnrichment below restores both via a second,
  // separate, best-effort step (same pattern ncbi.ts uses), since a
  // targeted single-id core lookup is fast even though a broad bulk core
  // search isn't.
  url.searchParams.set("resultType", "lite");
  return url.toString();
}

export const europePmcAdapter: SourceAdapter = {
  capabilities: {
    id: "europe_pmc",
    name: "Europe PMC",
    domainCoverage: "biomedical",
    requiresApiKey: false,
  },

  async search(params: SourceSearchParams): Promise<NormalizedRecord[]> {
    const fetchedAt = new Date().toISOString();
    const data = (await fetchJson(buildSearchUrl(params), {
      source: "europe_pmc",
    })) as EuropePmcResponse;
    const results = data.resultList?.result ?? [];
    const records = results.map((result) => toNormalizedRecord(result, fetchedAt));

    const enrichment = await fetchCoreEnrichment(results);
    return records.map((record) => {
      const found = enrichment.get(record.sourceId);
      if (!found) return record;
      return {
        ...record,
        ...(found.abstract ? { abstract: found.abstract, dataCompleteness: "abstract" as const } : {}),
        ...(found.meshHeadings ? { meshHeadings: found.meshHeadings } : {}),
      };
    });
  },

  async checkStatus(): Promise<SourceStatus> {
    const checkedAt = new Date().toISOString();
    try {
      await fetchJson(buildSearchUrl({ query: "science", limit: 1 }), {
        source: "europe_pmc",
        maxRetries: STATUS_CHECK_MAX_RETRIES,
        timeoutMs: STATUS_CHECK_TIMEOUT_MS,
      });
      return { source: "europe_pmc", ok: true, checkedAt };
    } catch (error) {
      return {
        source: "europe_pmc",
        ok: false,
        checkedAt,
        error: error instanceof Error ? error.message : "unknown error",
      };
    }
  },
};
