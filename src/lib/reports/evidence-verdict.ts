import type { PremiumReportData, PremiumStudyProfile } from "./premium-report";
import type { ConfidenceLabel } from "@/lib/eligibility/teaser";
import type { ClaimVerificationItem } from "@/lib/ai/claim-verification";

/**
 * LAUNCH_V2_PLAN.md PKG-3 / the LAUNCH V2.0 directive's Report V2.0
 * Abschnitt 1 ("Evidence Verdict"): a single, immediately visible verdict
 * using exactly this fixed vocabulary — never a free-text headline, so the
 * wording can be reviewed once (e.g. "not_convincing" must never be
 * presented as "disproven") instead of re-checked in every report.
 */
export const EVIDENCE_VERDICTS = [
  "mostly_supported",
  "partially_supported",
  "contradictory",
  "not_convincing",
  "insufficient_evidence",
] as const;

export type EvidenceVerdict = (typeof EVIDENCE_VERDICTS)[number];

/**
 * Deliberately conservative: "mostly_supported" is only reached when every
 * claim has an *independent* classification (claimVerifications is the
 * control layer from claim-verification.ts, not the synthesis's own
 * opinion of itself — docs/EVIDENCE_QUALITY_V2.md) backing it with no
 * contradiction, partial support, or inconclusive result among them. When
 * that independent pass hasn't run (claimVerifications is null — AI
 * disabled or failed), this falls back to the structural confidence
 * signal only and never claims more than "partially_supported": a report
 * the model can't claim-verify must not get more confident narrative
 * confirmation than before.
 */
export function deriveEvidenceVerdict(report: PremiumReportData): EvidenceVerdict {
  if (report.confidenceLabel === "not_assessed") {
    return "insufficient_evidence";
  }

  const claims = report.claimVerifications;
  if (!claims || claims.length === 0) {
    return fallbackVerdictFromConfidence(report.confidenceLabel);
  }

  const counts = {
    supported: 0,
    partially_supported: 0,
    contradicted: 0,
    inconclusive: 0,
  };
  for (const claim of claims) {
    counts[claim.classification] += 1;
  }

  if (counts.contradicted > 0 && counts.supported > 0) {
    return "contradictory";
  }
  if (counts.inconclusive === claims.length) {
    return "insufficient_evidence";
  }
  if (counts.contradicted > 0 && counts.supported === 0) {
    return "not_convincing";
  }
  if (counts.supported === claims.length) {
    return "mostly_supported";
  }
  return "partially_supported";
}

function fallbackVerdictFromConfidence(confidenceLabel: ConfidenceLabel): EvidenceVerdict {
  if (confidenceLabel === "very_uncertain") {
    return "insufficient_evidence";
  }
  // "higher"/"moderate"/"limited" without claim-level verification: never
  // escalate to "mostly_supported" on structural signals alone.
  return "partially_supported";
}

export interface EvidenceForAgainst {
  supporting: PremiumStudyProfile[];
  contradicting: PremiumStudyProfile[];
  neutralOrUnclassified: PremiumStudyProfile[];
}

/**
 * Shared by buildEvidenceForAgainst and classifyComparisonRows: both need
 * the same supporting/contradicting study-id sets from claimVerifications,
 * just applied to different arrays (profiles vs. comparison rows) that are
 * built from the same detailedRecords in the same order (premium-report.ts).
 * Keyed by the "S1", "S2", … positional token report-enrichment.ts assigns
 * as studyId when calling verifyClaims() — never by citation text, which an
 * LLM tool-use response cannot be relied on to reproduce byte-for-byte (see
 * claim-verification.ts's ClaimVerificationStudyInput doc comment).
 */
function classifyStudyIds(
  claimVerifications: ClaimVerificationItem[],
): { supportingIds: Set<string>; contradictingIds: Set<string> } {
  const supportingIds = new Set<string>();
  const contradictingIds = new Set<string>();
  for (const claim of claimVerifications) {
    const target =
      claim.classification === "contradicted"
        ? contradictingIds
        : claim.classification === "supported" || claim.classification === "partially_supported"
          ? supportingIds
          : null;
    if (!target) continue;
    for (const studyId of claim.supportingStudyIds) {
      target.add(studyId);
    }
  }
  return { supportingIds, contradictingIds };
}

