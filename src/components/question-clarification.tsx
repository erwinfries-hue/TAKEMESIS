import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { TopicRiskProfile } from "@/content/topics";
import {
  AGE_FILTER_OPTIONS,
  STUDY_REGION_FILTER_IDS,
  STUDY_TYPE_GROUP_IDS,
  type StudyRegionFilterId,
  type StudyTypeGroupId,
} from "@/lib/search/filters";

export interface CandidateOption {
  slug: string;
  name: string;
  riskProfile: TopicRiskProfile;
}

const STUDY_TYPE_GROUP_LABEL_KEY: Record<StudyTypeGroupId, keyof Dictionary["searchFilters"]> = {
  reviews: "groupReviews",
  rct: "groupRct",
  observational: "groupObservational",
  other: "groupOther",
};

const AGE_OPTION_LABEL_KEY: Record<(typeof AGE_FILTER_OPTIONS)[number], keyof Dictionary["searchFilters"]> = {
  5: "age5",
  10: "age10",
  15: "age15",
};

const STUDY_REGION_LABEL_KEY: Record<StudyRegionFilterId, keyof Dictionary["searchFilters"]> = {
  europe: "regionEurope",
  north_america: "regionNorthAmerica",
  latin_america: "regionLatinAmerica",
  middle_east: "regionMiddleEast",
  africa: "regionAfrica",
  asia: "regionAsia",
  oceania: "regionOceania",
  not_reported: "regionNotReported",
};

/**
 * Below this, flag the estimate as "very few" rather than showing the bare
 * number. Deliberately well above the real eligibility floor
 * (ELIGIBLE_MIN_RESULT_BEARING_STUDIES = 5, eligibility.ts): this raw
 * OpenAlex count is pre-relevance-screening and pre-deduplication, so the
 * real pipeline keeps only a fraction of it — a raw count near 5 would
 * almost certainly end up "not enough evidence" after screening.
 */
const LOW_HIT_COUNT_THRESHOLD = 20;

/**
 * Plain GET form (no client JS needed): confirming navigates to
 * /search?q=...&domain=... so the server component can run the real search
 * pipeline for the chosen domain. No local "confirmed" UI state anymore —
 * the result of confirming is a real search, not a placeholder message.
 */
