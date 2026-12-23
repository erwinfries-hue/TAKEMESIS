import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { EvidencePassportData } from "@/lib/eligibility/evidence-passport";
import {
  AnalysisBasisIcon,
  ConfidenceIcon,
  ConsistencyIcon,
  IntegrityIcon,
  RecencyIcon,
  SourceCoverageIcon,
  StudyDesignIcon,
  TransferabilityIcon,
} from "@/components/icons/evidence-passport-icons";
import { MetricLabel } from "@/components/metric-label";

/**
 * Standardized, multi-dimension "Evidenz-Profil" card — a recognizable trust
 * format shown identically in the free teaser (compact) and the paid report
 * (full), so the same dimensions are learnable across every search rather
 * than being scattered one-off stats. "compact" shows only what's cheap to
 * scan pre-purchase; "full" adds the paid-only dimensions plus consistency
 * and transferability, shown as an explicit "not reported" when neither this
 * pipeline's structural signals nor the AI-based claim verification have run
 * yet — never invented. When they *have* run, Phase 3's confidence radar
 * (SynthesisConfidenceRadarChart, further down the same full report) already
 * computes these same two concepts (as "Konsistenz"/"Populationsabdeckung")
 * with real percentages: this card must not keep claiming "not reported" in
 * that case, or the same report contradicts itself on the same page. Final-
 * Launch-Audit finding, 2026-12-23: caller passes confidenceRadarAvailable.
 */
export function EvidencePassport({
  dict,
  passport,
  variant = "compact",
  headingLevel = "h3",
  confidenceRadarAvailable = false,
}: {
  dict: Dictionary;
  passport: EvidencePassportData;
  variant?: "compact" | "full";
  /** "h2" when this card is its own top-level report section (no separate page heading above it); "h3" (default) when nested under a page heading, as in the free teaser. */
  headingLevel?: "h2" | "h3";
  /** True once buildSynthesisConfidenceRadar(report) returned non-null for this report — i.e. the radar chart further down already shows real consistency/population-coverage numbers, so this card should point there instead of saying "not reported". Ignored for variant "compact" (it never renders these two fields). */
  confidenceRadarAvailable?: boolean;
}) {
  const p = dict.evidencePassport;
  const Heading = headingLevel;

  const studyDesignValue = passport.studyTypeDistribution
    .map((entry) => `${entry.count}× ${dict.publicationTypeLabels[entry.type]}`)
    .join(", ");

  const sourceCoverageValue = p.sourceCoverageValue
    .replace("{searched}", String(passport.sourcesSearchedCount))
    .replace("{total}", String(passport.sourcesTotalCount));

  return (
    <div className="rounded-xl border border-brand-neutral-200 bg-white p-5">
      <Heading className="font-semibold text-brand-navy-900">{p.heading}</Heading>
      <p className="mt-1 text-xs text-brand-neutral-600">{p.intro}</p>
      <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <MetricLabel Icon={ConfidenceIcon}>{p.confidenceLabel}</MetricLabel>
          <dd className="font-medium text-brand-navy-900">
            {dict.confidenceLabels[passport.confidenceLabel]}
          </dd>
        </div>
        <div>
          <MetricLabel Icon={StudyDesignIcon}>{p.studyDesignLabel}</MetricLabel>
          <dd className="font-medium text-brand-navy-900">{studyDesignValue}</dd>
        </div>
        <div>
          <MetricLabel Icon={SourceCoverageIcon}>{p.sourceCoverageLabel}</MetricLabel>
          <dd className="font-medium text-brand-navy-900">{sourceCoverageValue}</dd>
        </div>

        {variant === "full" && (
          <>
            <div>
              <MetricLabel Icon={AnalysisBasisIcon}>{p.analysisBasisLabel}</MetricLabel>
              <dd className="font-medium text-brand-navy-900">
                {passport.analysisBasisDistribution
                  .map((entry) => `${entry.count}× ${dict.dataCompletenessLabels[entry.level]}`)
                  .join(", ")}
              </dd>
            </div>
            <div>
              <MetricLabel Icon={RecencyIcon}>{p.recencyLabel}</MetricLabel>
              <dd className="font-medium text-brand-navy-900">
                {passport.publicationYearRange.earliest !== null &&
                passport.publicationYearRange.latest !== null
                  ? p.recencyValue
                      .replace("{earliest}", String(passport.publicationYearRange.earliest))
                      .replace("{latest}", String(passport.publicationYearRange.latest))
                  : p.recencyNotAvailable}
              </dd>
            </div>
            <div>
              <MetricLabel Icon={IntegrityIcon}>{p.integrityLabel}</MetricLabel>
              <dd className="font-medium text-brand-navy-900">
                {passport.correctedStudyCount === 0
                  ? p.integrityClean
                  : p.integrityHasCorrections
                      .replace("{count}", String(passport.correctedStudyCount))
                      .replace("{total}", String(passport.includedCount))}
              </dd>
              {passport.unknownIntegrityCount > 0 && (
                <dd className="mt-1 text-xs text-brand-neutral-600">
                  {p.integrityUnknownNote
                    .replace("{count}", String(passport.unknownIntegrityCount))
                    .replace("{total}", String(passport.includedCount))}
                </dd>
              )}
            </div>
            <div>
              <MetricLabel Icon={ConsistencyIcon}>{p.consistencyLabel}</MetricLabel>
              <dd className="text-sm text-brand-neutral-600">
                {confidenceRadarAvailable ? p.seeConfidenceRadarNote : p.notReportedNote}
              </dd>
            </div>
            <div>
              <MetricLabel Icon={TransferabilityIcon}>{p.transferabilityLabel}</MetricLabel>
              <dd className="text-sm text-brand-neutral-600">
                {confidenceRadarAvailable ? p.seeConfidenceRadarNote : p.notReportedNote}
              </dd>
            </div>
          </>
        )}
      </dl>
    </div>
  );
}
