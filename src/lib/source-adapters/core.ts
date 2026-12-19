import "server-only";
import { fetchJson, STATUS_CHECK_MAX_RETRIES, STATUS_CHECK_TIMEOUT_MS } from "./http";
import { inferPublicationType } from "./publication-type";
import {
  SourceAdapterError,
  type NormalizedRecord,
  type SourceAdapter,
  type SourceSearchParams,
  type SourceStatus,
} from "./types";
import { serverEnv } from "@/lib/env/server";

/**
 * NOT YET WIRED INTO registry.ts/allAdapters — code + tests only, pending a
 * CORE API key (self-service registration, core.ac.uk/services/api#form;
 * requested from Erwin 2026-12-19, request_credential, not yet provided).
 * Shape below is live-verified against CORE's real v3 /search/works
 * endpoint and its own published field-reference docs (api.core.ac.uk/docs/v3,
 * research-quality analysis 2026-12-19) — not guessed — but the adapter has
 * never actually been run against a real authenticated response, since no
 * key exists yet. Once a key is configured, re-verify once for real before
 * adding `core` to registry.ts's routing, the same discipline every other
 * adapter in this codebase got.
 */
interface CoreWork {
  id?: number;
  title?: string | null;
  authors?: string[];
  abstract_text?: string | null;
  doi?: string | null;
  year_published?: number | null;
  document_type?: string | null;
  download_url?: string | null;
  source_fulltext_urls?: string[];
  work_url?: string | null;
  // Confusingly named by CORE itself, but live-verified to actually hold
  // the journal/venue name (e.g. "Machine Learning" for a paper in
  // Springer's "Machine Learning" journal), not a publishing company.
  publisher?: string | null;
  field_of_study?: string | null;
}

interface CoreSearchResponse {
  items?: CoreWork[];
  total_hits?: number;
}

function toNormalizedRecord(work: CoreWork, fetchedAt: string): NormalizedRecord {
  const abstract = work.abstract_text?.trim() || null;
  const hasFullText = Boolean(
    work.download_url || (work.source_fulltext_urls && work.source_fulltext_urls.length > 0),
  );

  return {
    source: "core",
    sourceId: work.id !== undefined ? String(work.id) : "",
    doi: work.doi ?? null,
    title: work.title ?? null,
    authors: work.authors ?? [],
    venue: work.publisher ?? null,
    year: work.year_published ?? null,
    publicationType: inferPublicationType(work.title, work.document_type ?? undefined),
    abstract,
    // CORE only indexes open-access repositories by design (core.ac.uk's
    // own stated scope) — a true fact about the source itself, not a
    // per-record guess.
    isOpenAccess: true,
    retractionStatus: "unknown",
    subjectConcepts: work.field_of_study ? [work.field_of_study] : [],
    sourceUrl: work.work_url ?? null,
    // CORE is the one adapter in this codebase that can genuinely offer a
    // direct full-text PDF — DATA_COMPLETENESS_RANK's "full_text" tier
    // (ranking.ts) has existed since the type was defined but no adapter
    // had ever actually set it until now.
    dataCompleteness: hasFullText ? "full_text" : abstract ? "abstract" : "metadata_only",
    fetchedAt,
  };
}

const BASE_URL = () => serverEnv.CORE_BASE_URL;

function buildSearchUrl(params: SourceSearchParams): string {
  const url = new URL(`${BASE_URL()}/search/works/`);
  url.searchParams.set("q", params.query);
  url.searchParams.set("limit", String(params.limit ?? 15));
  return url.toString();
}

/** CORE's documented preferred auth method (api.core.ac.uk/docs/v3): `Authorization: Bearer <API_KEY>`. */
function authHeaders(): Record<string, string> {
  if (!serverEnv.CORE_API_KEY) {
    throw new SourceAdapterError("CORE_API_KEY is not configured", "core");
  }
  return { Authorization: `Bearer ${serverEnv.CORE_API_KEY}` };
}

export const coreAdapter: SourceAdapter = {
  capabilities: {
    id: "core",
    name: "CORE",
    domainCoverage: "broad_discovery",
    requiresApiKey: true,
  },

  async search(params: SourceSearchParams): Promise<NormalizedRecord[]> {
    const fetchedAt = new Date().toISOString();
    const data = (await fetchJson(buildSearchUrl(params), {
      source: "core",
      headers: authHeaders(),
    })) as CoreSearchResponse;
    return (data.items ?? []).map((work) => toNormalizedRecord(work, fetchedAt));
  },

  async checkStatus(): Promise<SourceStatus> {
    const checkedAt = new Date().toISOString();
    try {
      await fetchJson(buildSearchUrl({ query: "science", limit: 1 }), {
        source: "core",
        headers: authHeaders(),
        maxRetries: STATUS_CHECK_MAX_RETRIES,
        timeoutMs: STATUS_CHECK_TIMEOUT_MS,
      });
      return { source: "core", ok: true, checkedAt };
    } catch (error) {
      return {
        source: "core",
        ok: false,
        checkedAt,
        error: error instanceof Error ? error.message : "unknown error",
      };
    }
  },
};
