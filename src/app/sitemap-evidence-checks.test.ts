import { describe, expect, it, vi } from "vitest";

vi.mock("@/content/evidence-checks", () => ({
  evidenceChecks: [
    {
      slug: "kreatin-gedaechtnis",
      verdict: "insufficient_evidence",
      sources: [],
      lastUpdated: "2026-01-01",
      de: { question: "Q", shortAnswer: "A", keyLimitation: "L" },
      en: { question: "Q", shortAnswer: "A", keyLimitation: "L" },
      fr: { question: "Q", shortAnswer: "A", keyLimitation: "L" },
    },
  ],
}));

import sitemap from "./sitemap";

describe("sitemap — with a published evidence check (LAUNCH_V2_PLAN.md PKG-12)", () => {
  it("adds one entry per locale for each published evidence check, driven by real content only", () => {
    const entries = sitemap();
    const urls = entries.map((entry) => entry.url);
    expect(urls).toContain("http://localhost:3000/de/evidence/kreatin-gedaechtnis");
    expect(urls).toContain("http://localhost:3000/en/evidence/kreatin-gedaechtnis");
    expect(urls).toContain("http://localhost:3000/fr/evidence/kreatin-gedaechtnis");
  });
});
