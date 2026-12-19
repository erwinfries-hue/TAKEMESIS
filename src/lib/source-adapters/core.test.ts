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
  it("normalizes CORE works into NormalizedRecord shape (real response shape live-verified 2026-12-19, research-quality analysis — NOT a live-authenticated test, no key exists yet)", async () => {
    vi.stubGlobal("fetch", mockFetchReturning(fixture));

    const records = await coreAdapter.search({ query: "machine learning", limit: 15 });
    expect(records).toHaveLength(2);

    const [first, second] = records;
    expect(first.source).toBe("core");
    expect(first.sourceId).toBe("171513974");
    expect(first.title).toContain("Learning Curves for Decision Making");
    expect(first.authors).toEqual(["van Rijn J.N.", "Mohr F."]);
    expect(first.doi).toBe("10.1007/s10994-024-06619-7");
    expect(first.year).toBe(2024);
    expect(first.venue).toBe("Machine Learning");
    expect(first.abstract).toContain("Learning curves are a concept");
    expect(first.isOpenAccess).toBe(true);
    expect(first.subjectConcepts).toEqual(["Computer Science"]);
    expect(first.sourceUrl).toBe("https://core.ac.uk/works/171513974");
    // CORE is the first adapter in this codebase that can set "full_text" —
    // a real downloadable PDF link exists for this fixture record.
    expect(first.dataCompleteness).toBe("full_text");

    expect(second.authors).toEqual([]);
    expect(second.abstract).toBeNull();
    expect(second.venue).toBeNull();
    expect(second.subjectConcepts).toEqual([]);
    expect(second.dataCompleteness).toBe("metadata_only");

    vi.unstubAllGlobals();
  });

  it("sends the Authorization: Bearer header CORE's own docs document as the preferred auth method", async () => {
    const fetchImpl = mockFetchReturning(fixture);
    vi.stubGlobal("fetch", fetchImpl);

    await coreAdapter.search({ query: "machine learning", limit: 10 });
    const [url, options] = fetchImpl.mock.calls[0];
    expect(new URL(url as string).searchParams.get("q")).toBe("machine learning");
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
