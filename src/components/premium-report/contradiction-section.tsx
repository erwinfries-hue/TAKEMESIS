import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { ContradictionExplanation } from "@/lib/reports/evidence-verdict";
import { PendingAiNotice } from "./pending-ai-notice";

/**
 * LAUNCH V2.0 Report V2.0 Abschnitt 4: explains a disagreement only with
 * literal, already-extracted population/intervention differences — never
 * an invented reason. When nothing determinable was found, says so
 * explicitly rather than guessing or staying silent.
 */
export function ContradictionSection({
  dict,
  explanation,
}: {
  dict: Dictionary;
  explanation: ContradictionExplanation | null;
}) {
  const p = dict.premiumReportPage;

  if (!explanation) {
    return <PendingAiNotice dict={dict} variant="short" />;
  }

  if (!explanation.hasDisagreement) {
    return <p className="text-sm text-brand-neutral-600">{p.contradictionNoDisagreement}</p>;
  }

  if (!explanation.determinable) {
    return <p className="text-sm text-brand-neutral-600">{p.contradictionNotDeterminable}</p>;
  }

  const factors = [
    explanation.populationDiffers ? p.contradictionPopulationDiffers : null,
    explanation.interventionDiffers ? p.contradictionInterventionDiffers : null,
  ].filter((factor): factor is string => factor !== null);

  return (
    <ul className="list-disc pl-5 text-sm text-brand-neutral-600">
      {factors.map((factor, index) => (
        <li key={index}>{factor}</li>
      ))}
    </ul>
  );
}
