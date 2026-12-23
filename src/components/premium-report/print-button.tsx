"use client";

import { IconBase, type IconProps } from "@/components/icons/icon-base";

function DownloadIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12 3v12" />
      <path d="m7 10 5 5 5-5" />
      <path d="M5 19h14" />
    </IconBase>
  );
}

/**
 * Erwin, 2026-12-23 (real paid-checkout review): the outlined, text-xs pill
 * read as just another nav link and got lost next to the section-jump links
 * in the sticky nav — easy to miss even though "save/print this report" is
 * one of the most useful actions on the page. Now a filled, icon-led button
 * instead of an outline to read as a clear primary action, not a 5th nav
 * link; shrink-0 so it never wraps awkwardly among the nav links above it.
 */
export function PrintButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="ml-auto flex shrink-0 items-center gap-1.5 rounded-full bg-brand-teal-600 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-teal-700"
    >
      <DownloadIcon className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}
