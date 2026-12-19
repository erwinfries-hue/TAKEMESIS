/**
 * Normalized record shape and adapter interface — per
 * docs/07_EVIDENCE_SOURCES_RETRIEVAL_AND_ELIGIBILITY.md ("Normalized record",
 * "Adapter interface") and docs/10_TECHNICAL_ARCHITECTURE_AND_DATA_MODEL.md.
 *
 * Every adapter (OpenAlex, Crossref, Europe PMC, NCBI E-utilities, ...)
 * implements SourceAdapter and returns NormalizedRecord[] so downstream
 * ranking/screening/eligibility code never needs to know which upstream API
 * a record came from.
 */

export type SourceId =
  | "openalex"
  | "crossref"
  | "europe_pmc"
  | "ncbi_pubmed"
  | "arxiv"
  | "eric"
  | "core";

/**
 * Human-readable display name per source, for any customer-facing surface
 * (premium report, evidence cards, ...) that needs to show *which* database
 * a study came from. Mirrors each adapter's own `capabilities.name` (see
 * registry.ts), duplicated here rather than imported from there because
 * registry.ts is `server-only` while this needs to be usable from client
 * components too. Found 2026-12-18 (red-team visual review): the premium
 * report was rendering the raw internal SourceId ("openalex", "ncbi_pubmed",
 * ...) directly to users instead of a proper name.
 */
export const SOURCE_DISPLAY_NAMES: Record<SourceId, string> = {
  openalex: "OpenAlex",
  crossref: "Crossref",
  europe_pmc: "Europe PMC",
  ncbi_pubmed: "NCBI PubMed",
  arxiv: "arXiv",
  eric: "ERIC",
  core: "CORE",
};

export type PublicationType =
  | "meta_analysis"
  | "systematic_review"
  | "rct"
  | "quasi_experimental"
  | "cohort"
  | "case_control"
  | "cross_sectional"
  | "case_report"
  | "review"
  | "protocol"
  | "other"
  | "unknown";

/**
 * How much of the record's content is available to work with. Per the
 * evidence-safety rules: "distinguish metadata-only from abstract/full-text-
 * supported analysis" and "stricter eligibility when abstracts/results are
 * unavailable" — this field is what later eligibility logic reads to enforce
 * that.
 */
export type DataCompleteness = "full_text" | "abstract" | "metadata_only";

export type RetractionStatus = "retracted" | "corrected" | "none" | "unknown";

export interface NormalizedRecord {
  source: SourceId;
  sourceId: string;
  doi: string | null;
  title: string | null;
  authors: string[];
  venue: string | null;
  year: number | null;
  publicationType: PublicationType;
  /** Never fabricated: null (→ "Nicht angegeben" / "Not reported") when the source didn't provide one. */
  abstract: string | null;
  isOpenAccess: boolean | null;
  retractionStatus: RetractionStatus;
  subjectConcepts: string[];
  sourceUrl: string | null;
  dataCompleteness: DataCompleteness;
  /** Provenance: when this record was fetched, for search-date disclosure. */
  fetchedAt: string;
  /**
   * Raw MeSH heading terms (e.g. "Germany", "Randomized Controlled Trials as
   * Topic"), when the source provides MEDLINE MeSH indexing — currently only
   * Europe PMC (resultType=core) and NCBI/PubMed (efetch). Optional and
   * absent/undefined for every other source and for MeSH-indexed records
   * with no headings, never guessed — `mesh-geography.ts`'s
   * `deriveStudyRegion()` reads this to approximate a study's population
   * region for the search-scope filter (decision #6/OPEN_RISKS.md #22);
   * absent is treated identically to an empty array (region "not_reported").
   */
  meshHeadings?: string[];
  /**
   * This record's 0-based position within its own source's search results,
   * before dedupe/screening/ranking ever runs — a scale-independent proxy
   * for "how relevant did the source itself think this was". OpenAlex and
   * Crossref both compute and return their own numeric relevance score
   * (OpenAlex: `relevance_score`; Crossref: `score`) and already sort by it
   * — but those raw scores aren't comparable across sources or even across
   * queries within one source (BM25-style magnitudes depend on corpus size
   * and query length, never normalized to a fixed range), so reading them
   * directly would mean combining numbers on different, unknown scales.
   * Position in each source's own result order carries the same ranking
   * information without that problem, and — unlike reading a source-
   * specific score field — needs no adapter-by-adapter changes: it works
   * uniformly for all 5 adapters, including the 3 that expose no explicit
   * score field at all. Set once, in run-search.ts, right where each
   * adapter's results come back; ranking.ts turns it into a (reciprocal-
   * rank) scoring signal. Research-quality analysis, 2026-12-19.
   */
  providerRank?: number;
  /**
   * Times this record has been cited by other works, when the source
   * reports one: OpenAlex (`cited_by_count`), Crossref
   * (`is-referenced-by-count`), Europe PMC (`citedByCount`), CORE
   * (`citationCount`) — all live-verified real field names, 2026-12-19.
   * Undefined (never 0-guessed) for NCBI/PubMed (no citation data in
   * esearch/esummary), arXiv, and ERIC, none of which expose this. Used as
   * a weak, optional ranking tie-breaker (ranking.ts's
   * computeCitationScore) — a well-cited paper having survived more
   * scrutiny is a genuine, unfabricated signal, not a guess, but it must
   * stay a minor signal: citation count favors older, established work
   * over newer good studies, and is never used for inclusion/exclusion.
   */
  citationCount?: number;
}

export interface SourceSearchParams {
  query: string;
  /** Result cap — callers should pass the eligibility-tier study cap (decision #8: 15), not fetch unbounded. */
  limit?: number;
}

export interface SourceAdapterCapabilities {
  id: SourceId;
  name: string;
  domainCoverage: "broad_discovery" | "metadata_verification" | "biomedical" | "technology_research";
  requiresApiKey: boolean;
}

export interface SourceStatus {
  source: SourceId;
  ok: boolean;
  checkedAt: string;
  error?: string;
}

export interface SourceAdapter {
  capabilities: SourceAdapterCapabilities;
  search(params: SourceSearchParams): Promise<NormalizedRecord[]>;
  checkStatus(): Promise<SourceStatus>;
}

export class SourceAdapterError extends Error {
  readonly source: SourceId;
  readonly cause?: unknown;
  /** HTTP status of the failing response, when the failure came from a non-2xx response rather than a network/timeout error. Lets callers like a DOI lookup distinguish "not found" (404) from a real failure. */
  readonly status?: number;

  constructor(message: string, source: SourceId, cause?: unknown, status?: number) {
    super(message);
    this.name = "SourceAdapterError";
    this.source = source;
    this.cause = cause;
    this.status = status;
  }
}
