import type { IconProps } from "@/components/icons/icon-base";

/**
 * Small icon + label row for a stat/metric grid (`<dt>` of a `<dl>` entry).
 * Extracted from evidence-passport.tsx (red-team visual review, 2026-12-18:
 * the dense label/value grid had no visual anchors to scan by) so the same
 * icon-before-label treatment can be applied consistently across every
 * stat grid in the app — not just the one it started on — per the request
 * to align the rest of the application with the new premium-report look.
 */
export function MetricLabel({
  Icon,
  children,
}: {
  Icon: (props: IconProps) => React.ReactElement;
  children: React.ReactNode;
}) {
  return (
    <dt className="flex items-center gap-1.5 text-xs text-brand-neutral-600">
      <Icon className="h-3.5 w-3.5 shrink-0 text-brand-teal-600" />
      {children}
    </dt>
  );
}
