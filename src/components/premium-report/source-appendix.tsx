import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { PremiumSourceEntry } from "@/lib/reports/premium-report";

export function SourceAppendix({
  dict,
  sources,
}: {
  dict: Dictionary;
  sources: PremiumSourceEntry[];
}) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-brand-neutral-950">
        {dict.premiumReportPage.sourceAppendixHeading} ({sources.length})
      </h3>
      <ol className="flex flex-col gap-2 text-sm text-brand-neutral-600">
        {sources.map((source, index) => (
          <li key={index}>
            {index + 1}.{" "}
            {source.sourceUrl ? (
              <a
                href={source.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-brand-teal-700 underline underline-offset-2"
              >
                {source.citation}
              </a>
            ) : (
              source.citation
            )}
            {source.doi ? ` · DOI: ${source.doi}` : ""}
            {/* Final-Launch-Audit L-10/BUG-04: same non-AI warning as
                StudyProfileCard, see study-subject.ts. */}
            {source.studySubject === "animal" && (
              <span className="ml-1 font-medium text-brand-warning-600">
                ({dict.premiumReportPage.sourceAnimalStudyLabel})
              </span>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
