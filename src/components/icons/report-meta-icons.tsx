import { IconBase, type IconProps } from "./icon-base";

/**
 * Icons for the premium report's process-metadata stat grids (report date,
 * version, raw hit count, duplicates removed, included count) — aligning
 * those grids with the same icon-before-label treatment already used in
 * evidence-passport-icons.tsx, per the request to make the rest of the
 * application visually consistent with the new premium-report look.
 */

/** Raw hits found before dedup/screening — a magnifying glass. */
export function SearchHitsIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <line x1="15.3" y1="15.3" x2="20" y2="20" />
    </IconBase>
  );
}

/** Duplicates removed — two overlapping squares collapsing into one. */
export function DuplicatesIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <rect x="4" y="4" width="12" height="12" rx="1.5" />
      <rect x="8" y="8" width="12" height="12" rx="1.5" />
    </IconBase>
  );
}

/** Included (made the cut after screening) — a checkmark in a circle. */
export function IncludedIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.5 12.3l2.3 2.3 4.7-5" />
    </IconBase>
  );
}

/** Report version — a small tag/label shape. */
export function VersionTagIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M11 4h6a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-.44 1.06l-7.5 7.5a1.5 1.5 0 0 1-2.12 0l-5.5-5.5a1.5 1.5 0 0 1 0-2.12l7.5-7.5A1.5 1.5 0 0 1 11 4z" />
      <circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" stroke="none" />
    </IconBase>
  );
}
