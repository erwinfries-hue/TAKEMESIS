import { describe, expect, it, vi } from "vitest";
import fixture from "./fixtures/eric-search.json";
import { ericAdapter } from "./eric";

function mockFetchReturning(body: unknown, ok = true, status = 200) {
  return vi.fn().mockResolvedValue({
    ok,
    status,
    json: async () => body,
  } as Response);
}

describe("ericAdapter.search", () => {
  it("normalizes ERIC documents into NormalizedRecord shape (real response shape live-verified 2026-12-19, research-quality analysis)", async () => {
    vi.stubGlobal("fetch", mockFetchReturning(fixture));

    const records = await ericAdapter.search({ query: "spaced repetition", limit: 15 });
    expect(records).toHaveLength(2);

    const [first, second] = records;
    expect(first.source).toBe("eric");
    expect(first.sourceId).toBe("EJ1464578");
    expect(first.title).toContain("Spaced Repetition Learning Games");
    expect(first.authors).toEqual(["Fixture Author A", "Fixture Author B"]);
    expect(first.year).toBe(2014);
    expect(first.publicationType).toBe("systematic_review");
    expect(first.abstract).toContain("spaced repetition algorithms");
    expect(first.dataCompleteness).toBe("abstract");
    expect(first.subjectConcepts).toEqual(["Repetition", "Educational Games", "Algorithms"]);
    expect(first.sourceUrl).toBe("https://eric.ed.gov/?id=EJ1464578");

    // ERIC's schema has no DOI field and no clean journal-name field at all
    // (only a messy "publisher" string with mailing-address boilerplate) —
    // never guessed, both stay null.
    expect(first.doi).toBeNull();
    expect(first.venue).toBeNull();

    expect(second.authors).toEqual([]);
    expect(second.abstract).toBeNull();
    expect(second.dataCompleteness).toBe("metadata_only");
    expect(second.retractionStatus).toBe("unknown");
    expect(second.isOpenAccess).toBeNull();

    vi.unstubAllGlobals();
  });

  it("requests the real ERIC endpoint with search/format/rows params", async () => {
    const fetchImpl = mockFetchReturning(fixture);
    vi.stubGlobal("fetch", fetchImpl);

    await ericAdapter.search({ query: "spaced repetition", limit: 10 });
    const url = new URL(fetchImpl.mock.calls[0][0] as string);
    expect(url.searchParams.get("search")).toBe("spaced repetition");
    expect(url.searchParams.get("format")).toBe("json");
    expect(url.searchParams.get("rows")).toBe("10");

    vi.unstubAllGlobals();
  });

  it("degrades safely (throws a typed error) when the source is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
    await expect(ericAdapter.search({ query: "x" })).rejects.toMatchObject({ source: "eric" });
    vi.unstubAllGlobals();
  });
});

describe("ericAdapter.checkStatus", () => {
  it("reports ok when the API responds", async () => {
    vi.stubGlobal("fetch", mockFetchReturning(fixture));
    const status = await ericAdapter.checkStatus();
    expect(status.ok).toBe(true);
    expect(status.source).toBe("eric");
    vi.unstubAllGlobals();
  });

  it("reports not ok when the API is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    const status = await ericAdapter.checkStatus();
    expect(status.ok).toBe(false);
    vi.unstubAllGlobals();
  });
});
