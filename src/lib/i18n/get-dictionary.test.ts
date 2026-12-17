import { describe, expect, it } from "vitest";
import { getDictionary } from "./get-dictionary";

describe("getDictionary", () => {
  it("returns matching brand identity for both locales", () => {
    const de = getDictionary("de");
    const en = getDictionary("en");
    expect(de.brand.name).toBe("TEKMESIS");
    expect(en.brand.name).toBe("TEKMESIS");
    expect(de.brand.claim).toBe(en.brand.claim);
  });

  it("returns localized copy, not a shared reference", () => {
    const de = getDictionary("de");
    const en = getDictionary("en");
    expect(de.home.description).not.toBe(en.home.description);
    expect(de.footer.disclaimer).not.toBe(en.footer.disclaimer);
  });

  it("never phrases 'not convincingly supported' as 'scientifically disproven' in any locale (LAUNCH_V2_PLAN.md PKG-3)", () => {
    const forbiddenByLocale = {
      de: "widerlegt",
      en: "disprov",
      fr: "réfuté",
    } as const;
    for (const locale of ["de", "en", "fr"] as const) {
      const descriptions = getDictionary(locale).premiumReportPage.evidenceVerdictDescriptions;
      const forbidden = forbiddenByLocale[locale];
      // The forbidden word may appear only inside the "not_convincing"
      // description, and only to explicitly deny it — never standalone,
      // and never attached to any of the other four verdicts.
      for (const [verdict, description] of Object.entries(descriptions)) {
        if (verdict === "not_convincing") continue;
        expect(description.toLowerCase()).not.toContain(forbidden);
      }
      expect(descriptions.not_convincing.toLowerCase()).toContain(forbidden);
    }
  });
});
