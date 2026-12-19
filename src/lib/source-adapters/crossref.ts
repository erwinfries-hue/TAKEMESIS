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
import { SourceAdapterError } from "./types";
import { serverEnv } from "@/lib/env/server";

interface CrossrefDateParts {
  "date-parts"?: number[][];
}

interface CrossrefItem {
  DOI?: string;
  title?: string[];
  author?: Array<{ given?: string; family?: string; name?: string }>;
  "container-title"?: string[];
  published?: CrossrefDateParts;
  "published-print"?: CrossrefDateParts;
  "published-online"?: CrossrefDateParts;
  type?: string;
  abstract?: string;
  subject?: string[];
  URL?: string;
  "update-to"?: Array<{ type?: string }>;
  "is-referenced-by-count"?: number;
}

interface CrossrefResponse {
  message?: { items?: CrossrefItem[]; "total-results"?: number };
}

interface CrossrefSingleItemResponse {
  message?: CrossrefItem;
}

/** Crossref abstracts are JATS-tagged (e.g. "<jats:p>...</jats:p>"); strip tags for plain text. */
export function stripJatsTags(text: string | null | undefined): string | null {
  if (!text) {
    return null;
  }
  const plain = text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return plain.length > 0 ? plain : null;
}

function extractYear(item: CrossrefItem): number | null {
  const dateParts =
    item.published?.["date-parts"] ??
    item["published-print"]?.["date-parts"] ??
    item["published-online"]?.["date-parts"];
  const year = dateParts?.[0]?.[0];
  return typeof year === "number" ? year : null;
}

function extractAuthors(item: CrossrefItem): string[] {
  return (item.author ?? [])
    .map((a) => a.name ?? [a.given, a.family].filter(Boolean).join(" ").trim())
    .filter((name) => name.length > 0);
}

