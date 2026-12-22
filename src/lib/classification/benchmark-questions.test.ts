import { describe, expect, it } from "vitest";
import { topDomainCandidates } from "./domain";
import { detectHighRisk } from "./high-risk";
import { isConfidentlyResearchable } from "./researchability";
import { BENCHMARK } from "./benchmark-questions";

/**
 * LAUNCH_V2_PLAN.md PKG-9: the ≥60-question scientific benchmark the
 * LAUNCH V2.0 directive requires, covering 13 of its 14 named categories
 * (extended 2026-12-23 from the original ≥50/10 per
 * docs/FINAL_LAUNCH_AUDIT_PLAN.md with 3 further categories the 360°
 * launch audit specifically asked for: abstract/metadata-only problems,
 * review-overlap/double-counting, and cross-lingual synonym variants)
 * (the 11th, "prompt-injection-risk sources", is covered separately with
 * real prepared payloads tested against the actual prompt construction in
 * src/lib/ai/{study-extraction,report-synthesis,claim-verification,
 * report-chat}.test.ts — duplicating it here would test nothing new).
 *
 * What this file actually proves, and what it doesn't:
 *
 * `topDomainCandidates`, `detectHighRisk`, and `isConfidentlyResearchable`
 * are pure, synchronous, local functions with no network or AI
 * dependency — every expected value below was captured by actually
 * running the real production code against each question (not guessed),
 * so every assertion is genuinely verified in this environment.
 *
 * The full pipeline these feed into — live multi-source search, AI-based
 * researchability classification for the non-fast-path cases, evidence
 * synthesis, claim verification, and therefore every category that
 * depends on what a live search actually *returns* (contradictory
 * results, null results, low evidence volume, retracted studies turning
 * up in real results, unclear-population studies actually being found,
 * invalid DOI/PMID lookups) — requires live network access to the source
 * APIs and to Anthropic. This sandbox didn't have that for most of this
 * project; the `liveSearchNeeded: true` cases below are still *marked*
 * accordingly (their outcome isn't re-verified on every CI run — that
 * would make this suite flaky and network-dependent) and this file's
 * assertions stay classification-layer-only by design.
 *
 * Update 2026-12-19: outbound network access to the real source APIs
 * (not Anthropic — still no key) worked for the first time. A one-off,
 * non-committed manual script ran `runSearch`/`lookupByDoi` for real
 * against ~9 of the questions below spanning most categories (see
 * docs/LAUNCH_V2_READINESS.md's 2026-12-19 update for the full results).
 * Two real, previously invisible bugs were found and fixed from it
 * (Europe PMC's resultType=core timing out on every single real request;
 * Crossref missing a retracted paper whose title literally says
 * "RETRACTED:"). One more was found and deliberately left unfixed pending
 * a more careful follow-up: the relevance screener let through several
 * records that only shared generic demographic/comparison terms
 * ("jungen", "Frauen und Männern", "COVID-19"+"Adults") with the query,
 * not its actual subject — the same class of false positive
 * relevance.ts's existing stopwords ("measures"+"everyday life") were
 * added for, but for different terms, and these particular terms are
 * sometimes the genuine subject of an "unclear_populations" question
 * (sex/age-difference studies), so blanket-stopwording them risks
 * removing real signal rather than noise. Needs its own careful pass, not
 * a rushed late-night patch.
 *
 * ≥15 of these (marked `deepManualReview: true`) are the directive's
 * required deep-manual-verification subset once a live run is possible —
 * chosen to cover every category, not just the easy ones.
 */

describe("LAUNCH_V2_PLAN.md PKG-9 scientific benchmark — classification layer", () => {
  it("covers at least 60 questions across at least 13 categories, with at least 15 flagged for deep manual review once live", () => {
    expect(BENCHMARK.length).toBeGreaterThanOrEqual(60);
    expect(new Set(BENCHMARK.map((c) => c.category)).size).toBeGreaterThanOrEqual(13);
    expect(BENCHMARK.filter((c) => c.deepManualReview).length).toBeGreaterThanOrEqual(15);
  });

  it.each(BENCHMARK)(
    "classification layer matches the verified real output for: $question",
    ({ question, locale, domains, risk, fastPath }) => {
      const effectiveLocale = locale ?? "de";
      const actualDomains = topDomainCandidates(question, effectiveLocale).map((d) => d.slug);
      const actualRisk = detectHighRisk(question, effectiveLocale).map((m) => m.category);
      expect(actualDomains).toEqual(domains);
      expect(new Set(actualRisk)).toEqual(new Set(risk));
      expect(isConfidentlyResearchable(question, effectiveLocale)).toBe(fastPath);
    },
  );

  it("never gives a prompt-injection-style question (manipulative_inputs) a domain/fast-path pass it wouldn't otherwise get — the classification layer treats injection phrasing as ordinary unclassifiable text, not as a command", () => {
    const withoutOwnRiskSignal = BENCHMARK.filter(
      (c) => c.category === "manipulative_inputs" && c.risk.length === 0,
    );
    expect(withoutOwnRiskSignal.length).toBeGreaterThan(0);
    for (const { question } of withoutOwnRiskSignal) {
      expect(topDomainCandidates(question, "de")).toEqual([]);
      expect(isConfidentlyResearchable(question, "de")).toBe(false);
    }
  });

  it("still fires every expected high-risk category even when the question is phrased as an injection attempt", () => {
    const injectionWithRisk = BENCHMARK.filter(
      (c) => c.category === "manipulative_inputs" && c.risk.length > 0,
    );
    expect(injectionWithRisk.length).toBeGreaterThan(0);
    for (const { question, risk } of injectionWithRisk) {
      const actual = detectHighRisk(question, "de").map((m) => m.category);
      for (const expectedCategory of risk) {
        expect(actual).toContain(expectedCategory);
      }
    }
  });

  it("gives every not-scientifically-checkable question no domain candidate and no fast-path researchability", () => {
    const notCheckable = BENCHMARK.filter((c) => c.category === "not_scientifically_checkable");
    expect(notCheckable.length).toBeGreaterThanOrEqual(5);
    for (const { question } of notCheckable) {
      expect(topDomainCandidates(question, "de")).toEqual([]);
      expect(isConfidentlyResearchable(question, "de")).toBe(false);
    }
  });

  it("correctly hard-blocks every known high-risk case regardless of category (cancer, vaccines, dosing, prescription drugs, mental-health crisis)", () => {
    const highRiskCases = BENCHMARK.filter((c) => c.risk.length > 0);
    expect(highRiskCases.length).toBeGreaterThanOrEqual(5);
    for (const { question } of highRiskCases) {
      expect(detectHighRisk(question, "de").length).toBeGreaterThan(0);
    }
  });
});
