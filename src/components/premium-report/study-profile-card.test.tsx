import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { PremiumStudyProfile } from "@/lib/reports/premium-report";
import { StudyProfileCard } from "./study-profile-card";

const dict = getDictionary("de");

const baseProfile: PremiumStudyProfile = {
  citation: "Muster Autor:in (2022). Beispielstudie.",
  design: "rct",
  source: "openalex",
  sourceUrl: "https://openalex.org/W123",
  doi: "10.1234/example",
  dataCompleteness: "abstract",
  studySubject: "unknown",
  population: null,
  intervention: null,
  outcome: null,
  result: null,
  uncertainty: null,
  limitations: null,
  fundingConflicts: null,
};

describe("StudyProfileCard", () => {
  it("groups fields with no reported value into a single line instead of repeating 'Nicht angegeben' per field (red-team visual review, 2026-12-18)", () => {
    render(<StudyProfileCard dict={dict} profile={baseProfile} />);

    // None of the 7 field labels appear as their own "Nicht angegeben" block...
    expect(screen.queryAllByText(dict.premiumReportPage.notReported)).toHaveLength(0);
    // ...instead every label is named once in the grouped summary line.
    const summary = screen.getByText((_, el) => el?.textContent?.startsWith("Keine Angabe zu:") ?? false);
    expect(summary.textContent).toContain(dict.premiumReportPage.profilePopulationLabel);
    expect(summary.textContent).toContain(dict.premiumReportPage.profileFundingLabel);
  });

  it("shows a reported field normally and only groups the remaining unreported ones", () => {
    render(
      <StudyProfileCard
        dict={dict}
        profile={{ ...baseProfile, population: "197 Studierende" }}
      />,
    );

    expect(screen.getByText(dict.premiumReportPage.profilePopulationLabel)).toBeInTheDocument();
    expect(screen.getByText("197 Studierende")).toBeInTheDocument();
    const summary = screen.getByText((_, el) => el?.textContent?.startsWith("Keine Angabe zu:") ?? false);
    expect(summary.textContent).not.toContain(dict.premiumReportPage.profilePopulationLabel);
    expect(summary.textContent).toContain(dict.premiumReportPage.profileFundingLabel);
  });

  it("shows nothing grouped when every field is reported", () => {
    const fullyReported: PremiumStudyProfile = {
      ...baseProfile,
      population: "a",
      intervention: "b",
      outcome: "c",
      result: "d",
      uncertainty: "e",
      limitations: "f",
      fundingConflicts: "g",
    };
    render(<StudyProfileCard dict={dict} profile={fullyReported} />);

    expect(
      screen.queryByText((_, el) => el?.textContent?.startsWith("Keine Angabe zu:") ?? false),
    ).not.toBeInTheDocument();
  });

  it("shows the source's proper display name, not the raw internal id", () => {
    render(<StudyProfileCard dict={dict} profile={{ ...baseProfile, source: "ncbi_pubmed" }} />);

    expect(screen.getByText("NCBI PubMed")).toBeInTheDocument();
    expect(screen.queryByText("ncbi_pubmed")).not.toBeInTheDocument();
  });

  it("shows the non-AI animal-study warning when studySubject is 'animal' (Final-Launch-Audit L-10/BUG-04) — renders even with no AI enrichment at all", () => {
    render(<StudyProfileCard dict={dict} profile={{ ...baseProfile, studySubject: "animal" }} />);

    expect(screen.getByText(dict.premiumReportPage.profileAnimalStudyWarning)).toBeInTheDocument();
  });

  it("shows no animal-study warning when studySubject is 'human' or 'unknown'", () => {
    render(<StudyProfileCard dict={dict} profile={{ ...baseProfile, studySubject: "human" }} />);
    expect(
      screen.queryByText(dict.premiumReportPage.profileAnimalStudyWarning),
    ).not.toBeInTheDocument();

    render(<StudyProfileCard dict={dict} profile={{ ...baseProfile, studySubject: "unknown" }} />);
    expect(
      screen.queryByText(dict.premiumReportPage.profileAnimalStudyWarning),
    ).not.toBeInTheDocument();
  });
});
