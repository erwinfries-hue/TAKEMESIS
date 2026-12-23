import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { buildLocaleAlternates } from "@/lib/i18n/metadata";
import type { Locale } from "@/lib/i18n/config";
import { evidenceChecks, getEvidenceCheck, evidenceCheckCopy } from "@/content/evidence-checks";
import { EvidenceVerdictBadge } from "@/components/evidence-verdict-badge";
import { track } from "@/lib/analytics/track";
import { sanitizeCampaignParam } from "@/lib/analytics/campaign";

type PageParams = {
  params: Promise<{ locale: Locale; slug: string }>;
  searchParams: Promise<{ w?: string | string[] }>;
};

/**
 * Real entries now exist (LAUNCH_V2_PLAN.md PKG-12 follow-up, 2026-12-22):
 * statically pre-render every known slug, cross-multiplied with the
 * [locale] layout's own generateStaticParams. A future slug not in this
 * list still renders fine on first request (dynamicParams defaults to
 * true) and is cached from then on.
 */
export function generateStaticParams() {
  return evidenceChecks.map((check) => ({ slug: check.slug }));
}

export async function generateMetadata({ params }: PageParams): Promise<Metadata> {
  const { locale, slug } = await params;
  const dict = getDictionary(locale);
  const check = getEvidenceCheck(slug);
  if (!check) {
    return { title: `${dict.evidenceCheckPage.notFoundHeading} — ${dict.brand.name}` };
  }
  const copy = evidenceCheckCopy(check, locale);
  return {
    title: `${copy.question} — ${dict.brand.name}`,
    description: copy.shortAnswer,
    alternates: buildLocaleAlternates(locale, `/evidence/${slug}`),
  };
}

export default async function EvidenceCheckPage({ params, searchParams }: PageParams) {
  const { locale, slug } = await params;
  const { w } = await searchParams;
  const dict = getDictionary(locale);
  const check = getEvidenceCheck(slug);

  if (!check) {
    notFound();
  }

  const copy = evidenceCheckCopy(check, locale);
  const v = dict.evidenceCheckPage;
  const verdictLabel = dict.premiumReportPage.evidenceVerdictLabels[check.verdict];
  const verdictDescription = dict.premiumReportPage.evidenceVerdictDescriptions[check.verdict];

  // Test-Sprint campaign attribution (2026-12-23, ablage/vermarktung/test-sprint-konzept.md
  // in tekmesis-agenten): the `?w=` code on marketing links was never read or
  // tracked anywhere before this — Vermarktung's own drafts already flagged the gap.
  // Captured here (an evidence check is the landing page most marketing drafts link
  // to) and carried through to /search so the eventual purchase's Report row can
  // attribute back to a channel/post.
  const campaign = sanitizeCampaignParam(w);
  await track({
    eventName: "landing_viewed",
    metadata: { locale, ...(campaign ? { campaign, entryPage: "evidence_check" } : {}) },
  });
  const ctaHref = `/search?q=${encodeURIComponent(copy.question)}&locale=${locale}${
    campaign ? `&w=${campaign}` : ""
  }`;

  return (
    <main className="flex flex-1 flex-col items-center gap-8 px-6 py-16 sm:px-10">
      <div className="flex max-w-2xl flex-col gap-6 text-left">
        <h1 className="text-2xl font-semibold text-brand-navy-900 sm:text-3xl">{copy.question}</h1>

        <div className="rounded-xl border border-brand-neutral-200 bg-white p-5">
          <EvidenceVerdictBadge label={verdictLabel} />
          <p className="mt-2 text-sm text-brand-neutral-600">{verdictDescription}</p>
        </div>

        <section>
          <h2 className="mb-2 font-semibold text-brand-navy-900">{v.shortAnswerHeading}</h2>
          <p className="text-sm text-brand-neutral-950">{copy.shortAnswer}</p>
        </section>

        <section>
          <h2 className="mb-2 font-semibold text-brand-navy-900">{v.keyLimitationHeading}</h2>
          <p className="text-sm text-brand-neutral-600">{copy.keyLimitation}</p>
        </section>

        <section>
          <h2 className="mb-2 font-semibold text-brand-navy-900">{v.sourcesHeading}</h2>
          <ul className="flex flex-col gap-3">
            {check.sources.map((source) => (
              <li key={source.sourceUrl ?? source.title} className="text-sm">
                {source.sourceUrl ? (
                  <a
                    href={source.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-brand-navy-900 hover:text-brand-teal-700 hover:underline"
                  >
                    {source.title}
                  </a>
                ) : (
                  <span className="font-medium text-brand-navy-900">{source.title}</span>
                )}
                <p className="mt-0.5 text-xs text-brand-neutral-600">
                  {source.authors}
                  {source.year ? ` (${source.year})` : ""}
                  {source.venue ? ` · ${source.venue}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <p className="text-xs text-brand-neutral-600">
          {v.lastUpdatedLabel}{" "}
          {new Date(check.lastUpdated).toLocaleDateString(locale === "de" ? "de-CH" : locale)}
        </p>

        <div className="rounded-xl border border-brand-neutral-200 bg-white p-5">
          <h2 className="font-semibold text-brand-navy-900">{v.ctaHeading}</h2>
          <p className="mt-1 text-sm text-brand-neutral-600">{v.ctaBody}</p>
          <Link
            // Final-Launch-Audit L-05/BUG: explicit `locale` param, not
            // just the URL's own /${locale} prefix — /search is
            // deliberately unprefixed (see lib/i18n/locale.ts's
            // getLocale()) and otherwise falls back to a cookie that
            // isn't set yet on a first-ever visit in this browser (new
            // tab, private window, shared link), silently defaulting to
            // German under a non-German question.
            href={ctaHref}
            className="mt-3 inline-block rounded-full bg-brand-navy-900 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-navy-800"
          >
            {v.ctaButton}
          </Link>
        </div>

        <Link href={`/${locale}/evidence`} className="text-sm font-medium text-brand-teal-700 hover:underline">
          ← {v.backToLibraryCta}
        </Link>
      </div>
    </main>
  );
}
