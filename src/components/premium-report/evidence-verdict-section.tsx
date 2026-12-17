import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { EvidenceVerdict } from "@/lib/reports/evidence-verdict";

/**
 * LAUNCH V2.0 Report V2.0 Abschnitt 1: the one judgment every reader sees
 * first, in the fixed vocabulary deriveEvidenceVerdict.ts computes — never
 * free text, so wording like "not_convincing" can be reviewed once (it
 * must never read as "disproven") instead of per report.
 */
export function EvidenceVerdictSection({
  dict,
  verdict,
}: {
  dict: Dictionary;
  verdict: EvidenceVerdict;
}) {
  const p = dict.premiumReportPage;
  return (
    <div className="flex flex-col gap-2">
      <span className="inline-flex w-fit items-center rounded-full border border-brand-teal-600 bg-brand-teal-100 px-3 py-1 text-sm font-semibold text-brand-navy-900">
        {p.evidenceVerdictLabels[verdict]}
      </span>
      <p className="text-sm text-brand-neutral-600">{p.evidenceVerdictDescriptions[verdict]}</p>
    </div>
  );
}