/**
 * Groups included studies by the independent verification pass's
 * classification of the claims they back — not by raw inclusion. Returns
 * null (never an empty-but-present result) when claimVerifications hasn't
 * run, so the UI can render an honest "not automatically checked" state
 * instead of an empty "no evidence either way" one.
 */
export function buildEvidenceForAgainst(report: PremiumReportData): EvidenceForAgainst | null {
  if (!report.claimVerifications || report.claimVerifications.length === 0) {
    return null;
  }

  const { supportingIds, contradictingIds } = classifyStudyIds(report.claimVerifications);

  // report.profiles' order is never changed between the verifyClaims() call
  // and this one, so positional indexing here stays in sync with it.
  const profilesById = new Map(report.profiles.map((profile, index) => [`S${index + 1}`, profile]));
  const toProfiles = (ids: Set<string>) =>
    Array.from(ids)
      .map((id) => profilesById.get(id))
      .filter((profile): profile is PremiumStudyProfile => profile !== undefined);

  const supporting = toProfiles(supportingIds);
  const contradicting = toProfiles(contradictingIds);
  const classified = new Set([...supportingIds, ...contradictingIds]);
  const neutralOrUnclassified = report.profiles.filter(
    (_profile, index) => !classified.has(`S${index + 1}`),
  );

  return { supporting, contradicting, neutralOrUnclassified };
}

export type RowEvidenceClassification = "supporting" | "contradicting" | "unclassified";

/**
 * Per-row classification for the Studienvergleich table (report.comparison),
 * aligned by index to the same "S1", "S2", … tokens as buildEvidenceForAgainst
 * — comparison and profiles are both detailedRecords.map(...) in the same
 * order (premium-report.ts), so positional indexing stays in sync between
 * the two. Returns null when claimVerifications hasn't run at all, so the
 * UI can render "not automatically checked" rather than implying a neutral
 * judgment that was never made.
 */
export function classifyComparisonRows(report: PremiumReportData): RowEvidenceClassification[] | null {
  if (!report.claimVerifications || report.claimVerifications.length === 0) {
    return null;
  }

  const { supportingIds, contradictingIds } = classifyStudyIds(report.claimVerifications);

  return report.comparison.map((_row, index) => {
    const id = `S${index + 1}`;
    if (contradictingIds.has(id)) return "contradicting";
    if (supportingIds.has(id)) return "supporting";
    return "unclassified";
  });
}

export interface ContradictionExplanation {
  /** Whether both a supporting and a contradicting study exist at all — without this, there is nothing to explain. */
  hasDisagreement: boolean;
  /** True only when at least one concrete, literal (never inferred/guessed) factor below was found. */
  determinable: boolean;
  populationDiffers: boolean;
  interventionDiffers: boolean;
}

function distinctNonNull(values: Array<string | null>): Set<string> {
  return new Set(values.filter((value): value is string => value !== null));
}

function setsEqual(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const value of a) {
    if (!b.has(value)) return false;
  }
  return true;
}

/**
 * Best-effort, literal-only comparison (LAUNCH V2.0 Abschnitt 4: "warum
 * widersprechen sich Ergebnisse" — population/intervention if
 * determinable, else an explicit "cannot be reliably determined"
 * sentence). Never infers a reason beyond directly comparing the already-
 * extracted population/intervention text between the two groups — no new
 * AI call, no invented explanation.
 */
