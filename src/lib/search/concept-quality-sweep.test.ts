import { describe, expect, it } from "vitest";
import { BENCHMARK, NON_RESEARCH_CATEGORIES } from "@/lib/classification/benchmark-questions";
import { buildSearchQueryConcepts } from "./query-translation";

/**
 * Automated version of the manual "concept sweep" (2026-12-19) that found
 * two real bugs by scanning buildSearchQueryConcepts' output across the
 * full benchmark question set for suspicious tokens:
 *
 * 1. "Senior:innen"/"Held*innen" — tokenize() split on the gender-inclusive
 *    ":"/"*" separator, leaving a meaningless standalone "innen" fragment
 *    as its own concept (fixed: stripGenderInclusiveSuffixes in both
 *    query-translation.ts and relevance.ts).
 * 2. "anders" ("differently") — a generic German comparison connector that
 *    was never stopworded, so it became its own untranslated concept and
 *    coincidentally literal-matched unrelated records (fixed: added to
 *    relevance.ts's STOPWORDS).
 *
 * This test runs the same no-network, no-AI check (skipAiFallback: true)
 * permanently in CI instead of as a one-off script, so a future
 * tokenization or dictionary regression of the same class is caught
 * automatically rather than requiring another manual sweep.
 *
 * Deliberately excludes NON_RESEARCH_CATEGORIES (prompt-injection attempts,
 * trivia with no research subject, fabricated DOIs/PMIDs) — their concept
 * lists are messy by design and would just be permanent false alarms here.
 */

// Exact fragments already found and fixed once — must never reappear as a
// concept token for a real research question. Extend this list whenever a
// future manual or automated sweep finds another one.
const KNOWN_BAD_FRAGMENTS = new Set(["innen", "anders"]);

// Short (<=2 char), purely alphabetic concept tokens that are genuinely
// meaningful and have been reviewed by hand. Any other token this short is
// almost certainly a tokenization/splitting artifact (like "innen" above),
// not a real search concept — add to this list only after confirming a new
// short token is legitimate. "d" added 2026-12-23: "Vitamin D" is a real,
// specific compound, not a tokenization artifact.
const SHORT_TOKEN_ALLOWLIST = new Set(["x", "ai", "id", "iq", "ms", "d"]);

describe("search concept-quality sweep (benchmark questions)", () => {
  const researchCases = BENCHMARK.filter((benchmarkCase) => !NON_RESEARCH_CATEGORIES.has(benchmarkCase.category));

  it("covers a meaningful number of research questions", () => {
    // Guards against this suite silently losing coverage if someone moves a
    // category into NON_RESEARCH_CATEGORIES or shrinks the benchmark.
    expect(researchCases.length).toBeGreaterThanOrEqual(35);
  });

  it.each(
    researchCases.map((benchmarkCase) => [benchmarkCase.category, benchmarkCase.question, benchmarkCase.locale ?? "de"] as const),
  )(
    "produces no junk concept tokens for [%s] %s",
    async (_category, question, locale) => {
      const concepts = await buildSearchQueryConcepts(question, locale, { skipAiFallback: true });
      const flatTokens = concepts.flat();

      for (const badFragment of KNOWN_BAD_FRAGMENTS) {
        expect(
          flatTokens,
          `known-bad fragment "${badFragment}" reappeared as a concept token for: ${question}`,
        ).not.toContain(badFragment);
      }

      const suspiciousShortTokens = flatTokens.filter(
        (word) => /^[a-zäöüß]{1,2}$/.test(word) && !SHORT_TOKEN_ALLOWLIST.has(word),
      );
      expect(
        suspiciousShortTokens,
        `unexpected short concept token(s) ${JSON.stringify(suspiciousShortTokens)} for: "${question}" — ` +
          "likely a tokenization/splitting artifact rather than a real concept; " +
          "if it's genuinely meaningful, add it to SHORT_TOKEN_ALLOWLIST after review",
      ).toHaveLength(0);
    },
  );
});
