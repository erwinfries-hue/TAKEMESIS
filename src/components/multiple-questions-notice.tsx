import Link from "next/link";
import type { Dictionary } from "@/lib/i18n/get-dictionary";
import { InfoIcon } from "@/components/icons/notice-icons";

/**
 * Shown instead of running the single-topic search pipeline on a
 * submission the AI check (classification/single-question-check.ts) found
 * to bundle several independent questions — never silently answers only
 * one of them or mixes their concepts together. Offers each detected
 * question as its own one-click link rather than asking the visitor to
 * retype anything.
 */
export function MultipleQuestionsNotice({
  dict,
  bundledQuestions,
}: {
  dict: Dictionary;
  bundledQuestions: string[];
}) {
  const p = dict.multipleQuestionsPage;
  return (
    <div
      role="alert"
      className="flex w-full max-w-xl flex-col gap-3 rounded-xl border border-brand-neutral-200 bg-white p-6 text-left"
    >
      <div className="flex items-start gap-2">
        <InfoIcon className="mt-1 h-5 w-5 shrink-0 text-brand-teal-600" />
        <h1 className="text-xl font-semibold text-brand-navy-900">{p.heading}</h1>
      </div>
      <p className="text-sm text-brand-neutral-600">{p.body}</p>
      <ul className="flex flex-col gap-2">
        {bundledQuestions.map((question) => (
          <li key={question}>
            <Link
              href={`/search?q=${encodeURIComponent(question)}`}
              className="block rounded-lg border border-brand-neutral-200 px-4 py-2 text-sm font-medium text-brand-navy-900 hover:border-brand-teal-600 hover:text-brand-teal-700"
            >
              {question} →
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
