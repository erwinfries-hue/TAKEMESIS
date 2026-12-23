import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { buildLocaleAlternates } from "@/lib/i18n/metadata";
import type { Locale } from "@/lib/i18n/config";
import { evidenceChecks, evidenceCheckCopy } from "@/content/evidence-checks";
import { EvidenceVerdictBadge } from "@/components/evidence-verdict-badge";
import { RecencyIcon } from "@/components/icons/evidence-passport-icons";

type PageParams = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: PageParams): Promise<Metadata> {
  const { locale } = await params;
  const dict = getDictionary(locale);
  return {
    title: `${dict.evidenceLibraryPage.heading} — ${dict.brand.name}`,
    description: dict.evidenceLibraryPage.intro,
    alternates: buildLocaleAlternates(locale, "/evidence"),
  };
}

export default async function EvidenceLibraryPage({ params }: PageParams) {
  const { locale } = await params;
  const dict = getDictionary(locale);
  const v = dict.evidenceLibraryPage;

  return (
    <main className="flex flex-1 flex-col items-center gap-8 px-6 py-16 sm:px-10">
      <div className="flex max-w-2xl flex-col items-center gap-3 text-center">
        <h1 className="text-2xl font-semibold text-brand-navy-900 sm:text-3xl">{v.heading}</h1>
        <p className="text-brand-neutral-600">{v.intro}</p>
      </div>

      {evidenceChecks.length === 0 ? (
        <div className="max-w-xl rounded-xl border border-brand-neutral-200 bg-white p-6 text-center">
          <p className="font-semibold text-brand-navy-900">{v.emptyHeading}</p>
          <p className="mt-1 text-sm text-brand-neutral-600">{v.emptyBody}</p>
        </div>
      ) : (
        <ul className="flex w-full max-w-2xl flex-col gap-3">
          {evidenceChecks.map((check) => {
            const copy = evidenceCheckCopy(check, locale);
            return (
              <li key={check.slug}>
                <Link
                  href={`/${locale}/evidence/${check.slug}`}
                  className="block rounded-xl border border-brand-neutral-200 bg-white p-4 text-left transition-colors hover:border-brand-teal-500"
                >
                  <p className="font-medium text-brand-navy-900">{copy.question}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-3">
                    <EvidenceVerdictBadge label={dict.premiumReportPage.evidenceVerdictLabels[check.verdict]} />
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-brand-neutral-600">
                      <RecencyIcon className="h-3.5 w-3.5" />
                      {dict.evidenceCheckPage.lastUpdatedLabel}{" "}
                      {new Date(check.lastUpdated).toLocaleDateString(locale === "de" ? "de-CH" : locale)}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
