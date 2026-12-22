import { IconBase, type IconProps } from "./icon-base";

/**
 * Circular section-heading icons for the premium report (visual-reference
 * alignment, docs/assets/premium_report_visual_reference — same
 * icon-before-heading language as evidence-passport-icons.tsx/
 * report-meta-icons.tsx, just for the report's own top-level section
 * headings rather than small metric labels).
 */

/** Evidence for/against — a balance scale. */
export function BalanceScaleIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 3v15" />
      <path d="M7 6h10" />
      <path d="M4 8l-2.5 5a2.5 2.5 0 0 0 5 0z" />
      <path d="M22 8l-2.5 5a2.5 2.5 0 0 0 5 0z" />
      <path d="M8.5 21h7" />
    </IconBase>
  );
}

/** Why results disagree — two paths diverging from one point. */
export function DivergingPathsIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="5" cy="12" r="1.8" fill="currentColor" stroke="none" />
      <path d="M6.5 12c4 0 5-6 9-6h3" />
      <path d="M6.5 12c4 0 5 6 9 6h3" />
      <path d="M16 3.5l3 2.5-3 2.5" />
      <path d="M16 15.5l3 2.5-3 2.5" />
    </IconBase>
  );
}

/** Practical interpretation — a lightbulb. */
export function LightbulbIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M9 18h6" />
      <path d="M10 21h4" />
      <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.45 1 1.15 1 1.9v.2h5v-.2c0-.75.4-1.45 1-1.9A6 6 0 0 0 12 3z" />
    </IconBase>
  );
}
