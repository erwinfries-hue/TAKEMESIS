import "server-only";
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
 * Async server component — the actual live pings happen here, on the
 * request that renders it, streamed in behind a Suspense boundary from
 * the page so the rest of `/sources` isn't held up waiting on 4 external
 * APIs (same "ok: false, don't fail the page" spirit as the /search
 * pipeline's per-source resilience).
 */
export async function SourceStatusPanel({
  dict,
  locale,
}: {
  dict: Dictionary;
  locale: Locale;
}) {
  const statuses = await Promise.all(
    allAdapters.map(async (adapter) => ({
      name: adapter.capabilities.name,
      corpusSize: CORPUS_SIZES[adapter.capabilities.id],
      status: await adapter.checkStatus(),
    })),
  );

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
