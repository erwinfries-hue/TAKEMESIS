import "server-only";
import { unstable_cache } from "next/cache";
import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/i18n/config";
import { allAdapters } from "@/lib/source-adapters/registry";
import {
  CORPUS_SIZES,
  formatApproxCount,
  totalCorpusApproxCount,
} from "@/lib/source-adapters/corpus-size";
import { SourceCoverageIcon } from "@/components/icons/evidence-passport-icons";

/**
 * Found 2026-12-19 (research-quality analysis, right after wiring in the
 * CORE adapter): `/sources` reads the current locale via `getLocale()`
 * (headers()/cookies()), which forces this whole route into fully dynamic
 * rendering — every single page view, including search-engine crawlers and
 * repeat visitors, was triggering a real, live `checkStatus()` call against
 * all 6 adapters with zero caching. Harmless for the free, keyless sources,
 * but CORE's API key carries a genuinely scarce daily token budget (the
 * current 30-day trial, and a much smaller one if it later falls back to
 * the free "Personal" tier) that real paying customers' searches also draw
 * from — an uncapped public status page could quietly burn through it on
 * nothing but uptime checks. Same fix, same reasoning as the already-
 * established pattern for example-report's AI enrichment cost
 * (src/app/[locale]/example-report/page.tsx): cache the whole computed
 * result for a short window rather than recomputing it per request. 5
 * minutes keeps the page genuinely "live" in any meaningful sense (a real
 * outage is still visible within minutes) while capping the worst case to
 * one real check per source every 5 minutes, no matter how much traffic
 * `/sources` gets.
 */
const getCachedSourceStatuses = unstable_cache(
  async () =>
    Promise.all(
      allAdapters.map(async (adapter) => ({
        name: adapter.capabilities.name,
        corpusSize: CORPUS_SIZES[adapter.capabilities.id],
        status: await adapter.checkStatus(),
      })),
    ),
  ["source-statuses"],
  { revalidate: 300 },
);

/**
 * Async server component — the actual live pings happen here (at most once
 * per 5-minute cache window, see getCachedSourceStatuses above), streamed
 * in behind a Suspense boundary from the page so the rest of `/sources`
 * isn't held up waiting on external APIs (same "ok: false, don't fail the
 * page" spirit as the /search pipeline's per-source resilience).
 */
export async function SourceStatusPanel({
  dict,
  locale,
}: {
  dict: Dictionary;
  locale: Locale;
}) {
  const statuses = await getCachedSourceStatuses();

  const dateFormat: Record<Locale, string> = { de: "de-CH", en: "en-CH", fr: "fr-CH" };

  return (
    <section className="w-full max-w-4xl">
      <h2 className="mb-1 text-xl font-semibold text-brand-navy-900">
        {dict.sourcesPage.liveStatusHeading}
      </h2>
      <p className="mb-1 text-sm text-brand-neutral-600">{dict.sourcesPage.liveStatusIntro}</p>
      <p className="mb-4 text-sm text-brand-neutral-600">
        {dict.sourcesPage.liveStatusTotalLabel.replace(
          "{{count}}",
          formatApproxCount(totalCorpusApproxCount, locale),
        )}
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {statuses.map(({ name, corpusSize, status }) => (
          <div
            key={status.source}
            className="flex items-start justify-between gap-3 rounded-xl border border-brand-neutral-200 bg-white p-4"
          >
            <div>
              <p className="flex items-center gap-1.5 font-medium text-brand-navy-900">
                <SourceCoverageIcon className="h-4 w-4 shrink-0 text-brand-teal-600" />
                {name}
              </p>
              {corpusSize && (
                <p className="text-xs text-brand-neutral-600">
                  {dict.sourcesPage.liveStatusCorpusSizeLabel.replace(
                    "{{count}}",
                    formatApproxCount(corpusSize.approxCount, locale),
                  )}
                </p>
              )}
              <p className="text-xs text-brand-neutral-600">
                {dict.sourcesPage.liveStatusCheckedAtLabel}{" "}
                {new Date(status.checkedAt).toLocaleTimeString(dateFormat[locale])}
              </p>
              {!status.ok && status.error && (
                <p className="mt-1 text-xs text-brand-warning-600">{status.error}</p>
              )}
            </div>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                status.ok
                  ? "bg-brand-teal-100 text-brand-teal-700"
                  : "bg-brand-warning-100 text-brand-warning-600"
              }`}
            >
              {status.ok ? dict.sourcesPage.liveStatusOk : dict.sourcesPage.liveStatusError}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
