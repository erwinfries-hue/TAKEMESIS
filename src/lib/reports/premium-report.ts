import type { Locale } from "@/lib/i18n/config";
import type {
  DataCompleteness,
  NormalizedRecord,
  PublicationType,
  SourceId,
} from "@/lib/source-adapters/types";
import type { SearchRunResult } from "@/lib/search/run-search";
import { deriveStudySubject, type StudySubject } from "@/lib/search/study-subject";
import type { EligibilityAssessment } from "@/lib/eligibility/eligibility";
import { deriveConfidenceLabel, type ConfidenceLabel } from "@/lib/eligibility/teaser";
import { buildEvidencePassport, type EvidencePassportData } from "@/lib/eligibility/evidence-passport";
import type { ClaimVerificationItem } from "@/lib/ai/claim-verification";

export const PREMIUM_REPORT_VERSION = "premium-v1";

/**
 * Structured data for all 9 sections of 06_PREMIUM_REPORT_SPECIFICATION.md.
 * Deliberately holds no baked prose — like TeaserData, display copy comes
 * from the i18n dictionaries in the view layer, this only holds facts.
 *
 * Fields set to `null` are not a bug: they are content that genuinely
 * requires AI-based extraction/synthesis (docs/01: "query interpretation,
 * structured extraction, clustering/comparison, plain-language synthesis"),
 * which isn't available yet (no ANTHROPIC_API_KEY provisioned). Per the
 * evidence-integrity rules, unknown stays null and is displayed as "Nicht
 * angegeben" / "Not reported" — never guessed or invented.
 */
export interface PremiumReportData {
  originalQuestion: string;
  interpretedQuestion: string | null;
  locale: Locale;
  reportVersion: string;
  reportDate: string;
  searchDate: string;
  sourcesSearched: SourceId[];
  sourcesUnavailable: SourceId[];
  candidateCount: number;
  duplicatesRemoved: number;
  includedCount: number;
  studyTypeDistribution: Array<{ type: PublicationType; count: number }>;
  publicationYearRange: { earliest: number | null; latest: number | null };
  confidenceLabel: ConfidenceLabel;
  /** Standardized "Evidenz-Profil" summary (see evidence-passport.ts) — persisted here so /report/[token] can render it from the stored finalPayload without re-running the search. */
  evidencePassport: EvidencePassportData;
  /** 5-7 key findings — always null until AI-based synthesis exists; never fabricated. */
  keyFindings: string[] | null;
  /**
   * Claim-to-source verification (docs/LAUNCH_V2_PLAN.md PKG-1 / docs/EVIDENCE_QUALITY_V2.md)
   * — one entry per keyFindings statement, or null when the verification
   * pass didn't run (disabled, or AI unavailable/failed). Null here must
   * render as "not automatically checked", never as a passed check.
   */
  claimVerifications: ClaimVerificationItem[] | null;
  comparison: PremiumComparisonRow[];
  profiles: PremiumStudyProfile[];
  /**
   * True once enrichPremiumReportWithAi got past its config check and genuinely
   * attempted a synthesis call — regardless of whether that call then
   * succeeded. Distinct from synthesisAvailable: a malformed AI response or a
   * thrown API error both leave synthesisAvailable false, but this still
   * needs to read true so the UI can tell "AI never configured" apart from
   * "AI configured and tried, but this attempt failed" (PendingAiNotice must
   * not blame a missing API key for the latter — Final-Launch-Audit finding,
   * 2026-12-23: a real paid report with 36 included studies hit exactly this).
   */
  aiSynthesisAttempted: boolean;
  synthesisAvailable: boolean;
  /** The actual synthesis prose — null until AI-based synthesis exists; never fabricated. */
  synthesisText: string | null;
  practicalInterpretationAvailable: boolean;
  /** The actual practical-interpretation prose — null until AI-based synthesis exists; never fabricated. */
  practicalInterpretationText: string | null;
  sources: PremiumSourceEntry[];
}

export interface PremiumComparisonRow {
  citation: string;
  year: number | null;
  design: PublicationType;
  dataCompleteness: DataCompleteness;
  /** Same non-AI signal as PremiumStudyProfile.studySubject — see its doc comment (L-10/BUG-04). */
  studySubject: StudySubject;
  sourceUrl: string | null;
  outcome: string | null;
  effectEstimate: string | null;
  keyFinding: string | null;
  limitations: string | null;
}

export interface PremiumStudyProfile {
  citation: string;
  design: PublicationType;
  source: SourceId;
  sourceUrl: string | null;
  doi: string | null;
  dataCompleteness: DataCompleteness;
  /**
   * Final-Launch-Audit L-10/BUG-04: a non-AI, structural signal (see
   * study-subject.ts) that persists through enrichPremiumReportWithAi
   * unchanged (nothing there touches this field), so a reader can tell an
   * animal study from human evidence even when AI enrichment never ran.
   */
  studySubject: StudySubject;
  population: string | null;
  intervention: string | null;
  outcome: string | null;
  result: string | null;
  uncertainty: string | null;
  limitations: string | null;
  fundingConflicts: string | null;
}

