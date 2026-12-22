import { IconBase, type IconProps } from "./icon-base";

/**
 * Per-row "Kernergebnis"/"Evidenzbeitrag" icons for the Studienvergleich
 * table (premium-report Phase 2, docs/assets/premium_report_visual_reference/
 * 04_STUDY_COMPARISON.png's colored ✓/~/✗ result icons and shield-style
 * rating). Purely decorative (IconBase is aria-hidden) — paired with a
 * visible text label at every call site, never color/icon alone.
 */

/** Supporting result — a checkmark in a circle (reuses IncludedIcon's shape). */
export function SupportingResultIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.5 12.3l2.3 2.3 4.7-5" />
    </IconBase>
  );
}

/** Contradicting result — an X in a circle. */
export function ContradictingResultIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9 9l6 6M15 9l-6 6" />
    </IconBase>
  );
}

/** Unclassified / not (yet) tied to a claim — a tilde in a circle. */
export function UnclassifiedResultIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8 12.5c.8-1.2 1.8-1.2 2.5 0s1.7 1.2 2.5 0 1.8-1.2 2.5 0" />
    </IconBase>
  );
}

/** Evidence-contribution rating — a plain shield (no checkmark; that's IntegrityIcon's job). Color tier carries strong/moderate, same convention as StudyDesignBadge. */
export function EvidenceContributionShieldIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 3.5l6.5 2.5V11c0 4.6-3 7.8-6.5 9.3C8.5 18.8 5.5 15.6 5.5 11V6l6.5-2.5z" />
    </IconBase>
  );
}
