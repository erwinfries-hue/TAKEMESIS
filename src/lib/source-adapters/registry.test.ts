import { describe, expect, it, vi } from "vitest";

// CORE is the one adapter in allAdapters that needs an API key just to
// build its request headers (authHeaders() throws before any fetch without
// one) — without this, checkAllSourceStatuses' "every adapter ok" test
// would always report CORE as down regardless of the mocked fetch below.
// Keeps every other adapter's real base-URL defaults (importActual) rather
// than hardcoding and risking drift from schema.ts.
vi.mock("@/lib/env/server", async () => {
  const actual = await vi.importActual<typeof import("@/lib/env/server")>("@/lib/env/server");
  return { serverEnv: { ...actual.serverEnv, CORE_API_KEY: "test-core-key" } };
});

import { topics } from "@/content/topics";
import { adaptersForTopic, adaptersForTopics, allAdapters, checkAllSourceStatuses } from "./registry";

describe("adaptersForTopic", () => {
  it("maps every one of the 12 taxonomy topics to a non-empty adapter route", () => {
    for (const topic of topics) {
      const route = adaptersForTopic(topic.slug);
      expect(route.length).toBeGreaterThan(0);
    }
  });

  it("routes health/biomedical topics through Europe PMC and NCBI first, per SOURCE_COVERAGE_MATRIX.md", () => {
    const route = adaptersForTopic("gesundheit-praevention");
    expect(route[0].capabilities.id).toBe("europe_pmc");
    expect(route[1].capabilities.id).toBe("ncbi_pubmed");
  });

  it("routes non-biomedical topics through OpenAlex first", () => {
    const route = adaptersForTopic("umwelt-nachhaltigkeit");
    expect(route[0].capabilities.id).toBe("openalex");
  });

  it("routes beziehungen-kommunikation through Europe PMC too (LAUNCH_V2_QUALITY_AUDIT.md §1.4 — real topical fit, unlike the other broad-route topics)", () => {
    const route = adaptersForTopic("beziehungen-kommunikation");
    expect(route.map((a) => a.capabilities.id)).toEqual(["openalex", "europe_pmc", "crossref", "core"]);
  });

  it("routes arbeit-produktivitaet through Europe PMC too (research-quality analysis 2026-12-19: Erwin's own 'Multitasking und Arbeitsleistung' showcase question live-tested poorly on the narrower OpenAlex+Crossref-only route — cognitive-/work-psychology literature is heavily Europe-PMC-indexed, the same real topical-fit rationale as psychologie-wohlbefinden/beziehungen-kommunikation)", () => {
    const route = adaptersForTopic("arbeit-produktivitaet");
    expect(route.map((a) => a.capabilities.id)).toEqual(["openalex", "europe_pmc", "crossref", "core"]);
  });

  it("routes lernen-bildung through Europe PMC AND ERIC (same 2026-12-19 analysis — ERIC, education-literature-specific, was the long-planned 'optional P1' in topics.ts, now built and live-verified)", () => {
    const route = adaptersForTopic("lernen-bildung");
    expect(route.map((a) => a.capabilities.id)).toEqual([
      "openalex",
      "europe_pmc",
      "crossref",
      "core",
      "eric",
    ]);
  });

  it("adds CORE to the narrower broad-route topics too, once a key was provided (research-quality analysis 2026-12-19) — real full-text/cross-domain value where topical-specific enrichment is weakest", () => {
    for (const slug of ["konsum-kaufentscheidungen", "umwelt-nachhaltigkeit"]) {
      const route = adaptersForTopic(slug);
      expect(route.map((a) => a.capabilities.id)).toEqual(["openalex", "crossref", "core"]);
    }
  });

  it("falls back to the broad route for an unknown slug instead of throwing", () => {
    expect(() => adaptersForTopic("does-not-exist")).not.toThrow();
    expect(adaptersForTopic("does-not-exist").length).toBeGreaterThan(0);
  });
});

describe("adaptersForTopics", () => {
  it("matches adaptersForTopic for a single slug", () => {
    expect(adaptersForTopics(["gesundheit-praevention"])).toEqual(
      adaptersForTopic("gesundheit-praevention"),
    );
  });

  it("unions routes across two topics without duplicating a shared source", () => {
    const combined = adaptersForTopics(["gesundheit-praevention", "lernen-bildung"]);
    const ids = combined.map((a) => a.capabilities.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining(["europe_pmc", "ncbi_pubmed", "openalex", "crossref"]));
  });

  it("returns an empty list for an empty slug list", () => {
    expect(adaptersForTopics([])).toEqual([]);
  });
});

describe("checkAllSourceStatuses", () => {
  it("returns one status per adapter", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({}),
        text: async () => "<feed></feed>",
      } as Response),
    );

    const statuses = await checkAllSourceStatuses();
    expect(statuses).toHaveLength(allAdapters.length);
    expect(statuses.every((s) => s.ok)).toBe(true);

    vi.unstubAllGlobals();
  });
});
