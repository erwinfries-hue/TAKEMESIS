import "server-only";
import { fetchJson, STATUS_CHECK_MAX_RETRIES, STATUS_CHECK_TIMEOUT_MS } from "./http";
import { inferPublicationType } from "./publication-type";
import type { NormalizedRecord, SourceAdapter, SourceSearchParams, SourceStatus } from "./types";
import { serverEnv } from "@/lib/env/server";

/**
 * Minimal shape of what we read from ERIC's (Education Resources Information
 * Center, api.ies.ed.gov, a free US Dept. of Education / IES service) real
 * JSON response — live-verified 2026-12-19 (research-quality analysis,
 * confirmed against two separate real queries, no key required). ERIC's
 * schema has no DOI field and no clean journal/venue display-name field
 * (only a "publisher" string that bundles full mailing-address/contact
 * boilerplate, e.g. "MIT Press. 55 Hayward Street, Cambridge, MA..." — too
 * messy to show as a venue without inventing a parsing rule this schema
 * doesn't support), so `doi` and `venue` stay null rather than guessed.
 */
interface EricDoc {
  id?: string;
  title?: string;
  author?: string[];
  description?: string;
  subject?: string[];
  publicationtype?: string[];
  publicationdateyear?: number;
}

interface EricResponse {
  response?: { numFound?: number; docs?: EricDoc[] };
}

function toNormalizedRecord(doc: EricDoc, fetchedAt: string): NormalizedRecord {
  const abstract = doc.description?.trim() || null;

  return {
    source: "eric",
    sourceId: doc.id ?? "",
    doi: null,
    title: doc.title ?? null,
    authors: doc.author ?? [],
    venue: null,
    year: doc.publicationdateyear ?? null,
    publicationType: inferPublicationType(doc.title, ...(doc.publicationtype ?? [])),
    abstract,
    isOpenAccess: null,
    retractionStatus: "unknown",
    // ERIC's own curated subject-descriptor thesaurus — the same role
    // OpenAlex's concepts play for that source.
    subjectConcepts: doc.subject ?? [],
    sourceUrl: doc.id ? `https://eric.ed.gov/?id=${doc.id}` : null,
    dataCompleteness: abstract ? "abstract" : "metadata_only",
    fetchedAt,
  };
}

const BASE_URL = () => serverEnv.ERIC_BASE_URL;

function buildSearchUrl(params: SourceSearchParams): string {
  const url = new URL(`${BASE_URL()}/`);
  url.searchParams.set("search", params.query);
  url.searchParams.set("format", "json");
  url.searchParams.set("rows", String(params.limit ?? 15));
  return url.toString();
}

export const ericAdapter: SourceAdapter = {
  capabilities: {
    id: "eric",
    name: "ERIC (Education Resources Information Center)",
    domainCoverage: "broad_discovery",
    requiresApiKey: false,
  },

  async search(params: SourceSearchParams): Promise<NormalizedRecord[]> {
    const fetchedAt = new Date().toISOString();
    const data = (await fetchJson(buildSearchUrl(params), { source: "eric" })) as EricResponse;
    return (data.response?.docs ?? []).map((doc) => toNormalizedRecord(doc, fetchedAt));
  },

  async checkStatus(): Promise<SourceStatus> {
    const checkedAt = new Date().toISOString();
    try {
      await fetchJson(buildSearchUrl({ query: "education", limit: 1 }), {
        source: "eric",
        maxRetries: STATUS_CHECK_MAX_RETRIES,
        timeoutMs: STATUS_CHECK_TIMEOUT_MS,
      });
      return { source: "eric", ok: true, checkedAt };
    } catch (error) {
      return {
        source: "eric",
        ok: false,
        checkedAt,
        error: error instanceof Error ? error.message : "unknown error",
      };
    }
  },
};