export interface PremiumSourceEntry {
  citation: string;
  doi: string | null;
  sourceUrl: string | null;
  source: SourceId;
  /** Same non-AI signal as PremiumStudyProfile.studySubject — see its doc comment (L-10/BUG-04). */
  studySubject: StudySubject;
  /** Structured fields for citation export (BibTeX/RIS) — same underlying data as `citation`, just not pre-joined into prose. */
  authors: string[];
  year: number | null;
  title: string | null;
  venue: string | null;
}

const NOT_REPORTED: Record<Locale, string> = {
  de: "nicht angegeben",
  en: "not reported",
  fr: "non indiqué",
};

const TITLE_NOT_REPORTED: Record<Locale, string> = {
  de: "Titel nicht angegeben",
  en: "Title not reported",
  fr: "Titre non indiqué",
};

function buildCitation(record: NormalizedRecord, locale: Locale): string {
  const notReported = NOT_REPORTED[locale];
  const authors = record.authors.length > 0 ? record.authors.join(", ") : notReported;
  const year = record.year ? `(${record.year})` : `(${notReported})`;
  const title = record.title ?? TITLE_NOT_REPORTED[locale];
  const venue = record.venue ? ` ${record.venue}.` : "";
  return `${authors} ${year}. ${title}.${venue}`;
}

function studyTypeDistribution(
  records: NormalizedRecord[],
): Array<{ type: PublicationType; count: number }> {
  const counts = new Map<PublicationType, number>();
  for (const record of records) {
    counts.set(record.publicationType, (counts.get(record.publicationType) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count);
}

function publicationYearRange(records: NormalizedRecord[]): {
  earliest: number | null;
  latest: number | null;
} {
  const years = records.map((r) => r.year).filter((y): y is number => y !== null);
  if (years.length === 0) {
    return { earliest: null, latest: null };
  }
  return { earliest: Math.min(...years), latest: Math.max(...years) };
}

export interface BuildPremiumReportParams {
  searchResult: SearchRunResult;
  eligibility: EligibilityAssessment;
  locale: Locale;
  reportDate?: string;
  reportVersion?: string;
}

export function buildPremiumReportData(params: BuildPremiumReportParams): PremiumReportData {
  const { searchResult, eligibility, locale } = params;
  const includedRecords = searchResult.rankedIncluded.map((s) => s.deduped.record);
  const detailedRecords = searchResult.detailed.map((s) => s.deduped.record);

  return {
    originalQuestion: searchResult.query,
    // No AI-based query interpretation exists yet (Phase 3 is rule-based
    // classification only) — honestly null rather than echoing the raw
    // question back as if it were a distinct interpretation.
    interpretedQuestion: null,
    locale,
    reportVersion: params.reportVersion ?? PREMIUM_REPORT_VERSION,
    reportDate: params.reportDate ?? new Date().toISOString(),
    searchDate: searchResult.searchDate,
    sourcesSearched: searchResult.perSource.filter((s) => s.ok).map((s) => s.source),
    sourcesUnavailable: searchResult.perSource.filter((s) => !s.ok).map((s) => s.source),
    candidateCount: searchResult.candidateCount,
    duplicatesRemoved: searchResult.duplicatesRemoved,
    includedCount: searchResult.includedCount,
    studyTypeDistribution: studyTypeDistribution(includedRecords),
    publicationYearRange: publicationYearRange(includedRecords),
    confidenceLabel: deriveConfidenceLabel(eligibility),
    evidencePassport: buildEvidencePassport(searchResult, eligibility),
    keyFindings: null,
    claimVerifications: null,
    comparison: detailedRecords.map((record) => ({
      citation: buildCitation(record, locale),
      year: record.year,
      design: record.publicationType,
      dataCompleteness: record.dataCompleteness,
      studySubject: deriveStudySubject(record),
      sourceUrl: record.sourceUrl,
      outcome: null,
      effectEstimate: null,
      keyFinding: null,
      limitations: null,
    })),
    profiles: detailedRecords.map((record) => ({
      citation: buildCitation(record, locale),
      design: record.publicationType,
      source: record.source,
      sourceUrl: record.sourceUrl,
      doi: record.doi,
      dataCompleteness: record.dataCompleteness,
      studySubject: deriveStudySubject(record),
      population: null,
      intervention: null,
      outcome: null,
      result: null,
      uncertainty: null,
      limitations: null,
      fundingConflicts: null,
    })),
    aiSynthesisAttempted: false,
    synthesisAvailable: false,
    synthesisText: null,
    practicalInterpretationAvailable: false,
    practicalInterpretationText: null,
    sources: includedRecords.map((record) => ({
      citation: buildCitation(record, locale),
      doi: record.doi,
      sourceUrl: record.sourceUrl,
      source: record.source,
      studySubject: deriveStudySubject(record),
      authors: record.authors,
      year: record.year,
      title: record.title,
      venue: record.venue,
    })),
  };
}
