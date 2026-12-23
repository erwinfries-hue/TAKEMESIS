import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { PremiumReportData } from "@/lib/reports/premium-report";
import { INTL_DATE_LOCALE } from "@/lib/i18n/date-locale";
import { ConfidenceGauge } from "@/components/confidence-gauge";
import { EvidencePassport } from "@/components/evidence-passport";
import { PendingAiNotice } from "./pending-ai-notice";
import { PrintCoverPage } from "./print-cover-page";
import { EvidenceLandscapeSection } from "./evidence-landscape-section";
import { StudyComparisonMatrix } from "./study-comparison-matrix";
import { StudyProfileCard } from "./study-profile-card";
import { SourceAppendix } from "./source-appendix";
import { PrintButton } from "./print-button";
import { orNotReported } from "./format";
import { GlossaryTerm } from "@/components/glossary-term";
import { CitationExportButtons } from "./citation-export-buttons";
import { ReadAloudButton } from "./read-aloud-button";
import { ReportChatWidget } from "./report-chat-widget";
import { serverEnv } from "@/lib/env/server";
import { EvidenceVerdictSection } from "./evidence-verdict-section";
import { SOURCE_DISPLAY_NAMES } from "@/lib/source-adapters/types";
import { EvidenceForAgainstSection } from "./evidence-for-against-section";
import { ContradictionSection } from "./contradiction-section";
import {
  buildEvidenceForAgainst,
  buildSynthesisConfidenceRadar,
  classifyComparisonRows,
  deriveEvidenceVerdict,
  explainContradiction,
} from "@/lib/reports/evidence-verdict";
import { SynthesisConfidenceRadarChart } from "./synthesis-confidence-radar";
import { MetricLabel } from "@/components/metric-label";
import { ConfidenceIcon, RecencyIcon } from "@/components/icons/evidence-passport-icons";
import { DuplicatesIcon, IncludedIcon, SearchHitsIcon, VersionTagIcon } from "@/components/icons/report-meta-icons";
import { BalanceScaleIcon, DivergingPathsIcon, LightbulbIcon } from "@/components/icons/section-heading-icons";
import { ReportHeroBanner } from "./report-hero-banner";
import { SectionHeading } from "./section-heading";

/** Card treatment on screen; collapses back to plain flowing content when printed (the print cover page + page-break rules already handle print layout). */
const SECTION_CARD =
  "rounded-xl border border-brand-neutral-200 bg-white p-6 shadow-sm print:rounded-none print:border-0 print:bg-transparent print:p-0 print:shadow-none";

const NAV_SECTIONS = [
  ["cover", "navCover"],
  ["verdict", "navVerdict"],
  ["passport", "navPassport"],
  ["forAgainst", "navForAgainst"],
  ["contradiction", "navContradiction"],
  ["interpretation", "navInterpretation"],
  ["scientificDetails", "navScientificDetails"],
] as const;

