import { describe, expect, it, vi } from "vitest";
import fixture from "./fixtures/europe-pmc-search.json";
import { europePmcAdapter } from "./europe-pmc";

/** First record's core-enrichment response — abstractText + meshHeadingList, as a real single-id lookup returns. Second record intentionally has no enrichment data (see "melatonin and sleep" fixture's second record, no DOI either). */
const enrichmentById: Record<string, unknown> = {
  "31234567": {
    resultList: {
      result: [
        {
          abstractText:
            "This randomized controlled trial evaluated melatonin's effect on sleep onset latency.",
          meshHeadingList: {
            meshHeading: [
              { descriptorName: "Humans" },
              { descriptorName: "Germany" },
              { descriptorName: "Sleep" },
            ],
          },
        },
      ],
    },
  },
  "28765432": { resultList: { result: [] } },
};

/** Routes the lite search call to `fixture` and each enrichment lookup (one per id, see europe-pmc.ts's fetchCoreEnrichment) to its matching fixture above, by reading the `EXT_ID:` the adapter put in the URL's query param — robust against Promise.allSettled's unordered concurrent calls. */
function mockFetchWithEnrichment() {
  return vi.fn().mockImplementation(async (url: string) => {
    const parsed = new URL(url);
    const query = parsed.searchParams.get("query") ?? "";
    const match = query.match(/EXT_ID:(\d+)/);
    const body = match && match[1] in enrichmentById ? enrichmentById[match[1]] : fixture;
    return { ok: true, status: 200, json: async () => body } as Response;
  });
}

describe("europePmcAdapter.search", () => {
  it("normalizes Europe PMC results into NormalizedRecord shape, enriched with abstract/dataCompleteness from the separate core lookup", async () => {
    vi.stubGlobal("fetch", mockFetchWithEnrichment());

    const records = await europePmcAdapter.search({ query: "melatonin sleep" });
    expect(records).toHaveLength(2);

    const [first, second] = records;
    expect(first.source).toBe("europe_pmc");
    expect(first.authors).toEqual(["Fixture A", "Fixture B", "Fixture C."]);
    expect(first.year).toBe(2019);
    expect(first.publicationType).toBe("rct");
    expect(first.isOpenAccess).toBe(true);
    expect(first.abstract).toContain("randomized controlled trial");
    expect(first.dataCompleteness).toBe("abstract");
    expect(first.sourceUrl).toBe("https://europepmc.org/article/MED/31234567");
    expect(first.citationCount).toBe(87);

    expect(second.abstract).toBeNull();
    expect(second.dataCompleteness).toBe("metadata_only");
    expect(second.isOpenAccess).toBe(false);
    expect(second.doi).toBeNull();
    expect(second.citationCount).toBeUndefined();

    vi.unstubAllGlobals();
  });

  it("extracts MeSH descriptor names from the core enrichment lookup, for the study-region filter", async () => {
    vi.stubGlobal("fetch", mockFetchWithEnrichment());

    const records = await europePmcAdapter.search({ query: "melatonin sleep" });
    expect(records[0].meshHeadings).toEqual(["Humans", "Germany", "Sleep"]);
    // Second record's enrichment lookup returns no result at all (see enrichmentById above).
    expect(records[1].meshHeadings).toBeUndefined();

    vi.unstubAllGlobals();
  });

  it("requests resultType=lite for the main search — live-verified 2026-12-19: resultType=core routinely took >20s against the real API, past this app's 10s timeout, so every real search request to this adapter was failing", async () => {
    const fetchImpl = mockFetchWithEnrichment();
    vi.stubGlobal("fetch", fetchImpl);

    await europePmcAdapter.search({ query: "melatonin sleep" });
    const searchCall = fetchImpl.mock.calls.find((call) => {
      const url = new URL(call[0] as string);
      return !url.searchParams.get("query")?.includes("EXT_ID:");
    });
    const url = new URL(searchCall![0] as string);
    expect(url.searchParams.get("resultType")).toBe("lite");

    vi.unstubAllGlobals();
  });

  it("scopes each enrichment lookup to EXT_ID + the record's own source and requests resultType=core (live bug found 2026-12-19: 'lite' never returns abstractText/meshHeadingList at all, which silently broke relevance screening for genuinely on-topic Europe PMC results)", async () => {
    const fetchImpl = mockFetchWithEnrichment();
    vi.stubGlobal("fetch", fetchImpl);

    await europePmcAdapter.search({ query: "melatonin sleep" });
    const enrichmentCalls = fetchImpl.mock.calls.filter((call) =>
      (new URL(call[0] as string).searchParams.get("query") ?? "").includes("EXT_ID:"),
    );
    expect(enrichmentCalls).toHaveLength(2);
    for (const call of enrichmentCalls) {
      const url = new URL(call[0] as string);
      expect(url.searchParams.get("resultType")).toBe("core");
      expect(url.searchParams.get("query")).toMatch(/^EXT_ID:\d+ AND SRC:MED$/);
    }

    vi.unstubAllGlobals();
  });

  it("degrades a single failing enrichment lookup safely — keeps the record at its lite-search metadata instead of failing the whole search (same best-effort contract as ncbi.ts's efetch enrichment)", async () => {
    const fetchImpl = vi.fn().mockImplementation(async (url: string) => {
      const query = new URL(url).searchParams.get("query") ?? "";
      if (query.includes("EXT_ID:")) {
        throw new Error("enrichment lookup failed");
      }
      return { ok: true, status: 200, json: async () => fixture } as Response;
    });
    vi.stubGlobal("fetch", fetchImpl);

    const records = await europePmcAdapter.search({ query: "melatonin sleep" });
    expect(records).toHaveLength(2);
    expect(records[0].abstract).toBeNull();
    expect(records[0].dataCompleteness).toBe("metadata_only");

    vi.unstubAllGlobals();
  });

  it("degrades safely when the main search itself is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    await expect(europePmcAdapter.search({ query: "x" })).rejects.toMatchObject({
      source: "europe_pmc",
    });
    vi.unstubAllGlobals();
  });
});
