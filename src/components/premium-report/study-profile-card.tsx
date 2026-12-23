import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { PremiumStudyProfile } from "@/lib/reports/premium-report";
import { SOURCE_DISPLAY_NAMES } from "@/lib/source-adapters/types";
import { StudyDesignBadge } from "./study-design-badge";

export function StudyProfileCard({
  dict,
  profile,
}: {
  dict: Dictionary;
  profile: PremiumStudyProfile;
}) {
  const fields: Array<[string, string | null]> = [
    [dict.premiumReportPage.profilePopulationLabel, profile.population],
    [dict.premiumReportPage.profileInterventionLabel, profile.intervention],
    [dict.premiumReportPage.profileOutcomeLabel, profile.outcome],
    [dict.premiumReportPage.profileResultLabel, profile.result],
    [dict.premiumReportPage.profileUncertaintyLabel, profile.uncertainty],
    [dict.premiumReportPage.profileLimitationsLabel, profile.limitations],
    [dict.premiumReportPage.profileFundingLabel, profile.fundingConflicts],
  ];
  // Red-team visual review, 2026-12-18: 7 full label+"Nicht angegeben" blocks
  // repeated per study (common when AI extraction hasn't run) made the
  // report look broken/monotonous. CLAUDE.md's evidence-integrity rule still
  // requires every unknown value to be disclosed as "Nicht angegeben" —
  // nothing here hides that — it just groups the unreported ones into one
  // line instead of repeating the same phrase 7 times, so reported fields
  // stand out and the report doesn't read as mostly empty.
  const reportedFields = fields.filter(([, value]) => value !== null);
  const notReportedFields = fields.filter(([, value]) => value === null);

  return (
    <article className="rounded-xl border border-brand-neutral-200 bg-white p-5 print:break-inside-avoid">
      <p className="font-medium text-brand-navy-900">{profile.citation}</p>
      <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-brand-neutral-600">
        {dict.premiumReportPage.profileDesignLabel}:
        <StudyDesignBadge type={profile.design} dict={dict} />
      </p>
      {/* Final-Launch-Audit L-10/BUG-04: a non-AI, structural warning —
          renders even when AI enrichment never ran, so an animal study is
          never mistaken for direct human evidence (CLAUDE.md evidence-
          integrity rule). See study-subject.ts for how this is derived. */}
      {profile.studySubject === "animal" && (
        <p className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full border border-brand-warning-600 bg-brand-warning-100 px-3 py-1 text-xs font-medium text-brand-warning-600">
          {dict.premiumReportPage.profileAnimalStudyWarning}
        </p>
      )}

      {reportedFields.length > 0 && (
        <dl className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
          {reportedFields.map(([label, value]) => (
            <div key={label}>
              <dt className="font-medium text-brand-neutral-950">{label}</dt>
              <dd className="text-brand-neutral-600">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {notReportedFields.length > 0 && (
        <p className="mt-3 text-xs italic text-brand-neutral-600">
          {dict.premiumReportPage.profileNotReportedFieldsLabel.replace(
            "{{fields}}",
            notReportedFields.map(([label]) => label).join(", "),
          )}
        </p>
      )}

      <p className="mt-3 text-xs text-brand-neutral-600">
        {dict.premiumReportPage.profileProvenanceLabel}:{" "}
        {profile.sourceUrl ? (
          <a
            href={profile.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-brand-teal-700 underline underline-offset-2"
          >
            {SOURCE_DISPLAY_NAMES[profile.source]}
          </a>
        ) : (
          SOURCE_DISPLAY_NAMES[profile.source]
        )}
        {profile.doi ? ` · DOI: ${profile.doi}` : ""}
      </p>
    </article>
  );
}
