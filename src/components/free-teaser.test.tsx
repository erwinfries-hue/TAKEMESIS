import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { TeaserData } from "@/lib/eligibility/teaser";
import type { EvidencePassportData } from "@/lib/eligibility/evidence-passport";
import { FreeTeaser } from "./free-teaser";

const dict = getDictionary("de");

const passport: EvidencePassportData = {
  confidenceLabel: "moderate",
  studyTypeDistribution: [{ type: "rct", count: 3 }],
  analysisBasisDistribution: [{ level: "abstract", count: 3 }],
  sourcesSearchedCount: 3,
  sourcesTotalCount: 4,
  publicationYearRange: { earliest: 2018, latest: 2024 },
  correctedStudyCount: 0,
  unknownIntegrityCount: 0,
  includedCount: 3,
};

const teaser: TeaserData = {
  query: "Verbessert Kreatin das Gedächtnis?",
  searchDate: "2026-01-01T00:00:00.000Z",
  candidateCount: 12,
  duplicatesRemoved: 2,
  includedCount: 3,
  studyTypeDistribution: [{ type: "rct", count: 3 }],
  topStudies: [],
  confidenceLabel: "moderate",
  sourcesUnavailable: [],
  filtersApplied: { maxAgeYears: null, studyTypes: null, studyRegions: null },
  excludedByFilterCount: 0,
};

describe("FreeTeaser share card link", () => {
  it("builds the evidence-card URL from only the user's own question, the public topic name, and the already-public confidence label", () => {
    render(
      <FreeTeaser
        dict={dict}
        locale="de"
        topicName="Lernen & Bildung"
        teaser={teaser}
        passport={passport}
        eligibilityStatus="eligible"
      />,
    );
    const link = screen.getByRole("link", { name: dict.teaserPage.shareCardCta });
    const href = link.getAttribute("href") ?? "";
    expect(href.startsWith("/api/evidence-card?")).toBe(true);

    const params = new URLSearchParams(href.split("?")[1]);
    expect(params.get("q")).toBe(teaser.query);
    expect(params.get("topic")).toBe("Lernen & Bildung");
    expect(params.get("confidence")).toBe(teaser.confidenceLabel);
    expect(params.get("locale")).toBe("de");
  });

  it("opens the share card in a new tab without granting it access to the opener (no window.opener handoff)", () => {
    render(
      <FreeTeaser
        dict={dict}
        locale="de"
        topicName="Lernen & Bildung"
        teaser={teaser}
        passport={passport}
        eligibilityStatus="eligible"
      />,
    );
    const link = screen.getByRole("link", { name: dict.teaserPage.shareCardCta });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });
});
