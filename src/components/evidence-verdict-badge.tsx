import { IncludedIcon } from "@/components/icons/report-meta-icons";

/**
 * Same pill styling as the premium report's verdict badge
 * (evidence-verdict-section.tsx), plus a small leading icon — used on the
 * public Evidence Library pages (list + detail) so they visually match the
 * premium report's icon-before-label language instead of falling back to
 * plain text (red-team finding, 2026-12-22).
 */
export function EvidenceVerdictBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-brand-teal-600 bg-brand-teal-100 px-3 py-1 text-sm font-semibold text-brand-navy-900">
      <IncludedIcon className="h-4 w-4 shrink-0 text-brand-teal-700" />
      {label}
    </span>
  );
}
