import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { PublicationType } from "@/lib/source-adapters/types";

/**
 * Horizontal CSS-bar chart of the study-type distribution — no charting
 * library, consistent with PublicationTimelineChart. Phase 2 of the
 * premium-report visual redesign (docs/assets/premium_report_visual_reference/
 * 03_EVIDENCE_LANDSCAPE.png's horizontal bar chart with percentages),
 * replacing the former plain pill list. Percentages are computed from the
 * already-real studyTypeDistribution counts — nothing here is estimated or
 * invented.
 */
export function StudyTypeBarChart({
  dict,
  entries,
}: {
  dict: Dictionary;
  entries: Array<{ type: PublicationType; count: number }>;
}) {
  const total = entries.reduce((sum, entry) => sum + entry.count, 0);
  if (total === 0) {
    return null;
  }

  const maxCount = Math.max(...entries.map((entry) => entry.count));

  return (
    <div
      className="flex flex-col gap-2"
      role="img"
      aria-label={dict.premiumReportPage.studyTypesHeading}
    >
      {entries.map((entry) => {
        const percent = Math.round((entry.count / total) * 100);
        return (
          <div key={entry.type} className="flex items-center gap-3 text-sm">
            <span className="w-40 shrink-0 truncate text-brand-neutral-950">
              {dict.publicationTypeLabels[entry.type]}
            </span>
            <div className="h-3 flex-1 overflow-hidden rounded-full bg-brand-neutral-100">
              <div
                className="h-full rounded-full bg-brand-teal-600"
                style={{ width: `${Math.max((entry.count / maxCount) * 100, 4)}%` }}
              />
            </div>
            <span className="w-20 shrink-0 text-right text-brand-neutral-600">
              {entry.count} ({percent}%)
            </span>
          </div>
        );
      })}
    </div>
  );
}
