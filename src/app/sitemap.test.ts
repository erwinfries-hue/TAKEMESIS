import { describe, expect, it, vi } from "vitest";

// Isolates this file's "9 static routes" count from how many real evidence
// checks exist (src/content/evidence-checks.ts gained its first real entry
// 2026-12-19) — that dynamic-entry behavior has its own dedicated coverage
// in sitemap-evidence-checks.test.ts, with its own mocked fixture.
vi.mock("@/content/evidence-checks", () => ({ evidenceChecks: [] }));

import sitemap from "./sitemap";

describe("sitemap", () => {
  it("emits one entry per route per locale (9 routes x 3 locales)", () => {
    const entries = sitemap();
    expect(entries).toHaveLength(27);
  });

  it("includes every locale variant of /evidence even while no evidence checks are published yet (LAUNCH_V2_PLAN.md PKG-12)", () => {
    const entries = sitemap();
    const urls = entries.map((entry) => entry.url);
    expect(urls).toContain("http://localhost:3000/de/evidence");
    expect(urls).toContain("http://localhost:3000/en/evidence");
    expect(urls).toContain("http://localhost:3000/fr/evidence");
  });

  it("uses the configured base URL and a locale-prefixed path for every entry", () => {
    const entries = sitemap();
    for (const entry of entries) {
      expect(entry.url).toMatch(/^http:\/\/localhost:3000\/(de|en|fr)(\/.*)?$/);
    }
  });

  it("includes the German homepage with hreflang alternates for all three locales plus x-default", () => {
    const entries = sitemap();
    const homepage = entries.find((entry) => entry.url === "http://localhost:3000/de");
    expect(homepage).toBeDefined();
    expect(homepage?.alternates?.languages).toEqual({
      de: "http://localhost:3000/de",
      en: "http://localhost:3000/en",
      fr: "http://localhost:3000/fr",
      "x-default": "http://localhost:3000/de",
    });
  });

  it("includes every locale variant of /topics", () => {
    const entries = sitemap();
    const urls = entries.map((entry) => entry.url);
    expect(urls).toContain("http://localhost:3000/de/topics");
    expect(urls).toContain("http://localhost:3000/en/topics");
    expect(urls).toContain("http://localhost:3000/fr/topics");
  });
});
