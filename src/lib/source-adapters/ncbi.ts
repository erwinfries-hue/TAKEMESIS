import "server-only";
import { XMLParser } from "fast-xml-parser";
import { fetchJson, fetchText, STATUS_CHECK_MAX_RETRIES, STATUS_CHECK_TIMEOUT_MS } from "./http";
import { inferPublicationType } from "./publication-type";
import type {
  NormalizedRecord,
  SourceAdapter,
  SourceSearchParams,
  SourceStatus,
} from "./types";
import { serverEnv } from "@/lib/env/server";

interface EsearchResponse {
  esearchresult?: { idlist?: string[] };
}

interface EsummaryDocSummary {
  uid?: string;
  title?: string;
  authors?: Array<{ name?: string }>;
  fulljournalname?: string;
  source?: string;
  pubdate?: string;
  elocationid?: string;
  pubtype?: string[];
  error?: string;
}

interface EsummaryResponse {
  result?: { uids?: string[] } & Record<string, EsummaryDocSummary | string[] | undefined>;
}

function extractYear(pubdate: string | undefined): number | null {
  const match = pubdate?.match(/^(\d{4})/);
  return match ? Number.parseInt(match[1], 10) : null;
}

function extractDoi(elocationid: string | undefined): string | null {
  const match = elocationid?.match(/10\.\d{4,9}\/\S+/);
  return match ? match[0] : null;
}

function toNormalizedRecord(doc: EsummaryDocSummary, fetchedAt: string): NormalizedRecord {
  const pubTypes = doc.pubtype ?? [];
  const uid = doc.uid ?? "";

  return {
    source: "ncbi_pubmed",
    sourceId: uid,
    doi: extractDoi(doc.elocationid),
    title: doc.title ?? null,
    authors: (doc.authors ?? []).map((a) => a.name).filter((name): name is string => Boolean(name)),
    venue: doc.fulljournalname ?? doc.source ?? null,
    year: extractYear(doc.pubdate),
    publicationType: inferPublicationType(doc.title, ...pubTypes),
    // esummary never returns abstract text — filled in below (if available)
    // by a second, separate efetch call over the same id list.
    abstract: null,
    isOpenAccess: null,
    retractionStatus: pubTypes.some((t) => t.toLowerCase().includes("retraction"))
      ? "retracted"
      : "unknown",
    subjectConcepts: [],
    sourceUrl: uid ? `https://pubmed.ncbi.nlm.nih.gov/${uid}/` : null,
    dataCompleteness: "metadata_only",
    fetchedAt,
  };
}

/**
 * efetch's `PubmedArticleSet` XML, not esummary's JSON — a second round trip
 * over the same id list. `PMID`/`AbstractText` carry attributes (Version,
 * Label/NlmCategory for structured abstracts) alongside text, so
 * fast-xml-parser gives `{ "#text": ..., "@_...": ... }` for those; a plain
 * unstructured `<AbstractText>` with no attributes parses as a bare string.
 * `isArray` forces both to always-array so single-article/single-paragraph
 * responses don't need separate non-array code paths.
 */
const efetchXmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  isArray: (tagName) => ["PubmedArticle", "AbstractText", "MeshHeading"].includes(tagName),
});

interface PubmedTextNode {
  // fast-xml-parser coerces purely-numeric text (e.g. a PMID) into a JS
  // number by default — normalized back to string in extractPmid, since
  // record.sourceId (from esummary) is always a string and a Map lookup
  // needs matching key types.
  "#text"?: string | number;
  "@_Label"?: string;
}

type PubmedAbstractText = string | PubmedTextNode;

interface MeshHeadingNode {
  DescriptorName?: string | PubmedTextNode;
}

interface PubmedArticle {
  MedlineCitation?: {
    PMID?: string | PubmedTextNode;
    Article?: {
      Abstract?: {
        AbstractText?: PubmedAbstractText[];
      };
    };
    MeshHeadingList?: {
      MeshHeading?: MeshHeadingNode[];
    };
  };
}

