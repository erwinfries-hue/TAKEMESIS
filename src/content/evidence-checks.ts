import type { Locale } from "@/lib/i18n/config";
import type { EvidenceVerdict } from "@/lib/reports/evidence-verdict";

export type { Locale } from "@/lib/i18n/config";

export interface EvidenceCheckSource {
  citation: string;
  sourceUrl: string | null;
}

export interface EvidenceCheckCopy {
  /** The exact claim/question being checked — the page's H1. */
  question: string;
  /** 2-4 sentences, plain language — never a verdict word stronger than what `verdict` itself states. */
  shortAnswer: string;
  /** The single most important caveat a reader needs before acting on this (small sample, short follow-up, indirect outcome, etc.) — never omitted, per the evidence-integrity rule against presenting a limited result as settled. */
  keyLimitation: string;
}

export interface EvidenceCheck {
  slug: string;
  /** Reuses the Report V2.0 fixed vocabulary (LAUNCH_V2_PLAN.md PKG-3, src/lib/reports/evidence-verdict.ts) — the same 5 values, same rule that "not_convincing" is never phrased as "disproven". */
  verdict: EvidenceVerdict;
  sources: EvidenceCheckSource[];
  /** ISO date — when the underlying search was last run, not when this file was edited. */
  lastUpdated: string;
  de: EvidenceCheckCopy;
  en: EvidenceCheckCopy;
  fr: EvidenceCheckCopy;
}

/**
 * Deliberately empty (LAUNCH_V2_PLAN.md PKG-12). Each entry becomes a real,
 * publicly indexable page asserting a specific scientific evidence status
 * ("question", "shortAnswer", "keyLimitation", real "sources") — the same
 * evidence-integrity rules that govern a paid report apply here (CLAUDE.md:
 * never invent citations, results, or limitations). Populating this
 * requires actually running the real research pipeline (live search
 * against the source APIs, then AI synthesis) against real questions, which
 * this sandbox cannot do (no network access to the source APIs or to
 * Anthropic) — the same limitation already documented for the 3 showcase
 * reports (PKG-3) and the scientific half of the benchmark (PKG-9b).
 *
 * The routing, SEO wiring (canonical/hreflang/sitemap), and page template
 * are fully built and tested against a fixture check (see
 * evidence-check-page.test.ts) — adding a real, verified entry here after
 * deployment is the only remaining step; no further code changes are
 * needed.
 */
export const evidenceChecks: EvidenceCheck[] = [];

export function getEvidenceCheck(slug: string): EvidenceCheck | undefined {
  return evidenceChecks.find((check) => check.slug === slug);
}

export function evidenceCheckCopy(check: EvidenceCheck, locale: Locale): EvidenceCheckCopy {
  return check[locale];
}
