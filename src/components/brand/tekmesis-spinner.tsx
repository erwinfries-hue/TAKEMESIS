import { TekmesisMark } from "./tekmesis-logo";

const SIZE_CLASSES = {
  sm: { ring: "h-8 w-8 border-2", mark: "h-4 w-4" },
  md: { ring: "h-14 w-14 border-4", mark: "h-7 w-7" },
  lg: { ring: "h-20 w-20 border-4", mark: "h-10 w-10" },
};

/**
 * Branded loading indicator (Erwin, 2026-12-22, UX audit follow-up): a
 * spinning ring around a static, upright TEKMESIS shield — not the shield
 * itself rotating, since its silhouette (pointed bottom, no rotational
 * symmetry) would read upside-down for half of every rotation. Replaces the
 * previously generic grey/teal ring wherever a loading state is shown.
 * Purely decorative (aria-hidden) — pair with a visible status text
 * (role="status"), same convention as the previous search/loading.tsx.
 */
export function TekmesisSpinner({
  size = "md",
  className,
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const { ring, mark } = SIZE_CLASSES[size];
  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex items-center justify-center ${className ?? ""}`}
    >
      <span
        className={`${ring} animate-spin rounded-full border-brand-neutral-200 border-t-brand-teal-600`}
      />
      <TekmesisMark className={`${mark} absolute text-brand-teal-600`} />
    </span>
  );
}
