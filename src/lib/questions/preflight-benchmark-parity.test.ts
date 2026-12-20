import { describe, expect, it } from "vitest";
import type { Locale } from "@/lib/i18n/config";
import type { SourceAdapter } from "@/lib/source-adapters/types";
import { makeRecord } from "@/lib/search/test-fixtures";
import { runSearchWithAdapters } from "@/lib/search/run-search";
import { assessEligibility } from "@/lib/eligibility/eligibility";
import { topics } from "@/content/topics";
import { BENCHMARK } from "@/lib/classification/benchmark-questions";
import { runDeepQualification } from "./preflight";

/**
 * docs/EVIDENCE_QUESTION_ENGINE_PLAN.md P0.4's hard acceptance criterion:
 * "Für alle 50 Benchmark-Fragen liefert Stufe 2 exakt dasselbe
 * EligibilityStatus wie der bestehende /search-Pfad" — before Stufe 2 is
 * allowed to run against any real candidate. `runDeepQualification` wraps
 * the exact same `runSearchWithAdapters` + `assessEligibility` pair
 * `/search/page.tsx` uses, so this test gives each of the 50 benchmark
 * questions a deterministic, shared fake adapter and asserts that calling
 * the wrapper produces the identical EligibilityStatus as calling the two
 * underlying functions directly with the same inputs. This guards against
 * a future edit to runDeepQualification silently diverging from the live
 * search path (e.g. a dropped parameter, a wrong locale, extra filtering) —
 * not against the search pipeline's own real-world result quality, which
 * is covered elsewhere (benchmark-questions.test.ts, concept-quality-sweep.test.ts).
 *
 * The fake adapter's record count is a deterministic function of the
 * question text (not fixed to one branch), so this exercises eligible,
 * eligible_with_limitations and not_eligible outcomes across the 50
 * questions rather than only one of them.
 */

const LOCALE: Locale = "de";
const FALLBACK_TOPIC_SLUG = topics[0]!.slug;

function deterministicRecordCount(question: string): number {
  let sum = 0;
  for (let i = 0; i < question.length; i++) sum += question.charCodeAt(i);
  return sum % 9; // spans 0..8 — covers not_eligible, eligible_with_limitations, and eligible
}

function fakeAdapterFor(question: string): SourceAdapter {
  const count = deterministicRecordCount(question);
  const records = Array.from({ length: count }, (_, i) =>
    makeRecord({
      title: `${question} — fixture study ${i}`,
      dataCompleteness: "full_text",
      publicationType: "rct",
    }),
  );
  return {
    capabilities: { id: "openalex", name: "openalex", domainCoverage: "broad_discovery", requiresApiKey: false },
    async search() {
      return records;
    },
    async checkStatus() {
      return { source: "openalex", ok: true, checkedAt: new Date().toISOString() };
    },
  };
}

describe("runDeepQualification parity with the direct runSearchWithAdapters + assessEligibility path", () => {
  it.each(BENCHMARK)("matches for: $question", async ({ question, domains }) => {
    const topicSlug = domains[0] ?? FALLBACK_TOPIC_SLUG;
    const adapter = fakeAdapterFor(question);

    const directResult = assessEligibility(await runSearchWithAdapters(question, topicSlug, [adapter], LOCALE));
    const wrappedResult = await runDeepQualification(question, topicSlug, LOCALE, [adapter]);

    expect(wrappedResult.eligibility).toBe(directResult.status);
    expect(wrappedResult.includedCount).toBe(directResult.includedCount);
    expect(wrappedResult.resultBearingCount).toBe(directResult.resultBearingCount);
  });
});
