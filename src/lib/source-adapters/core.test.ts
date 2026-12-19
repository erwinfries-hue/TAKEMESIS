import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env/server", () => ({
  serverEnv: { CORE_BASE_URL: "https://api.core.ac.uk/v3", CORE_API_KEY: "test-core-key" },
}));

import fixture from "./fixtures/core-search.json";
import { coreAdapter } from "./core";

function mockFetchReturning(body: unknown, ok = true, status = 200) {
  return vi.fn().mockResolvedValue({
    ok,
    status,
    json: async () => body,
  } as Response);
}

describe("coreAdapter.search", () => {
  it("normalizes CORE works into NormalizedRecord shape (real response shape live-verified 2026-12-19 against the real, authenticated v3 API, after a non-academic key was provided)", async () => {
    vi.stubGlobal("fetch", mockFetchReturning(fixture));

    const records = await coreAdapter.search({ query: "creatine muscle growth", limit: 15 });
    expect(records).toHaveLength(2);

    const [first, second] = records;
    expect(first.source).toBe("core");
    expect(first.sourceId).toBe("3962371");
    expect(first.title).toContain("Interactions of Aging, Overload, and Creatine Supplementation");
    expect(first.authors).toEqual(["Brooks, Naomi", "Hikida, Robert S."]);
    expect(first.doi).toBe("10.4061/2011/393416");
    expect(first.year).toBe(2011);
    expect(first.venue).toBe("Journal of Aging Research");
    expect(first.abstract).toContain("Attenuation of age-related sarcopenia");
    expect(first.isOpenAccess).toBe(true);
    expect(first.subjectConcepts).toEqual([]);
    expect(first.sourceUrl).toBe("https://core.ac.uk/works/3962371");
    // CORE is the first adapter in this codebase that can set "full_text" —
    // a real downloadable PDF link exists for this fixture record.
    expect(first.dataCompleteness).toBe("full_text");
    expect(first.citationCount).toBe(215);

    expect(second.authors).toEqual([]);
    expect(second.citationCount).toBeUndefined();
    expect(second.abstract).toBeNull();
    expect(second.venue).toBeNull();
    expect(second.subjectConcepts).toEqual([]);
    expect(second.sourceUrl).toBe("https://core.ac.uk/works/222222222");
    expect(second.dataCompleteness).toBe("metadata_only");

    vi.unstubAllGlobals();
  });

  it("falls back to venue: null when neither journals[].title nor publisher is present", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetchReturning({ totalHits: 1, results: [{ id: 1, title: "No venue info" }] }),
    );
    const [record] = await coreAdapter.search({ query: "x" });
    expect(record.venue).toBeNull();
    vi.unstubAllGlobals();
  });

  it("falls back to the publisher when no journal title is present", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetchReturning({
        totalHits: 1,
        results: [{ id: 1, title: "Publisher fallback", publisher: "Wiley", journals: [{ title: null }] }],
      }),
    );
    const [record] = await coreAdapter.search({ query: "x" });
    expect(record.venue).toBe("Wiley");
    vi.unstubAllGlobals();
  });

  it("falls back to the core.ac.uk/works/<id> URL pattern when no 'display' link is present", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetchReturning({ totalHits: 1, results: [{ id: 42, title: "No display link" }] }),
    );
    const [record] = await coreAdapter.search({ query: "x" });
    expect(record.sourceUrl).toBe("https://core.ac.uk/works/42");
    vi.unstubAllGlobals();
  });

  it("sends the Authorization: Bearer header CORE's own docs document as the preferred auth method", async () => {
    const fetchImpl = mockFetchReturning(fixture);
    vi.stubGlobal("fetch", fetchImpl);

    await coreAdapter.search({ query: "creatine muscle growth", limit: 10 });
    const [url, options] = fetchImpl.mock.calls[0];
    expect(new URL(url as string).searchParams.get("q")).toBe("creatine muscle growth");
    expect(new URL(url as string).searchParams.get("limit")).toBe("10");
    expect((options as RequestInit).headers).toMatchObject({
      Authorization: "Bearer test-core-key",
    });

    vi.unstubAllGlobals();
  });

  it("degrades safely (throws a typed error) when the source is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
    await expect(coreAdapter.search({ query: "x" })).rejects.toMatchObject({ source: "core" });
    vi.unstubAllGlobals();
  });
});

describe("coreAdapter.checkStatus", () => {
  it("reports ok when the API responds", async () => {
    vi.stubGlobal("fetch", mockFetchReturning(fixture));
    const status = await coreAdapter.checkStatus();
    expect(status.ok).toBe(true);
    expect(status.source).toBe("core");
    vi.unstubAllGlobals();
  });
});