interface PubmedArticleSetResponse {
  PubmedArticleSet?: {
    PubmedArticle?: PubmedArticle[];
  };
}

function extractPmid(pmid: string | PubmedTextNode | undefined): string | null {
  if (typeof pmid === "string") return pmid;
  const text = pmid?.["#text"];
  return text !== undefined ? String(text) : null;
}

/** Structured abstracts (RCTs, systematic reviews) carry a Label per paragraph — kept as a prefix so the sections stay legible, not discarded. */
function extractAbstractText(parts: PubmedAbstractText[] | undefined): string | null {
  if (!parts || parts.length === 0) {
    return null;
  }
  const texts = parts
    .map((part) => {
      if (typeof part === "string") return part;
      const text = part["#text"];
      if (!text) return null;
      return part["@_Label"] ? `${part["@_Label"]}: ${text}` : String(text);
    })
    .filter((text): text is string => Boolean(text));
  return texts.length > 0 ? texts.join(" ") : null;
}

/** DescriptorName's text content is the MeSH term itself — see mesh-geography.ts, which reads these for the study-region filter (decision #6). */
function extractMeshHeadings(headings: MeshHeadingNode[] | undefined): string[] | undefined {
  if (!headings || headings.length === 0) {
    return undefined;
  }
  const terms = headings
    .map((heading) => {
      const name = heading.DescriptorName;
      if (typeof name === "string") return name;
      const text = name?.["#text"];
      return text !== undefined ? String(text) : null;
    })
    .filter((term): term is string => Boolean(term));
  return terms.length > 0 ? terms : undefined;
}

interface EfetchEnrichment {
  abstract: string | null;
  meshHeadings: string[] | undefined;
}

/**
 * Best-effort enrichment, not a hard requirement (docs/10: "Resilience") —
 * esearch+esummary already produced valid metadata-only records by the time
 * this runs. Any failure here (efetch down, malformed XML) degrades silently
 * to an empty map rather than failing the whole search: callers just keep
 * the metadata_only records they already had instead of losing NCBI
 * entirely over a missing abstract (or MeSH headings).
 */
async function fetchEfetchEnrichment(ids: string[]): Promise<Map<string, EfetchEnrichment>> {
  const enrichment = new Map<string, EfetchEnrichment>();
  try {
    const xml = await fetchText(buildEfetchUrl(ids), { source: "ncbi_pubmed" });
    const parsed = efetchXmlParser.parse(xml) as PubmedArticleSetResponse;
    for (const article of parsed.PubmedArticleSet?.PubmedArticle ?? []) {
      const pmid = extractPmid(article.MedlineCitation?.PMID);
      if (!pmid) continue;
      const abstract = extractAbstractText(article.MedlineCitation?.Article?.Abstract?.AbstractText);
      const meshHeadings = extractMeshHeadings(article.MedlineCitation?.MeshHeadingList?.MeshHeading);
      if (abstract || meshHeadings) {
        enrichment.set(pmid, { abstract, meshHeadings });
      }
    }
  } catch {
    return new Map();
  }
  return enrichment;
}

const BASE_URL = () => serverEnv.NCBI_EUTILS_BASE_URL;

function commonParams(url: URL): void {
  url.searchParams.set("tool", serverEnv.NCBI_TOOL);
  if (serverEnv.NCBI_EMAIL) {
    url.searchParams.set("email", serverEnv.NCBI_EMAIL);
  }
  if (serverEnv.NCBI_API_KEY) {
    url.searchParams.set("api_key", serverEnv.NCBI_API_KEY);
  }
}

/**
 * PubMed's Automatic Term Mapping treats a bare space-separated phrase
 * loosely — confirmed live (2026-07-28, OPEN_RISKS.md #2): a query for
 * "creatine muscle growth" returned results about heart failure and
 * unrelated muscle physiology, none mentioning creatine at all. Explicit
 * `AND` between every term forces a strict intersection instead, per
 * NCBI's own documented search syntax (https://www.ncbi.nlm.nih.gov/books/NBK25501/).
 */
