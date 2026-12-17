import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { PremiumStudyProfile } from "@/lib/reports/premium-report";
import type { EvidenceForAgainst } from "@/lib/reports/evidence-verdict";
import { PendingAiNotice } from "./pending-ai-notice";

function StudyList({ studies, noneLabel }: { studies: PremiumStudyProfile[]; noneLabel: string }) {
  if (studies.length === 0) {
    return <p className="text-sm text-brand-neutral-600">{noneLabel}</p>;
  }
  return (
    <ul className="flex flex-col gap-1.5 text-sm">
      {studies.map((study, index) => (
        <li key={index}>
          {study.sourceUrl ? (
            <a
              href={study.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-teal-700 hover:underline"
            >
              {study.citation}
            </a>
          ) : (
            <span className="text-brand-neutral-950">{study.citation}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * LAUNCH V2.0 Report V2.0 Abschnitt 3: groups studies by the independent
 * verification pass's classification, with an explicit disclaimer that a
 * raw count is never a quality weight or a majority vote (evidence-
 * integrity rule — study count alone never proves scientific consensus).
 * Renders an honest "not automatically checked" state, never an empty
 * "no evidence either way" one, when claim verification hasn't run.
 */
export function EvidenceForAgainstSection({
  dict,
  forAgainst,
}: {
  dict: Dictionary;
  forAgainst: EvidenceForAgainst | null;
}) {
  const p = dict.premiumReportPage;

  if (!forAgainst) {
    return <PendingAiNotice dict={dict} variant="short" />;
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-brand-neutral-600">{p.evidenceForAgainstDisclaimer}</p>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <h3 className="mb-2 text-sm font-semibold text-brand-navy-900">
            {p.evidenceForAgainstSupportingLabel} ({forAgainst.supporting.length})
          </h3>
          <StudyList studies={forAgainst.supporting} noneLabel={p.evidenceForAgainstNone} />
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold text-brand-navy-900">
            {p.evidenceForAgainstContradictingLabel} ({forAgainst.contradicting.length})
          </h3>
          <StudyList studies={forAgainst.contradicting} noneLabel={p.evidenceForAgainstNone} />
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold text-brand-navy-900">
            {p.evidenceForAgainstNeutralLabel} ({forAgainst.neutralOrUnclassified.length})
          </h3>
          <StudyList studies={forAgainst.neutralOrUnclassified} noneLabel={p.evidenceForAgainstNone} />
        </div>
      </div>
    </div>
  );
}
