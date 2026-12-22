import type { Dictionary } from "@/lib/i18n/get-dictionary";
import { TekmesisLogo } from "@/components/brand/tekmesis-logo";

const AXIA4_ROOT_URL = "https://axia4.ch";
const AXIA4_BRAND_NAME = "AXIA4 by EF";

/**
 * Decorative dot/line network pattern (docs/assets/premium_report_visual_reference
 * — every reference page uses this exact motif on its dark hero banner).
 * Inline SVG, not an image asset: tiny, no extra request, scales cleanly,
 * inherits currentColor-friendly stroke/fill so it stays legible in a
 * printed/forced-colors context even though the banner itself is
 * print:hidden. Purely decorative — aria-hidden, no semantic content.
 */
function NetworkPattern() {
  return (
    <svg
      viewBox="0 0 400 160"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 right-0 h-full w-2/3 text-brand-teal-400 opacity-20"
    >
      <g fill="none" stroke="currentColor" strokeWidth="1">
        <path d="M60 140 C140 100 180 60 260 40 S360 10 400 20" />
        <path d="M90 160 C160 120 220 90 300 70 S380 40 400 50" />
      </g>
      <g fill="currentColor">
        <circle cx="60" cy="140" r="2.5" />
        <circle cx="140" cy="103" r="2" />
        <circle cx="180" cy="62" r="2.5" />
        <circle cx="260" cy="40" r="2" />
        <circle cx="330" cy="22" r="2.5" />
        <circle cx="90" cy="160" r="2" />
        <circle cx="220" cy="90" r="2.5" />
        <circle cx="300" cy="70" r="2" />
        <circle cx="365" cy="42" r="2.5" />
      </g>
    </svg>
  );
}

/**
 * Dark hero banner — the premium report's first visual beat (visual-
 * reference alignment, 2026-12-22: the report's live look had drifted from
 * docs/assets/premium_report_visual_reference's dark-navy/network-pattern
 * cover treatment toward a plain white header). Screen-only: the print
 * output already has its own dedicated PrintCoverPage.
 */
export function ReportHeroBanner({
  dict,
  question,
}: {
  dict: Dictionary;
  question: string;
}) {
  const p = dict.premiumReportPage;
  return (
    <div className="relative overflow-hidden rounded-xl bg-brand-navy-900 px-6 py-8 shadow-sm print:hidden sm:px-10 sm:py-10">
      <NetworkPattern />
      <div className="relative flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TekmesisLogo name={dict.brand.name} tone="light" />
          <span className="text-xs text-brand-neutral-400">
            {dict.brand.parentPrefix}{" "}
            <a
              href={AXIA4_ROOT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-brand-neutral-100 hover:underline"
            >
              {AXIA4_BRAND_NAME}
            </a>
          </span>
        </div>
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold uppercase tracking-widest text-brand-gold-300">
              {p.premiumBadge}
            </span>
            <span className="h-px flex-1 max-w-16 bg-brand-teal-500" aria-hidden="true" />
          </div>
          <div>
            <p className="text-sm text-brand-teal-400">{p.originalQuestionLabel}</p>
            {/* h2, not h1 — see PremiumReportView's own doc comment: this is embedded content, the page owns the single page-level h1. */}
            <h2 className="mt-1 max-w-2xl text-2xl font-semibold text-white sm:text-3xl">{question}</h2>
          </div>
        </div>
      </div>
    </div>
  );
}
