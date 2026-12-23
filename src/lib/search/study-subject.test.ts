import { describe, expect, it } from "vitest";
import { deriveStudySubject } from "./study-subject";
import { makeRecord } from "./test-fixtures";

describe("deriveStudySubject", () => {
  it("returns 'animal' when the MeSH headings include 'Animals' (not 'Humans')", () => {
    const record = makeRecord({
      meshHeadings: ["Animals", "Swine", "Heart Function"],
      title: "Stem cell therapy improves cardiac function",
      abstract: null,
    });
    expect(deriveStudySubject(record)).toBe("animal");
  });

  it("returns 'human' when the MeSH headings include 'Humans' (not 'Animals')", () => {
    const record = makeRecord({
      meshHeadings: ["Humans", "Adult", "Creatine"],
      title: "Creatine supplementation in adults",
      abstract: null,
    });
    expect(deriveStudySubject(record)).toBe("human");
  });

  it("prefers the MeSH 'Animals' signal even if an animal-model word also appears in the title (MeSH checked first, more reliable)", () => {
    const record = makeRecord({
      meshHeadings: ["Animals"],
      title: "A study in mice",
    });
    expect(deriveStudySubject(record)).toBe("animal");
  });

  it("is case-insensitive and trims whitespace on MeSH headings", () => {
    const record = makeRecord({ meshHeadings: [" animals "] });
    expect(deriveStudySubject(record)).toBe("animal");
  });

  it("falls back to title/abstract keywords when there are no MeSH headings (e.g. OpenAlex/Crossref)", () => {
    const record = makeRecord({
      meshHeadings: undefined,
      title: "Effect of creatine on IGF-I in a porcine model",
      abstract: null,
    });
    expect(deriveStudySubject(record)).toBe("animal");
  });

  it("catches 'pig'/'swine' — the real Testblock 2 case this fix targets — even though relevance.ts's narrower animal-production filter deliberately excludes it", () => {
    const record = makeRecord({
      meshHeadings: undefined,
      title: "Growth of the Young Pig",
      abstract: null,
    });
    expect(deriveStudySubject(record)).toBe("animal");
  });

  it("detects an animal-context phrase even without a bare species word", () => {
    const record = makeRecord({
      meshHeadings: undefined,
      title: "Cardiac regeneration in a mouse model of infarction",
      abstract: null,
    });
    expect(deriveStudySubject(record)).toBe("animal");
  });

  it("returns 'human' from title/abstract keywords when no animal terms are present", () => {
    const record = makeRecord({
      meshHeadings: undefined,
      title: "Effect of creatine supplementation in healthy adults",
      abstract: "Patients received creatine or placebo for 8 weeks.",
    });
    expect(deriveStudySubject(record)).toBe("human");
  });

  it("returns 'unknown' rather than guessing when there is no MeSH data and no clear keyword signal either way", () => {
    const record = makeRecord({
      meshHeadings: undefined,
      title: "A scoping review of creatine supplementation",
      abstract: null,
    });
    expect(deriveStudySubject(record)).toBe("unknown");
  });

  it("returns 'unknown' for a record with no title or abstract at all", () => {
    const record = makeRecord({ meshHeadings: undefined, title: null, abstract: null });
    expect(deriveStudySubject(record)).toBe("unknown");
  });
});