export function PremiumReportView({
  dict,
  report,
  token,
}: {
  dict: Dictionary;
  report: PremiumReportData;
  /**
   * The viewer's report token, for the follow-up chat widget (needs it to
   * call /api/report/[token]/chat — see report-chat-widget.tsx). Omitted
   * by callers with no real, persisted, purchasable report behind this
   * data (the public /example-report demo, the admin preview tool) — the
   * chat widget simply doesn't render for those, since there is no real
   * report for it to answer questions about.
   */
  token?: string;
}) {
  const p = dict.premiumReportPage;
  const notReported = p.notReported;
  const verdict = deriveEvidenceVerdict(report);
  const forAgainst = buildEvidenceForAgainst(report);
  const contradictionExplanation = forAgainst ? explainContradiction(forAgainst) : null;
  const comparisonClassifications = classifyComparisonRows(report);
  const confidenceRadar = buildSynthesisConfidenceRadar(report);

  return (
    <article className="flex w-full max-w-4xl flex-col gap-10 text-left print:max-w-none">
      <PrintCoverPage dict={dict} report={report} />
      <ReportHeroBanner dict={dict} question={report.originalQuestion} />
      <nav
        aria-label={p.coverHeading}
        className="sticky top-0 z-10 flex flex-wrap gap-x-4 gap-y-1 border-b border-brand-neutral-200 bg-brand-neutral-50 px-2 py-3 text-xs print:hidden"
      >
        {NAV_SECTIONS.map(([id, labelKey]) => (
          <a key={id} href={`#${id}`} className="text-brand-teal-700 hover:underline">
            {p[labelKey]}
          </a>
        ))}
        <PrintButton label={p.printCta} />
      </nav>

      {/* 1. Cover and Executive Summary — the eyebrow/label/question trio now lives in ReportHeroBanner above; this card continues straight into the structural metrics. */}
      <section id="cover" className={`scroll-mt-16 ${SECTION_CARD}`}>
        <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div>
            <MetricLabel Icon={RecencyIcon}>{p.reportDateLabel}</MetricLabel>
            <dd className="font-medium text-brand-navy-900">
              {new Date(report.reportDate).toLocaleDateString(
                INTL_DATE_LOCALE[report.locale],
              )}
            </dd>
          </div>
          <div>
            <MetricLabel Icon={VersionTagIcon}>{p.reportVersionLabel}</MetricLabel>
            <dd className="font-medium text-brand-navy-900">{report.reportVersion}</dd>
          </div>
          <div>
            <MetricLabel Icon={IncludedIcon}>{p.includedLabel}</MetricLabel>
            <dd className="font-medium text-brand-navy-900">{report.includedCount}</dd>
          </div>
          <div className="min-w-0 rounded-lg bg-brand-teal-100 p-2">
            <MetricLabel Icon={ConfidenceIcon}>{p.confidenceHeading}</MetricLabel>
            <dd>
              <ConfidenceGauge label={report.confidenceLabel} dict={dict} size="sm" />
            </dd>
          </div>
        </dl>

        <div className="mt-6 mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold text-brand-navy-900">{p.keyFindingsHeading}</h2>
          {report.keyFindings && (
            <ReadAloudButton
              dict={dict}
              locale={report.locale}
              text={report.keyFindings.join(". ")}
            />
          )}
        </div>
        {report.keyFindings ? (
          <ul className="list-disc pl-5 text-sm text-brand-neutral-600">
            {report.keyFindings.map((finding, index) => (
              <li key={index}>{finding}</li>
            ))}
          </ul>
        ) : (
          <PendingAiNotice
            dict={dict}
            noStudiesIncluded={report.includedCount === 0}
            synthesisFailed={report.includedCount > 0 && report.aiSynthesisAttempted}
          />
        )}
      </section>

      {/* Evidence Verdict — immediately visible, fixed vocabulary */}
      <section id="verdict" className={`scroll-mt-16 ${SECTION_CARD}`}>
        <SectionHeading icon={IncludedIcon} className="mb-3">{p.verdictHeading}</SectionHeading>
        <EvidenceVerdictSection dict={dict} verdict={verdict} />
      </section>

      {/* Evidence Passport — moved up from the old confidence section so it's prominent, not buried in detail */}
      <section id="passport" className="scroll-mt-16">
        <EvidencePassport
          dict={dict}
          passport={report.evidencePassport}
          variant="full"
          headingLevel="h2"
          confidenceRadarAvailable={confidenceRadar !== null}
        />
      </section>

      {/* Evidence for and against */}
      <section id="forAgainst" className={`scroll-mt-16 ${SECTION_CARD}`}>
        <SectionHeading icon={BalanceScaleIcon} className="mb-3">{p.evidenceForAgainstHeading}</SectionHeading>
        <EvidenceForAgainstSection dict={dict} forAgainst={forAgainst} />
      </section>

      {/* Why the results disagree */}
      <section id="contradiction" className={`scroll-mt-16 ${SECTION_CARD}`}>
        <SectionHeading icon={DivergingPathsIcon} className="mb-3">{p.contradictionHeading}</SectionHeading>
        <ContradictionSection dict={dict} explanation={contradictionExplanation} />
      </section>

      {/* Practical meaning — moved up from the end of the report, right after the verdict/evidence sections it explains the implications of */}
      <section id="interpretation" className={`scroll-mt-16 ${SECTION_CARD}`}>
        <SectionHeading icon={LightbulbIcon} className="mb-3">{p.interpretationHeading}</SectionHeading>
        {report.practicalInterpretationAvailable && report.practicalInterpretationText ? (
          <p className="text-sm text-brand-neutral-600">{report.practicalInterpretationText}</p>
        ) : (
          <PendingAiNotice dict={dict} variant="short" />
        )}
      </section>

      {/* Scientific details — everything from the original 06_PREMIUM_REPORT_SPECIFICATION.md depth, kept in full, grouped under one heading instead of each being an equal-weight top-level section */}
      <section id="scientificDetails" className={`scroll-mt-16 ${SECTION_CARD} flex flex-col gap-8`}>
        <SectionHeading icon={SearchHitsIcon}>{p.scientificDetailsHeading}</SectionHeading>

      {/* Question, Scope, Target Context, and Method */}
      <section id="scope" className="scroll-mt-16">
        <h3 className="mb-3 text-lg font-semibold text-brand-navy-900">{p.scopeMethodHeading}</h3>
        <p className="text-sm text-brand-neutral-600">{p.interpretedQuestionLabel}</p>
        <p className="mb-3 font-medium text-brand-navy-900">
          {orNotReported(report.interpretedQuestion, notReported)}
        </p>
        <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div>
            <MetricLabel Icon={RecencyIcon}>{p.searchDateLabel}</MetricLabel>
            <dd className="font-medium text-brand-navy-900">
              {new Date(report.searchDate).toLocaleDateString(
                INTL_DATE_LOCALE[report.locale],
              )}
            </dd>
          </div>
          <div>
            <MetricLabel Icon={SearchHitsIcon}>{p.candidateLabel}</MetricLabel>
            <dd className="font-medium text-brand-navy-900">{report.candidateCount}</dd>
          </div>
          <div>
            <MetricLabel Icon={DuplicatesIcon}>{p.duplicatesLabel}</MetricLabel>
            <dd className="font-medium text-brand-navy-900">{report.duplicatesRemoved}</dd>
          </div>
          <div>
            <MetricLabel Icon={IncludedIcon}>{p.includedLabel}</MetricLabel>
            <dd className="font-medium text-brand-navy-900">{report.includedCount}</dd>
          </div>
        </dl>
        <p className="mt-3 text-sm text-brand-neutral-600">
          {p.sourcesSearchedLabel}:{" "}
          {report.sourcesSearched.map((id) => SOURCE_DISPLAY_NAMES[id]).join(", ") || notReported}
        </p>
        {report.sourcesUnavailable.length > 0 && (
          <p className="mt-1 text-sm text-brand-warning-600">
            {p.sourcesUnavailableLabel}:{" "}
            {report.sourcesUnavailable.map((id) => SOURCE_DISPLAY_NAMES[id]).join(", ")}
          </p>
        )}
        <p className="mt-3 text-xs text-brand-neutral-600">{p.scopeOutOfScopeNote}</p>
      </section>

      {/* Evidence Landscape */}
      <section id="landscape" className="scroll-mt-16 border-t border-brand-neutral-200 pt-8">
        <h3 className="mb-3 text-lg font-semibold text-brand-navy-900">
          {p.evidenceLandscapeHeading}
        </h3>
        <EvidenceLandscapeSection dict={dict} report={report} />
      </section>

      {/* Study Comparison */}
      <section id="comparison" className="scroll-mt-16 border-t border-brand-neutral-200 pt-8">
        <h3 className="mb-3 text-lg font-semibold text-brand-navy-900">{p.comparisonHeading}</h3>
        <StudyComparisonMatrix dict={dict} rows={report.comparison} classifications={comparisonClassifications} />
      </section>

      {/* Detailed Study Profiles */}
      <section id="profiles" className="scroll-mt-16 border-t border-brand-neutral-200 pt-8 print:break-before-page">
        <h3 className="mb-3 text-lg font-semibold text-brand-navy-900">{p.profilesHeading}</h3>
        <div className="flex flex-col gap-3">
          {report.profiles.map((profile, index) => (
            <StudyProfileCard key={index} dict={dict} profile={profile} />
          ))}
        </div>
      </section>

      {/* Integrated Synthesis */}
      <section id="synthesis" className="scroll-mt-16 border-t border-brand-neutral-200 pt-8">
        <h3 className="mb-3 text-lg font-semibold text-brand-navy-900">{p.synthesisHeading}</h3>
        {report.synthesisAvailable && report.synthesisText ? (
          <p className="text-sm text-brand-neutral-600">{report.synthesisText}</p>
        ) : (
          <PendingAiNotice dict={dict} variant="short" />
        )}
      </section>

      {/* Evidence Confidence — the full Evidence Passport card now lives in
          its own top-level section above; this keeps only the gauge plus
          the glossary-linked heading as method-level detail. */}
      <section id="confidence" className="scroll-mt-16 border-t border-brand-neutral-200 pt-8">
        <h3 className="mb-3 text-lg font-semibold text-brand-navy-900">
          <GlossaryTerm definition={dict.glossaryDefinitions.evidence_certainty}>
            {p.confidenceHeading}
          </GlossaryTerm>
        </h3>
        <ConfidenceGauge label={report.confidenceLabel} dict={dict} />
        <div className="mt-4">
          {confidenceRadar ? (
            <SynthesisConfidenceRadarChart dict={dict} data={confidenceRadar} />
          ) : (
            <p className="rounded-lg border border-dashed border-brand-neutral-200 bg-brand-neutral-50 px-4 py-2 text-sm text-brand-neutral-600 print:border-brand-neutral-400">
              {p.confidenceRadarUnavailableNote}
            </p>
          )}
        </div>
      </section>

      {/* Open Questions and Sources */}
      <section id="sources" className="scroll-mt-16 border-t border-brand-neutral-200 pt-8 print:break-before-page">
        <h3 className="mb-3 text-lg font-semibold text-brand-navy-900">{p.openQuestionsHeading}</h3>
        <SourceAppendix dict={dict} sources={report.sources} />
        <div className="mt-4">
          <CitationExportButtons dict={dict} sources={report.sources} />
        </div>
      </section>
      </section>

      {/* Optional: follow-up chat, only when AI is actually configured AND this is a real, persisted report (token present) — see the `token` prop doc comment above. */}
      {serverEnv.AI_EXTRACTION_ENABLED && serverEnv.ANTHROPIC_API_KEY && token && (
        <ReportChatWidget dict={dict} token={token} />
      )}
    </article>
  );
}
