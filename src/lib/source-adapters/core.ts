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
 * Live-verified 2026-12-19 against CORE's real, authenticated v3
 * /search/works endpoint (Erwin provided a non-academic API key) — not the
 * earlier, pre-key "verification" via a third-party structured-data layer,
 * which turned out to present different (snake_case) field names than
 * CORE's actual raw API (camelCase). That mismatch meant the first version
 * of this adapter silently returned 0 records for every real query despite
 * a 200 OK response (`items`/`total_hits`/`abstract_text`/etc. don't exist
 * on the real payload — it's `results`/`totalHits`/`abstract`/etc.).
 * Corrected against the actual live response body, field by field.
 */
interface CoreWork {
  id?: number;
  title?: string | null;
  authors?: { name?: string }[];
  abstract?: string | null;
  doi?: string | null;
  yearPublished?: number | null;
  documentType?: string | null;
  downloadUrl?: string | null;
  sourceFulltextUrls?: string[];
  // The publisher COMPANY (e.g. "Wiley") — confirmed by a real example,
  // unlike an earlier, pre-key guess that this field held the journal name.
  // The actual journal/venue title, when present, lives in journals[].title.
  publisher?: string | null;
  fieldOfStudy?: string | null;
  journals?: { title?: string | null }[];
  // No single "work_url"/"display_url" field exists at the top level — the
  // human-facing landing page is one entry in this array instead.
  links?: { type?: string; url?: string }[];
  citationCount?: number;
}

interface CoreSearchResponse {
  results?: CoreWork[];
  totalHits?: number;
}

function toNormalizedRecord(work: CoreWork, fetchedAt: string): NormalizedRecord {
  const abstract = work.abstract?.trim() || null;
  const hasFullText = Boolean(
    work.downloadUrl || (work.sourceFulltextUrls && work.sourceFulltextUrls.length > 0),
  );
  const displayLink = work.links?.find((link) => link.type === "display")?.url ?? null;
  const journalTitle = work.journals?.find((journal) => journal.title)?.title ?? null;

  return {
    source: "core",
    sourceId: work.id !== undefined ? String(work.id) : "",
    doi: work.doi ?? null,
    title: work.title ?? null,
    authors: (work.authors ?? [])
      .map((author) => author.name)
      .filter((name): name is string => Boolean(name)),
    venue: journalTitle ?? work.publisher ?? null,
    year: work.yearPublished ?? null,
    publicationType: inferPublicationType(work.title, work.documentType ?? undefined),
    abstract,
    // CORE only indexes open-access repositories by design (core.ac.uk's
    // own stated scope) — a true fact about the source itself, not a
    // per-record guess.
    isOpenAccess: true,
    retractionStatus: "unknown",
    subjectConcepts: work.fieldOfStudy ? [work.fieldOfStudy] : [],
    // Falls back to the same URL pattern CORE's own "display" link uses, for
    // the rare record missing that link entry — never guessed otherwise.
    sourceUrl: displayLink ?? (work.id !== undefined ? `https://core.ac.uk/works/${work.id}` : null),
    // CORE is the one adapter in this codebase that can genuinely offer a
    // direct full-text PDF — DATA_COMPLETENESS_RANK's "full_text" tier
    // (ranking.ts) has existed since the type was defined but no adapter
    // had ever actually set it until now.
    dataCompleteness: hasFullText ? "full_text" : abstract ? "abstract" : "metadata_only",
    fetchedAt,
    citationCount: work.citationCount,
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
    return (data.results ?? []).map((work) => toNormalizedRecord(work, fetchedAt));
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
