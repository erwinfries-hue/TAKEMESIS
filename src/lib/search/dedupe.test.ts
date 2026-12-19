import { describe, expect, it } from "vitest";
import { dedupeRecords } from "./dedupe";
import { makeRecord } from "./test-fixtures";

describe("dedupeRecords", () => {
  it("merges records sharing a DOI across sources, regardless of URL formatting", () => {
    const a = makeRecord({ source: "openalex", doi: "https://doi.org/10.1/ABC" });
    const b = makeRecord({ source: "crossref", doi: "10.1/abc" });

    const result = dedupeRecords([a, b]);
    expect(result.records).toHaveLength(1);
    expect(result.duplicatesRemoved).toBe(1);
    expect(result.records[0].mergedFromSources.sort()).toEqual(["crossref", "openalex"]);
  });

  it("merges records with no DOI by normalized title + year", () => {
    const a = makeRecord({ doi: null, title: "Active Recall Improves Retention!", year: 2019 });
    const b = makeRecord({ doi: null, title: "active recall improves retention", year: 2019 });
    const c = makeRecord({ doi: null, title: "active recall improves retention", year: 2021 });

    const result = dedupeRecords([a, b, c]);
    expect(result.records).toHaveLength(2);
    expect(result.duplicatesRemoved).toBe(1);
  });

  it("never collides records that have neither DOI nor title", () => {
    const a = makeRecord({ doi: null, title: null, source: "ncbi_pubmed", sourceId: "1" });
    const b = makeRecord({ doi: null, title: null, source: "ncbi_pubmed", sourceId: "2" });

    const result = dedupeRecords([a, b]);
    expect(result.records).toHaveLength(2);
    expect(result.duplicatesRemoved).toBe(0);
  });

  it("fills in missing fields from the duplicate rather than discarding data", () => {
    const withAbstract = makeRecord({
      doi: "10.1/x",
      abstract: "A real abstract.",
      dataCompleteness: "abstract",
      authors: [],
    });
    const withAuthors = makeRecord({
      doi: "10.1/x",
      abstract: null,
      dataCompleteness: "metadata_only",
      authors: ["Real Author"],
    });

    const result = dedupeRecords([withAuthors, withAbstract]);
    expect(result.records).toHaveLength(1);
    const merged = result.records[0].record;
    expect(merged.abstract).toBe("A real abstract.");
    expect(merged.authors).toEqual(["Real Author"]);
    expect(merged.dataCompleteness).toBe("abstract");
  });

  it("keeps the best (lowest) providerRank across sources that both returned the same work (research-quality analysis 2026-12-19) — being ranked highly by any one source is a positive signal", () => {
    const rankedLow = makeRecord({ doi: "10.1/x", providerRank: 9 });
    const rankedHigh = makeRecord({ doi: "10.1/x", providerRank: 2 });

    const result = dedupeRecords([rankedLow, rankedHigh]);
    expect(result.records[0].record.providerRank).toBe(2);
  });

  it("falls back to whichever side actually has a providerRank, and to undefined if neither does", () => {
    const withRank = makeRecord({ doi: "10.1/y", providerRank: 5 });
    const withoutRank = makeRecord({ doi: "10.1/y", providerRank: undefined });
    expect(dedupeRecords([withoutRank, withRank]).records[0].record.providerRank).toBe(5);
    expect(dedupeRecords([withRank, withoutRank]).records[0].record.providerRank).toBe(5);

    const neitherA = makeRecord({ doi: "10.1/z" });
    const neitherB = makeRecord({ doi: "10.1/z" });
    expect(dedupeRecords([neitherA, neitherB]).records[0].record.providerRank).toBeUndefined();
  });

  it("fills in meshHeadings from the duplicate when the primary record has none (decision #6 study-region filter)", () => {
    const withoutMesh = makeRecord({ doi: "10.1/z", source: "openalex" });
    const withMesh = makeRecord({ doi: "10.1/z", source: "europe_pmc", meshHeadings: ["Germany"] });

    const result = dedupeRecords([withoutMesh, withMesh]);
    expect(result.records[0].record.meshHeadings).toEqual(["Germany"]);
  });

  it("never lets a 'retracted' flag from one source be hidden by another source's 'unknown'", () => {
    const flagged = makeRecord({ doi: "10.1/y", retractionStatus: "retracted" });
    const unflagged = makeRecord({ doi: "10.1/y", retractionStatus: "unknown" });

    const result1 = dedupeRecords([flagged, unflagged]);
    expect(result1.records[0].record.retractionStatus).toBe("retracted");

    const result2 = dedupeRecords([unflagged, flagged]);
    expect(result2.records[0].record.retractionStatus).toBe("retracted");
  });

  it("returns zero duplicates removed and every record when nothing matches", () => {
    const records = [makeRecord(), makeRecord(), makeRecord()];
    const result = dedupeRecords(records);
    expect(result.records).toHaveLength(3);
    expect(result.duplicatesRemoved).toBe(0);
  });
});
