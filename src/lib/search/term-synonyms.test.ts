import { describe, expect, it } from "vitest";
import { areSynonyms, TERM_SYNONYM_GROUPS } from "./term-synonyms";

describe("areSynonyms", () => {
  it("treats a curated synonym pair as matching", () => {
    expect(areSynonyms("cardiovascular", "heart")).toBe(true);
    expect(areSynonyms("heart", "cardiovascular")).toBe(true);
  });

  it("treats a British/American spelling pair as matching", () => {
    expect(areSynonyms("colour", "color")).toBe(true);
    expect(areSynonyms("behaviour", "behavior")).toBe(true);
  });

  it("returns false for unrelated words", () => {
    expect(areSynonyms("cardiovascular", "sleep")).toBe(false);
  });

  it("returns false for the identical word (exact-match is the caller's job, not this one's)", () => {
    expect(areSynonyms("heart", "heart")).toBe(false);
  });

  it("returns false for a word with no entry in the table at all", () => {
    expect(areSynonyms("zauberpulver", "heart")).toBe(false);
  });

  it("merges groups that share a word transitively ('cardiac' and 'cardiovascular' are both synonyms of 'heart', so of each other too)", () => {
    expect(areSynonyms("cardiac", "cardiovascular")).toBe(true);
  });

  it("every group has at least 2 distinct words (a group of 1 would be a no-op entry)", () => {
    for (const group of TERM_SYNONYM_GROUPS) {
      expect(new Set(group).size).toBeGreaterThanOrEqual(2);
    }
  });
});