export function QuestionClarification({
  dict,
  question,
  candidates,
  fallbackTopics,
  doi,
  claimOriginal,
  claimSubClaims,
  translatedQuery,
  estimatedHitCount,
  untranslatedTerms,
}: {
  dict: Dictionary;
  question: string;
  candidates: CandidateOption[];
  fallbackTopics: CandidateOption[];
  /** Set only in the "compare a study you already have" flow — carried through confirmation so the final search can exclude the seed study from its own comparison list. */
  doi?: string;
  /** Set only for a Claim Auditor report (LAUNCH_V2_PLAN.md PKG-10) — same carry-through pattern as `doi`, so confirming a domain doesn't lose the user's original claim text or its decomposed sub-claims. */
  claimOriginal?: string;
  claimSubClaims?: string[];
  /**
   * The actual translated search terms and a rough pre-search hit-count
   * estimate (LAUNCH_V2_QUALITY_AUDIT.md §1.6) — optional so this component
   * still renders (just without the estimate section) for the Claim
   * Auditor's own confirmation flow, which doesn't compute one of these.
   */
  translatedQuery?: string;
  estimatedHitCount?: number | null;
  /**
   * Meaningful question words that couldn't be matched to a scientific term
   * (LAUNCH_V2_QUALITY_AUDIT.md §1.2 follow-up, live example 2026-12-18:
   * "erfolgreich" had no dictionary entry while its near-synonym "wirksam"
   * did). Not an error — many of these are legitimate terms (ingredient
   * names, etc.) that still match fine — just a transparency hint shown
   * alongside the translated query above, so a user can notice and rephrase
   * before running the full search rather than only learning about it from
   * a "not enough evidence" result afterward.
   */
  untranslatedTerms?: string[];
}) {
  const options = candidates.length > 0 ? candidates : fallbackTopics;

  return (
    <form
      method="get"
      action="/search"
      className="flex w-full max-w-xl flex-col gap-4 rounded-xl border border-brand-neutral-200 bg-white p-6 text-left"
    >
      {doi && <input type="hidden" name="doi" value={doi} />}
      {claimOriginal && <input type="hidden" name="claimOriginal" value={claimOriginal} />}
      {claimSubClaims?.map((subClaim) => (
        <input key={subClaim} type="hidden" name="claimSubClaim" value={subClaim} />
      ))}
      <h2 className="text-lg font-semibold text-brand-navy-900">
        {candidates.length > 0
          ? dict.searchPage.clarificationHeading
          : dict.searchPage.notClassifiedHeading}
      </h2>
      <p className="text-sm text-brand-neutral-600">
        {candidates.length > 0
          ? dict.searchPage.clarificationIntro
          : dict.searchPage.notClassifiedBody}
      </p>

      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-brand-neutral-950">{dict.searchPage.editQuestionLabel}</span>
        <input
          type="text"
          name="q"
          defaultValue={question}
          className="rounded-lg border border-brand-neutral-200 p-2 text-sm"
        />
      </label>

      {translatedQuery && (
        <p className="text-xs text-brand-neutral-600">
          {dict.searchPage.translatedQueryLabel.replace("{{query}}", translatedQuery)}
        </p>
      )}
      {typeof estimatedHitCount === "number" && (
        <p
          className={`text-xs ${
            estimatedHitCount < LOW_HIT_COUNT_THRESHOLD
              ? "text-brand-warning-600"
              : "text-brand-neutral-600"
          }`}
        >
          {estimatedHitCount < LOW_HIT_COUNT_THRESHOLD
            ? dict.searchPage.estimatedHitCountLow
            : dict.searchPage.estimatedHitCountLabel.replace(
                "{{count}}",
                String(estimatedHitCount),
              )}
        </p>
      )}
      {untranslatedTerms && untranslatedTerms.length > 0 && (
        <p className="text-xs text-brand-warning-600">
          {dict.searchPage.untranslatedTermsLabel.replace(
            "{{terms}}",
            untranslatedTerms.join(", "),
          )}
        </p>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">{dict.searchPage.clarificationHeading}</legend>
        {/* Only pre-check the first box when it's the classifier's actual top guess
            (candidates.length > 0). When nothing matched and options is the full
            fallbackTopics list, index 0 is just whichever topic sorts first — not a
            recommendation — so nothing should be preselected (live bug, 2026-08-05). */}
        {options.map((option, index) => (
          <label
            key={option.slug}
            className="flex items-center gap-2 rounded-lg border border-brand-neutral-200 px-3 py-2 text-sm has-[:checked]:border-brand-teal-600 has-[:checked]:bg-brand-teal-100"
          >
            <input
              type="checkbox"
              name="domain"
              value={option.slug}
              defaultChecked={candidates.length > 0 && index === 0}
              className="h-4 w-4 rounded border-brand-neutral-200 text-brand-teal-600 focus:ring-brand-teal-400"
            />
            {option.name}
          </label>
        ))}
      </fieldset>
      <p className="text-xs text-brand-neutral-600">{dict.searchPage.clarificationMultiSelectHint}</p>

      <div className="flex flex-col gap-3 border-t border-brand-neutral-200 pt-4">
        <h3 className="text-sm font-semibold text-brand-navy-900">{dict.searchFilters.heading}</h3>

        <label className="flex flex-wrap items-center gap-2 text-sm text-brand-neutral-950">
          {dict.searchFilters.ageLabel}
          <select
            name="maxAgeYears"
            defaultValue=""
            className="rounded-lg border border-brand-neutral-200 px-2 py-1 text-sm"
          >
            <option value="">{dict.searchFilters.ageNoLimit}</option>
            {AGE_FILTER_OPTIONS.map((years) => (
              <option key={years} value={years}>
                {dict.searchFilters[AGE_OPTION_LABEL_KEY[years]]}
              </option>
            ))}
          </select>
        </label>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm text-brand-neutral-950">
            {dict.searchFilters.studyTypeHeading}
          </legend>
          {STUDY_TYPE_GROUP_IDS.map((groupId) => (
            <label key={groupId} className="flex items-center gap-2 text-sm text-brand-neutral-600">
              <input
                type="checkbox"
                name="studyTypeGroup"
                value={groupId}
                defaultChecked
                className="h-4 w-4 rounded border-brand-neutral-200 text-brand-teal-600 focus:ring-brand-teal-400"
              />
              {dict.searchFilters[STUDY_TYPE_GROUP_LABEL_KEY[groupId]]}
            </label>
          ))}
        </fieldset>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm text-brand-neutral-950">
            {dict.searchFilters.regionHeading}
          </legend>
          {STUDY_REGION_FILTER_IDS.map((regionId) => (
            <label key={regionId} className="flex items-center gap-2 text-sm text-brand-neutral-600">
              <input
                type="checkbox"
                name="studyRegion"
                value={regionId}
                defaultChecked
                className="h-4 w-4 rounded border-brand-neutral-200 text-brand-teal-600 focus:ring-brand-teal-400"
              />
              {dict.searchFilters[STUDY_REGION_LABEL_KEY[regionId]]}
            </label>
          ))}
          <p className="text-xs text-brand-neutral-600">{dict.searchFilters.regionNote}</p>
        </fieldset>

        <p className="text-xs text-brand-neutral-600">{dict.searchFilters.note}</p>
      </div>

      <button
        type="submit"
        className="self-start rounded-full bg-brand-navy-900 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-navy-800"
      >
        {dict.searchPage.confirmButton}
      </button>
    </form>
  );
}