export function explainContradiction(forAgainst: EvidenceForAgainst): ContradictionExplanation {
  const hasDisagreement = forAgainst.supporting.length > 0 && forAgainst.contradicting.length > 0;
  if (!hasDisagreement) {
    return { hasDisagreement: false, determinable: false, populationDiffers: false, interventionDiffers: false };
  }

  const supportingPopulations = distinctNonNull(forAgainst.supporting.map((s) => s.population));
  const contradictingPopulations = distinctNonNull(forAgainst.contradicting.map((s) => s.population));
  const populationDiffers =
    supportingPopulations.size > 0 &&
    contradictingPopulations.size > 0 &&
    !setsEqual(supportingPopulations, contradictingPopulations);

  const supportingInterventions = distinctNonNull(forAgainst.supporting.map((s) => s.intervention));
  const contradictingInterventions = distinctNonNull(forAgainst.contradicting.map((s) => s.intervention));
  const interventionDiffers =
    supportingInterventions.size > 0 &&
    contradictingInterventions.size > 0 &&
    !setsEqual(supportingInterventions, contradictingInterventions);

  return {
    hasDisagreement: true,
    determinable: populationDiffers || interventionDiffers,
    populationDiffers,
    interventionDiffers,
  };
}

export interface SynthesisConfidenceRadar {
  /** Agreement rate among classifiable (supported/partially_supported/contradicted) claims — direction-agnostic: all-supporting and all-contradicting both score 1.0, since "consistency" means the claims agree with each other, not that they agree in a particular direction. */
  consistency: number;
  /** Share of included study profiles with a non-null extracted population. A real, honest 0 when AI extraction never ran (no population was ever extracted) — never "unavailable" in that case, since the measurement itself (did we extract one?) is always well-defined. */
  populationCoverage: number;
  /** includedCount relative to the same 8-study bar teaser.ts's deriveConfidenceLabel already uses for "higher" confidence — reused rather than inventing a new threshold. Uses includedCount, not resultBearingCount specifically, to avoid a new report field; the two rarely diverge among already-screened, included records. */
  evidenceBreadth: number;
}

/** Same bar as teaser.ts's deriveConfidenceLabel "higher" threshold (>= 8 result-bearing studies) — reused here for evidenceBreadth's 0-1 normalization. */
const EVIDENCE_BREADTH_FULL_SCORE_THRESHOLD = 8;

/**
 * "Evidenzsicherheit erklärt" radar chart (premium-report Phase 3,
 * docs/assets/premium_report_visual_reference/07_SYNTHESIS_CONFIDENCE.png).
 * Deliberately only 3 of the reference mockup's 4 axes: "Wirksamkeit"
 * (effect size/magnitude) has no real signal anywhere in this pipeline —
 * `effectEstimate` is declared in premium-report.ts's type but never
 * populated, even with AI extraction — so it was dropped rather than
 * fabricated (Erwin, 2026-12-22). "Übertragbarkeit" was renamed to
 * "Populationsabdeckung" for the same reason: there is no extracted target
 * population from the question itself (query interpretation doesn't exist
 * yet) to compare included studies' populations against, so true
 * transferability/external validity isn't assessable — only whether a
 * population was extracted at all, a plain completeness metric.
 *
 * Returns null — never a chart with a fabricated or misleadingly-neutral
 * axis — when claimVerifications never ran (no independent classification
 * pass to derive consistency from) or produced nothing classifiable (every
 * claim inconclusive), or when there are no included study profiles at
 * all. The view layer renders an honest "not enough data" note instead of
 * the chart in that case.
 */
export function buildSynthesisConfidenceRadar(report: PremiumReportData): SynthesisConfidenceRadar | null {
  if (!report.claimVerifications || report.claimVerifications.length === 0) {
    return null;
  }
  if (report.profiles.length === 0) {
    return null;
  }

  const counts = { supported: 0, partially_supported: 0, contradicted: 0, inconclusive: 0 };
  for (const claim of report.claimVerifications) {
    counts[claim.classification] += 1;
  }
  const classifiable = counts.supported + counts.partially_supported + counts.contradicted;
  if (classifiable === 0) {
    return null;
  }
  const agreeing = Math.max(counts.supported + counts.partially_supported, counts.contradicted);
  const consistency = agreeing / classifiable;

  const withPopulation = report.profiles.filter((profile) => profile.population !== null).length;
  const populationCoverage = withPopulation / report.profiles.length;

  const evidenceBreadth = Math.min(report.includedCount / EVIDENCE_BREADTH_FULL_SCORE_THRESHOLD, 1);

  return { consistency, populationCoverage, evidenceBreadth };
}
