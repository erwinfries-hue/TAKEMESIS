import { IconBase, type IconProps } from "./icon-base";

/**
 * One icon per EvidencePassport dimension (red-team visual review,
 * 2026-12-18: the "Evidenz-Profil" grid was plain label/value text with no
 * visual anchors — dense and hard to scan at a glance). Same shared
 * line-icon language as question-mode-icons.tsx/process-step-icons.tsx.
 * Purely decorative (IconBase is aria-hidden) — the text labels remain the
 * actual accessible content, nothing here replaces them.
 */

/** Confidence — a gauge/dial, since this dimension is a graded level (hoch/mittel/niedrig). */
export function ConfidenceIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 16a8 8 0 0 1 16 0" />
      <path d="M12 16L16 10.5" />
      <circle cx="12" cy="16" r="1" fill="currentColor" stroke="none" />
    </IconBase>
  );
}

/** Study design — a small stack of document cards (several studies, several designs). */
export function StudyDesignIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="5" y="7" width="12" height="14" rx="1.2" />
      <path d="M8 4.5h12a1 1 0 0 1 1 1V17" />
      <path d="M8 11h6M8 14.5h6M8 18h4" />
    </IconBase>
  );
}

/** Source coverage — a database cylinder (how many of the available sources were searched). */
export function SourceCoverageIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <ellipse cx="12" cy="6" rx="7" ry="2.5" />
      <path d="M5 6v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6" />
      <path d="M5 12v6c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-6" />
    </IconBase>
  );
}

/** Analysis basis — a page with text lines (abstract-level vs. metadata-only detail). */
export function AnalysisBasisIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M6 3.5h8l4 4V19a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z" />
      <path d="M14 3.5V7.5h4" />
      <path d="M7.5 12h9M7.5 15h9M7.5 18h5" />
    </IconBase>
  );
}

/** Recency — a calendar (publication year range covered). */
export function RecencyIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="4" y="5.5" width="16" height="14.5" rx="1.5" />
      <path d="M4 9.5h16" />
      <path d="M8 3.5v4M16 3.5v4" />
      <path d="M8 13h2M12 13h2M16 13h0M8 16.5h2M12 16.5h2" />
    </IconBase>
  );
}

/** Integrity — a shield with a checkmark (no known retractions/corrections). */
export function IntegrityIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 3.5l6.5 2.5V11c0 4.6-3 7.8-6.5 9.3C8.5 18.8 5.5 15.6 5.5 11V6l6.5-2.5z" />
      <path d="M9 11.3l2 2 4-4.2" />
    </IconBase>
  );
}

/** Consistency — a balance scale (how aligned the included studies' results are). */
export function ConsistencyIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 4v15" />
      <path d="M6 7h12" />
      <path d="M6 7l-2.5 5a2.5 2.5 0 0 0 5 0L6 7z" />
      <path d="M18 7l-2.5 5a2.5 2.5 0 0 0 5 0L18 7z" />
      <path d="M9 20.5h6" />
    </IconBase>
  );
}

/** Transferability — two outward-pointing arrows (how far findings carry to other contexts). */
export function TransferabilityIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v3M12 17.5v3M3.5 12h3M17.5 12h3" />
      <path d="M6.5 6.5l2 2M15.5 15.5l2 2M17.5 6.5l-2 2M8.5 15.5l-2 2" />
    </IconBase>
  );
}
