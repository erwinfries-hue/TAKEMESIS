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
  };
}

const BASE_URL = () => serverEnv.EUROPE_PMC_BASE_URL;

function buildSearchUrl(params: SourceSearchParams): string {
  const url = new URL(`${BASE_URL()}/search`);
  url.searchParams.set("query", params.query);
  url.searchParams.set("format", "json");
  url.searchParams.set("pageSize", String(params.limit ?? 15));
  // "lite", not "core". Live-verified 2026-12-19 (first time this sandbox
  // had outbound network access to check): "core" — which this used to
  // request, to get meshHeadingList for the study-region filter
  // (mesh-geography.ts, decision #6) — routinely took >20s per request
  // against the real Europe PMC API, well past this app's 10s per-attempt
  // timeout (http.ts), so EVERY real search request to this adapter failed
  // on all 3 attempts, 100% of the time, with no error ever surfacing to a
  // user (fails open, same as any unavailable source). Europe PMC has
  // likely never returned a single real result in production. "lite"
  // answers in well under a second for the same query. The cost is losing
  // Europe PMC's own MeSH geographic tags specifically — NCBI/PubMed's
  // adapter (ncbi.ts) independently supplies the same meshHeadings field
  // via its own efetch call, so the region filter still has real MeSH data
  // from that source; a record with none from either still safely degrades
  // to "not_reported" (mesh-geography.ts's documented, already-handled
  // default), never silently excluded.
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
    return (data.resultList?.result ?? []).map((result) => toNormalizedRecord(result, fetchedAt));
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
