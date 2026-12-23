import type { Metadata } from "next";
import Link from "next/link";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { buildLocaleAlternates } from "@/lib/i18n/metadata";
import { topics, topicCopy } from "@/content/topics";
import { getApprovedQuestionsByTopic, type CatalogueQuestionView } from "@/lib/questions/catalogue";
import { catalogueStatusLabel } from "@/lib/questions/catalogue-status-label";
import type { Locale } from "@/lib/i18n/config";

type PageParams = { params: Promise<{ locale: Locale }> };

// DB-backed (canonical_questions via Admin-Cockpit approvals) — statically
// generated per locale but re-checked every 5 minutes so a newly approved
// question shows up promptly without forcing full per-request SSR for
// every visitor (2026-12-22, load-time investigation).
export const revalidate = 300;

export async function generateMetadata({ params }: PageParams): Promise<Metadata> {
  const { locale } = await params;
  const dict = getDictionary(locale);
  return {
    title: `${dict.questionCataloguePage.heading} — ${dict.brand.name}`,
    description: dict.questionCataloguePage.intro,
    alternates: buildLocaleAlternates(locale, "/questions"),
  };
}

function localizedQuestionText(question: CatalogueQuestionView, locale: Locale): string {
  if (locale === "de") return question.questionDe;
  if (locale === "fr") return question.questionFr;
  return question.questionEn;
}

export default async function QuestionCataloguePage({ params }: PageParams) {
  const { locale } = await params;
  const dict = getDictionary(locale);
  const v = dict.questionCataloguePage;

  const perTopic = await Promise.all(
    topics.map(async (topic) => ({ topic, questions: await getApprovedQuestionsByTopic(topic.slug) })),
  );
  const topicsWithQuestions = perTopic.filter((entry) => entry.questions.length > 0);
  const hasAnyQuestions = topicsWithQuestions.length > 0;

  return (
    <main className="flex flex-1 flex-col items-center gap-10 px-6 py-16 sm:px-10">
      <div className="flex max-w-2xl flex-col items-center gap-3 text-center">
        <h1 className="text-2xl font-semibold text-brand-navy-900 sm:text-3xl">{v.heading}</h1>
        <p className="text-brand-neutral-600">{v.intro}</p>
      </div>

      {!hasAnyQuestions ? (
        <div className="max-w-xl rounded-xl border border-brand-neutral-200 bg-white p-6 text-center">
          <p className="font-semibold text-brand-navy-900">{v.emptyHeading}</p>
          <p className="mt-1 text-sm text-brand-neutral-600">{v.emptyBody}</p>
        </div>
      ) : (
        <div className="flex w-full max-w-3xl flex-col gap-8">
          {topicsWithQuestions.map(({ topic, questions }) => {
            const copy = topicCopy(topic, locale);
            return (
              <section key={topic.slug} aria-labelledby={`${topic.slug}-heading`}>
                <h2 id={`${topic.slug}-heading`} className="mb-3 text-lg font-semibold text-brand-navy-900">
                  {copy.name}
                </h2>
                <ul className="flex flex-col gap-3">
                  {questions.map((question) => {
                    const questionText = localizedQuestionText(question, locale);
                    return (
                      <li key={question.id}>
                        <Link
                          href={`/search?q=${encodeURIComponent(questionText)}&locale=${locale}`}
                          className="block rounded-xl border border-brand-neutral-200 bg-white p-4 text-left transition-colors hover:border-brand-teal-500"
                        >
                          <p className="font-medium text-brand-navy-900">{questionText}</p>
                          <p className="mt-1 text-sm text-brand-neutral-600">
                            {catalogueStatusLabel(dict, question.status, question.lastEvidenceCheckAt, locale)}
                          </p>
                          <span className="mt-2 inline-block text-sm font-medium text-brand-teal-700">
                            {v.selectCta} →
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </main>
  );
}
