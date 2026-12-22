import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { PremiumComparisonRow } from "@/lib/reports/premium-report";
import type { RowEvidenceClassification } from "@/lib/reports/evidence-verdict";
import { publicationTypeWeight } from "@/lib/search/ranking";
import { orNotReported } from "./format";
import { StudyDesignBadge } from "./study-design-badge";
import {
  SupportingResultIcon,
  ContradictingResultIcon,
  UnclassifiedResultIcon,
  EvidenceContributionShieldIcon,
} from "@/components/icons/evidence-result-icons";

/** Icon + label for a row's Kernergebnis cell — null classification means claimVerifications never ran, shown as an honest "not automatically checked" dash rather than a neutral judgment. */
function ResultCell({
  classification,
  dict,
}: {
  classification: RowEvidenceClassification | null;
  dict: Dictionary;
}) {
  const p = dict.premiumReportPage;
  if (classification === null) {
    return <span className="text-brand-neutral-600">{p.resultNotCheckedLabel}</span>;
  }
  if (classification === "supporting") {
    return (
      <span className="inline-flex items-center gap-1.5 text-brand-teal-700">
        <SupportingResultIcon className="h-4 w-4 shrink-0" />
        {p.evidenceForAgainstSupportingLabel}
      </span>
    );
  }
  if (classification === "contradicting") {
    return (
      <span className="inline-flex items-center gap-1.5 text-brand-warning-600">
        <ContradictingResultIcon className="h-4 w-4 shrink-0" />
        {p.evidenceForAgainstContradictingLabel}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-brand-neutral-600">
      <UnclassifiedResultIcon className="h-4 w-4 shrink-0" />
      {p.evidenceForAgainstNeutralLabel}
    </span>
  );
}

/** Icon + label for a row's Evidenzbeitrag cell — rule-based from the same documented evidence-hierarchy weight as StudyDesignBadge's color tiering (ranking.ts), never a separate judgment. Always available (no AI dependency). */
function EvidenceContributionCell({ design, dict }: { design: PremiumComparisonRow["design"]; dict: Dictionary }) {
  const p = dict.premiumReportPage;
  const weight = publicationTypeWeight(design);
  const strong = weight >= 4;
  return (
    <span
      className={`inline-flex items-center gap-1.5 ${strong ? "text-brand-teal-700" : "text-brand-neutral-600"}`}
    >
      <EvidenceContributionShieldIcon className="h-4 w-4 shrink-0" />
      {strong ? p.evidenceContributionStrongLabel : p.evidenceContributionModerateLabel}
    </span>
  );
}

/** Desktop table + mobile cards for the same data — design-doc requirement ("mobile cards for comparisons", "no illegible desktop-only tables"). */
export function StudyComparisonMatrix({
  dict,
  rows,
  classifications,
}: {
  dict: Dictionary;
  rows: PremiumComparisonRow[];
  /** From classifyComparisonRows(report) — null when claimVerifications never ran. */
  classifications: RowEvidenceClassification[] | null;
}) {
  const notReported = dict.premiumReportPage.notReported;

  return (
    <div>
      {/* Desktop */}
      <div className="hidden overflow-x-auto rounded-xl border border-brand-neutral-200 bg-white sm:block print:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{dict.premiumReportPage.comparisonTableCaption}</caption>
          <thead className="border-b border-brand-neutral-200 text-brand-neutral-600">
            <tr>
              <th className="px-4 py-3 font-semibold">{dict.premiumReportPage.studyColumnLabel}</th>
              <th className="px-4 py-3 font-semibold">{dict.premiumReportPage.yearColumnLabel}</th>
              <th className="px-4 py-3 font-semibold">{dict.premiumReportPage.designColumnLabel}</th>
              <th className="px-4 py-3 font-semibold">{dict.premiumReportPage.outcomeColumnLabel}</th>
              <th className="px-4 py-3 font-semibold">{dict.premiumReportPage.resultColumnLabel}</th>
              <th className="px-4 py-3 font-semibold">
                {dict.premiumReportPage.evidenceContributionColumnLabel}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} className="border-b border-brand-neutral-100 last:border-0 align-top">
                <td className="px-4 py-3 text-brand-navy-900">
                  {row.sourceUrl ? (
                    <a
                      href={row.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-brand-teal-700 hover:underline"
                    >
                      {row.citation}
                    </a>
                  ) : (
                    row.citation
                  )}
                </td>
                <td className="px-4 py-3 text-brand-neutral-600">{row.year ?? notReported}</td>
                <td className="px-4 py-3 text-brand-neutral-600">
                  <StudyDesignBadge type={row.design} dict={dict} />
                </td>
                <td className="px-4 py-3 text-brand-neutral-600">
                  {orNotReported(row.outcome, notReported)}
                </td>
                <td className="px-4 py-3 text-sm">
                  <ResultCell classification={classifications?.[index] ?? null} dict={dict} />
                </td>
                <td className="px-4 py-3 text-sm">
                  <EvidenceContributionCell design={row.design} dict={dict} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile */}
      <ul className="flex flex-col gap-3 sm:hidden print:hidden">
        {rows.map((row, index) => (
          <li key={index} className="rounded-xl border border-brand-neutral-200 bg-white p-4 text-sm">
            <p className="font-medium text-brand-navy-900">{row.citation}</p>
            <dl className="mt-2 grid grid-cols-2 gap-2 text-xs text-brand-neutral-600">
              <div>
                <dt className="font-medium">{dict.premiumReportPage.yearColumnLabel}</dt>
                <dd>{row.year ?? notReported}</dd>
              </div>
              <div>
                <dt className="font-medium">{dict.premiumReportPage.designColumnLabel}</dt>
                <dd>{dict.publicationTypeLabels[row.design]}</dd>
              </div>
              <div className="col-span-2">
                <dt className="font-medium">{dict.premiumReportPage.outcomeColumnLabel}</dt>
                <dd>{orNotReported(row.outcome, notReported)}</dd>
              </div>
              <div>
                <dt className="font-medium">{dict.premiumReportPage.resultColumnLabel}</dt>
                <dd>
                  <ResultCell classification={classifications?.[index] ?? null} dict={dict} />
                </dd>
              </div>
              <div>
                <dt className="font-medium">{dict.premiumReportPage.evidenceContributionColumnLabel}</dt>
                <dd>
                  <EvidenceContributionCell design={row.design} dict={dict} />
                </dd>
              </div>
            </dl>
          </li>
        ))}
      </ul>
    </div>
  );
}
