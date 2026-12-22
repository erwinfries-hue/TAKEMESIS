import type { Metadata } from "next";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { buildLocaleAlternates } from "@/lib/i18n/metadata";
import type { Locale } from "@/lib/i18n/config";

type PageParams = { params: Promise<{ locale: Locale }> };

export async function generateMetadata({ params }: PageParams): Promise<Metadata> {
  const { locale } = await params;
  const dict = getDictionary(locale);
  return {
    title: `${dict.aboutPage.heading} — ${dict.brand.name}`,
    description: dict.aboutPage.body,
    alternates: buildLocaleAlternates(locale, "/about"),
  };
}

export default async function AboutPage({ params }: PageParams) {
  const { locale } = await params;
  const dict = getDictionary(locale);

  return (
    <main className="flex flex-1 flex-col items-center gap-8 px-6 py-16 text-center sm:px-10">
      <p className="text-xs font-medium uppercase tracking-widest text-brand-teal-700">
        {dict.brand.claim}
      </p>
      <h1 className="text-3xl font-semibold text-brand-navy-900">{dict.aboutPage.heading}</h1>
      <p className="max-w-2xl text-brand-neutral-600">{dict.aboutPage.body}</p>

      <section className="flex max-w-2xl flex-col items-center gap-4">
        <h2 className="font-semibold text-brand-navy-900">{dict.aboutPage.whyHeading}</h2>
        <p className="text-lg font-medium text-brand-navy-900">{dict.aboutPage.whyTagline}</p>
        {dict.aboutPage.whyParagraphs.map((paragraph) => (
          <p key={paragraph} className="text-brand-neutral-600">
            {paragraph}
          </p>
        ))}
      </section>

      <section className="flex max-w-2xl flex-col items-center gap-2">
        <h2 className="font-semibold text-brand-navy-900">{dict.aboutPage.nameOriginHeading}</h2>
        <p className="text-brand-neutral-600">{dict.aboutPage.nameOriginBody}</p>
      </section>
    </main>
  );
}