/**
 * Live-verified 2026-12-19 (docs/LAUNCH_V2_READINESS.md): query-translation.ts's
 * tokenize() strips hyphens before splitting, so "omega-3" arrives here as
 * two separate tokens, "omega" and "3" — and ANDing a bare 1-2 digit
 * fragment in with real search terms reliably zeroes out PubMed's whole
 * result set (confirmed directly against the E-utilities API: "omega AND
 * risk AND heart AND attack" → 31 hits, adding "AND 3" → 0 hits). A bare
 * short digit never carries search meaning on its own here, so it's
 * dropped before the strict AND-join — unless that would empty the term
 * list entirely, in which case the original tokens are kept rather than
 * sending PubMed an empty query.
 */
function isBareShortDigit(term: string): boolean {
  return /^\d{1,2}$/.test(term);
}

function buildPubmedTerm(query: string): string {
  const terms = query.split(/\s+/).filter(Boolean);
  const meaningfulTerms = terms.filter((term) => !isBareShortDigit(term));
  const effectiveTerms = meaningfulTerms.length > 0 ? meaningfulTerms : terms;
  return effectiveTerms.length > 1 ? effectiveTerms.join(" AND ") : effectiveTerms[0];
}

function buildEsearchUrl(params: SourceSearchParams): string {
  const url = new URL(`${BASE_URL()}/esearch.fcgi`);
  url.searchParams.set("db", "pubmed");
  url.searchParams.set("term", buildPubmedTerm(params.query));
  url.searchParams.set("retmode", "json");
  url.searchParams.set("retmax", String(params.limit ?? 15));
  commonParams(url);
  return url.toString();
}

function buildEsummaryUrl(ids: string[]): string {
  const url = new URL(`${BASE_URL()}/esummary.fcgi`);
  url.searchParams.set("db", "pubmed");
  url.searchParams.set("id", ids.join(","));
  url.searchParams.set("retmode", "json");
  commonParams(url);
  return url.toString();
}

function buildEfetchUrl(ids: string[]): string {
  const url = new URL(`${BASE_URL()}/efetch.fcgi`);
  url.searchParams.set("db", "pubmed");
  url.searchParams.set("id", ids.join(","));
  url.searchParams.set("retmode", "xml");
  url.searchParams.set("rettype", "abstract");
  commonParams(url);
  return url.toString();
}

export const ncbiAdapter: SourceAdapter = {
  capabilities: {
    id: "ncbi_pubmed",
    name: "NCBI PubMed (E-utilities)",
    domainCoverage: "biomedical",
    requiresApiKey: false,
  },

  async search(params: SourceSearchParams): Promise<NormalizedRecord[]> {
    const fetchedAt = new Date().toISOString();

    const esearchData = (await fetchJson(buildEsearchUrl(params), {
      source: "ncbi_pubmed",
    })) as EsearchResponse;
    const ids = esearchData.esearchresult?.idlist ?? [];
    if (ids.length === 0) {
      return [];
    }

    const esummaryData = (await fetchJson(buildEsummaryUrl(ids), {
      source: "ncbi_pubmed",
    })) as EsummaryResponse;

    const records = ids
      .map((id) => esummaryData.result?.[id])
      .filter((doc): doc is EsummaryDocSummary => Boolean(doc) && !Array.isArray(doc))
      .map((doc) => toNormalizedRecord(doc, fetchedAt));

    const enrichment = await fetchEfetchEnrichment(ids);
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
      await fetchJson(buildEsearchUrl({ query: "science", limit: 1 }), {
        source: "ncbi_pubmed",
        maxRetries: STATUS_CHECK_MAX_RETRIES,
        timeoutMs: STATUS_CHECK_TIMEOUT_MS,
      });
      return { source: "ncbi_pubmed", ok: true, checkedAt };
    } catch (error) {
      return {
        source: "ncbi_pubmed",
        ok: false,
        checkedAt,
        error: error instanceof Error ? error.message : "unknown error",
      };
    }
  },
};
