import Link from "next/link";
import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/i18n/config";
import type { NotEligibleReason } from "@/lib/eligibility/eligibility";
import type { NormalizedRecord } from "@/lib/source-adapters/types";
import { InfoIcon } from "@/components/icons/notice-icons";
import { ExampleQuestionChip } from "@/components/example-question-chip";
import { SeedStudyPanel } from "@/components/seed-study-panel";

/**
 * Per-reason body/refine copy (LAUNCH_V2_QUALITY_AUDIT.md §1.5): the search
 * already distinguishes *why* a question was not_eligible internally
 * (categorizeNotEligibleReason) — this maps that to the dictionary keys
 * holding each reason's text, so a visitor gets a next step that actually
 * fits their case instead of one generic sentence regardless of cause.
 * `insufficient_depth` reuses the original, pre-existing copy (kept under
 * its original key names for backward compatibility with any other reader
 * of this dictionary section).
 */
const REASON_COPY: Record<NotEligibleReason, { body: keyof Dictionary["notEligiblePage"]; refineBody: keyof Dictionary["notEligiblePage"] }> = {
  too_few_hits: { body: "bodyTooFewHits", refineBody: "refineBodyTooFewHits" },
  mostly_off_topic: { body: "bodyMostlyOffTopic", refineBody: "refineBodyMostlyOffTopic" },
  insufficient_depth: { body: "bodyInsufficientEvidence", refineBody: "refineBody" },
};

export interface NotEligibleExampleTopic {
  name: string;
  /** Already live-verified eligible (docs/OPEN_RISKS.md #19/#27, `/admin/example-questions`) — safe to hold up as a working template. */
  examples: string[];
}

export function NotEligibleNotice({
  dict,
  locale,
  exampleTopic,
  reason = "insufficient_depth",
  seedStudy,
}: {
  dict: Dictionary;
  locale: Locale;
  /** The primary domain this search was run against, if any — omitted for the rare not-eligible-with-no-domain edge case. */
  exampleTopic?: NotEligibleExampleTopic | null;
  /** Defaults to the original generic copy (insufficient_depth) for any caller that doesn't pass one. */
  reason?: NotEligibleReason;
  /**
   * The study a "compare a study you already have" search was seeded from
   * (LAUNCH_V2_QUALITY_AUDIT.md §3.1): the DOI lookup and eligibility check
   * are two separate steps, so a submitted study can be found and read
   * successfully while the broader comparison search still comes up too
   * thin overall — without this, the resulting generic "not enough
   * evidence" reads as if the submitted study itself was never found.
   * Shown with an explicit acknowledgment when present.
   */
  seedStudy?: NormalizedRecord | null;
}) {
  const copy = REASON_COPY[reason];
  return (
    <div
      role="alert"
      className="flex w-full max-w-xl flex-col gap-3 rounded-xl border border-brand-neutral-200 bg-white p-6 text-left"
    >
      <div className="flex items-start gap-2">
        <InfoIcon className="mt-1 h-5 w-5 shrink-0 text-brand-teal-600" />
        <h1 className="text-xl font-semibold text-brand-navy-900">
          {dict.notEligiblePage.heading}
        </h1>
      </div>
      {seedStudy && (
        <>
          <p className="text-sm text-brand-neutral-600">
            {dict.notEligiblePage.seedStudyAcknowledgment}
          </p>
          <SeedStudyPanel dict={dict} study={seedStudy} />
        </>
      )}
      <p className="text-sm text-brand-neutral-600">{dict.notEligiblePage[copy.body]}</p>
      <h2 className="font-semibold text-brand-navy-900">{dict.notEligiblePage.refineHeading}</h2>
      <p className="text-sm text-brand-neutral-600">{dict.notEligiblePage[copy.refineBody]}</p>
      {exampleTopic && exampleTopic.examples.length > 0 && (
        <div className="flex flex-col gap-2 border-t border-brand-neutral-100 pt-3">
          <p className="text-sm font-medium text-brand-navy-900">
            {dict.notEligiblePage.exampleQuestionsHeading.replace("{topic}", exampleTopic.name)}
          </p>
          <div className="flex flex-wrap gap-2">
            {exampleTopic.examples.slice(0, 3).map((example) => (
              <ExampleQuestionChip key={example} question={example} locale={locale} />
            ))}
          </div>
        </div>
      )}
      <Link
        href={`/${locale}/topics`}
        className="self-start rounded-full bg-brand-navy-900 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-navy-800"
      >
        {dict.notEligiblePage.refineCta}
      </Link>
    </div>
  );
}