// Matches the standard publisher convention for marking a retracted
// article's title ("RETRACTED: ...", "RETRACTED ARTICLE: ...",
// "Retraction: ...", "[Retracted] ...") — anchored to the *start* of the
// title specifically, so a title merely discussing retraction as a topic
// later on never matches.
const RETRACTED_TITLE_PREFIX = /^\[?retract(ed|ion)\b/i;

/**
 * Live finding, 2026-12-19: Crossref's own structured `update-to` relation
 * — the only signal this previously checked — is not reliably populated by
 * every publisher. A real, direct lookup of the Wakefield et al. 1998
 * MMR/autism paper (DOI 10.1016/S0140-6736(97)11096-0, one of the most
 * consequential retracted papers in medical history, retracted by The
 * Lancet in 2010) came back "unknown" from this function even though its
 * own title, as Crossref returns it, literally starts with "RETRACTED:".
 * This title-prefix check is a second, independent signal — the standard
 * convention publishers use specifically so a retracted paper is
 * unambiguous even when structured retraction metadata is missing or
 * incomplete.
 */
function extractRetractionStatus(item: CrossrefItem): RetractionStatus {
  const updates = item["update-to"] ?? [];
  if (updates.some((u) => u.type === "retraction")) {
    return "retracted";
  }
  const title = item.title?.[0]?.trim();
  if (title && RETRACTED_TITLE_PREFIX.test(title)) {
    return "retracted";
  }
  if (updates.some((u) => u.type === "correction")) {
    return "corrected";
  }
  return "unknown";
}

function toNormalizedRecord(item: CrossrefItem, fetchedAt: string): NormalizedRecord {
  const title = item.title?.[0] ?? null;
  const abstract = stripJatsTags(item.abstract);

  return {
    source: "crossref",
    sourceId: item.DOI ?? "",
    doi: item.DOI ?? null,
    title,
    authors: extractAuthors(item),
    venue: item["container-title"]?.[0] ?? null,
    year: extractYear(item),
    publicationType: inferPublicationType(title, item.type),
    abstract,
    // Crossref's basic /works response doesn't reliably indicate OA status.
    isOpenAccess: null,
    retractionStatus: extractRetractionStatus(item),
    subjectConcepts: item.subject ?? [],
    sourceUrl: item.URL ?? (item.DOI ? `https://doi.org/${item.DOI}` : null),
    dataCompleteness: abstract ? "abstract" : "metadata_only",
    fetchedAt,
    citationCount: item["is-referenced-by-count"],
  };
}

const BASE_URL = () => serverEnv.CROSSREF_BASE_URL;

function buildSearchUrl(params: SourceSearchParams): string {
  const url = new URL(`${BASE_URL()}/works`);
  url.searchParams.set("query", params.query);
  url.searchParams.set("rows", String(params.limit ?? 15));
  return url.toString();
}

/** Crossref's "polite pool": identify the client with a contact email for better rate limits. */
function politeHeaders(): Record<string, string> {
  const contact = serverEnv.NCBI_EMAIL ? ` (mailto:${serverEnv.NCBI_EMAIL})` : "";
  return { "User-Agent": `TEKMESIS/1.0${contact}` };
}

/**
 * Direct single-record lookup for the "compare a study you already have"
 * flow (as opposed to `search`, a free-text query). Crossref's DOI
 * registration covers virtually any published DOI regardless of field, so
 * it's the adapter used for this — scoped to Crossref only for now rather
 * than also querying OpenAlex/Europe PMC/NCBI, since one reliable lookup
 * beats three more integration points for a first version. Returns null
 * for a genuine "no such DOI" (404); anything else (network failure, non-2xx
 * error) still throws, same as `search`.
 */
export async function lookupByDoi(doi: string): Promise<NormalizedRecord | null> {
  const fetchedAt = new Date().toISOString();
  try {
    const data = (await fetchJson(`${BASE_URL()}/works/${encodeURIComponent(doi)}`, {
      source: "crossref",
      headers: politeHeaders(),
      maxRetries: 0,
    })) as CrossrefSingleItemResponse;
    return data.message ? toNormalizedRecord(data.message, fetchedAt) : null;
  } catch (error) {
    if (error instanceof SourceAdapterError && error.status === 404) {
      return null;
    }
    throw error;
  }
}

export const crossrefAdapter: SourceAdapter = {
  capabilities: {
    id: "crossref",
    name: "Crossref",
    domainCoverage: "metadata_verification",
    requiresApiKey: false,
  },

  async search(params: SourceSearchParams): Promise<NormalizedRecord[]> {
    const fetchedAt = new Date().toISOString();
    const data = (await fetchJson(buildSearchUrl(params), {
      source: "crossref",
      headers: politeHeaders(),
    })) as CrossrefResponse;
    return (data.message?.items ?? []).map((item) => toNormalizedRecord(item, fetchedAt));
  },

  async checkStatus(): Promise<SourceStatus> {
    const checkedAt = new Date().toISOString();
    try {
      await fetchJson(buildSearchUrl({ query: "science", limit: 1 }), {
        source: "crossref",
        headers: politeHeaders(),
        maxRetries: STATUS_CHECK_MAX_RETRIES,
        timeoutMs: STATUS_CHECK_TIMEOUT_MS,
      });
      return { source: "crossref", ok: true, checkedAt };
    } catch (error) {
      return {
        source: "crossref",
        ok: false,
        checkedAt,
        error: error instanceof Error ? error.message : "unknown error",
      };
    }
  },
};

/**
 * Same purpose as openalex.ts's `estimateHitCount` (cheap, best-effort
 * pre-search estimate for the question-clarification screen) — Crossref's
 * fallback for when OpenAlex itself doesn't answer, found 2026-12-18 to be
 * the flakier of the two from this deployment's network path. `rows=1` for
 * the same "let the provider count, don't fetch result bodies" reason.
 * Never throws; a failure here just means the estimate stays unavailable.
 */
export async function estimateHitCount(translatedQuery: string): Promise<number | null> {
  try {
    const data = (await fetchJson(buildSearchUrl({ query: translatedQuery, limit: 1 }), {
      source: "crossref",
      headers: politeHeaders(),
      maxRetries: STATUS_CHECK_MAX_RETRIES,
      timeoutMs: STATUS_CHECK_TIMEOUT_MS,
    })) as CrossrefResponse;
    return data.message?.["total-results"] ?? null;
  } catch {
    return null;
  }
}
