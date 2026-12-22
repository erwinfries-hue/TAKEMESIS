import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale } from "@/lib/i18n/locale";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { buildLocaleAlternates } from "@/lib/i18n/metadata";
import { getEvidenceCheck, evidenceCheckCopy } from "@/content/evidence-checks";
import { EvidenceVerdictBadge } from "@/components/evidence-verdict-badge";

// Rendered per-request rather than via generateStaticParams (LAUNCH_V2_PLAN.md
// PKG-12): the content is fixed, editorially reviewed data, not per-visitor
// like /report/[token] — static generation would be the right choice once
// real entries exist, but with evidenceChecks currently empty there is no
// static-generation benefit yet, and an empty generateStaticParams list
// caused a DYNAMIC_SERVER_USAGE error on any slug lookup in this Next.js
// version. Revisit once the first real check is added.

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const { slug } = await params;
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

export default async function EvidenceCheckPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const { slug } = await params;
  const check = getEvidenceCheck(slug);

  if (!check) {
    notFound();
  }

  const copy = evidenceCheckCopy(check, locale);
  const v = dict.evidenceCheckPage;
  const verdictLabel = dict.premiumReportPage.evidenceVerdictLabels[check.verdict];
  const verdictDescription = dict.premiumReportPage.evidenceVerdictDescriptions[check.verdict];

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
            href={`/search?q=${encodeURIComponent(copy.question)}`}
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
