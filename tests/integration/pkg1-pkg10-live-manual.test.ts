// MANUAL, NOT PART OF CI/`npm run verify`. Every case here is gated behind
// explicit env vars and skips (never fails) when they are absent — this
// file is safe to leave committed and must never silently start spending
// real Anthropic credits or hitting real networks during a normal test run.
//
// Purpose: the one isolated, real-key test run LAUNCH_V2_READINESS.md
// (section 1, "Update ... Leg den PKG-1/PKG-10-Testlauf einfach an")
// describes — exercising CLAIM_VERIFICATION_ENABLED (PKG-1) and
// CLAIM_AUDITOR_ENABLED (PKG-10) against the real Anthropic API and the
// real search pipeline, with an in-memory study cache so nothing touches
// the production Supabase instance.
//
// How to run (locally only — never set these in Vercel for this purpose):
//   RUN_LIVE_PKG1_PKG10=true \
//   ANTHROPIC_API_KEY=sk-ant-... \
//   AI_EXTRACTION_ENABLED=true \
//   CLAIM_VERIFICATION_ENABLED=true \
//   CLAIM_AUDITOR_ENABLED=true \
//   npx vitest run --project integration tests/integration/pkg1-pkg10-live-manual.test.ts
//
// The network-only step (Schritt 1's search/eligibility pipeline, no AI)
// also runs standalone with just RUN_LIVE_PKG1_PKG10=true, no Anthropic key
// required — useful to re-confirm the live source pipeline independently of
// the AI blocker.
import { describe, it, expect } from "vitest";
import { runSearch } from "@/lib/search/run-search";
import { assessEligibility } from "@/lib/eligibility/eligibility";
import { buildPremiumReportData } from "@/lib/reports/premium-report";
import { enrichPremiumReportWithAi } from "@/lib/ai/report-enrichment";
import { decomposeClaim } from "@/lib/ai/claim-decomposition";
import { getAnthropicClient } from "@/lib/ai/anthropic-client";
import { InMemoryStudyCacheRepository } from "@/lib/studies/in-memory-study-cache-repository";
import { topDomainCandidates } from "@/lib/classification/domain";

const RUN_LIVE = process.env.RUN_LIVE_PKG1_PKG10 === "true";
const HAS_AI_KEY = Boolean(process.env.ANTHROPIC_API_KEY) && process.env.AI_EXTRACTION_ENABLED === "true";

// The two historical test questions from docs/OPEN_RISKS.md (#2's
// stopword/relevance saga) — reused here so this run is directly
// comparable to that documented history, not a fresh, unvalidated example.
const TEST_QUESTIONS = [
  "Hilft Kreatin beim Muskelaufbau?",
  "Welche Wirkung hat regelmässiger Ausdauersport auf das Herz-Kreislauf-System bei Erwachsenen?",
] as const;

describe("PKG-1/PKG-10 live manual test (gated, not CI)", () => {
  it.skipIf(!RUN_LIVE)(
    "Schritt 1a (network only, no AI key needed): real runSearch -> assessEligibility for both historical questions",
    async () => {
      for (const question of TEST_QUESTIONS) {
        const [topDomain] = topDomainCandidates(question, "de");
        expect(topDomain, `no domain classified for: ${question}`).toBeDefined();

        const searchResult = await runSearch(question, topDomain!.slug, "de");
        const eligibility = assessEligibility(searchResult);

        console.info("[pkg1-manual][search]", JSON.stringify({
          question,
          domainSlug: topDomain!.slug,
          candidateCount: searchResult.candidateCount,
          includedCount: searchResult.detailed.length,
          eligibilityStatus: eligibility.status,
        }));

        expect(searchResult).toBeDefined();
      }
    },
    120_000,
  );

  it.skipIf(!RUN_LIVE || !HAS_AI_KEY)(
    "Schritt 1b (real AI): full pipeline incl. enrichPremiumReportWithAi with CLAIM_VERIFICATION_ENABLED, in-memory study cache",
    async () => {
      const studyCache = new InMemoryStudyCacheRepository();

      for (const question of TEST_QUESTIONS) {
        const [topDomain] = topDomainCandidates(question, "de");
        expect(topDomain).toBeDefined();

        const searchResult = await runSearch(question, topDomain!.slug, "de");
        const eligibility = assessEligibility(searchResult);
        const baseReport = buildPremiumReportData({ searchResult, eligibility, locale: "de" });
        const detailedRecords = searchResult.detailed.map((scored) => scored.deduped.record);

        const enriched = await enrichPremiumReportWithAi(
          { report: { ...baseReport, originalQuestion: question, interpretedQuestion: null }, detailedRecords, topicSlug: searchResult.topicSlug },
          { studyCache },
        );

        console.info("[pkg1-manual][enriched]", JSON.stringify({
          question,
          eligibilityStatus: eligibility.status,
          synthesisAvailable: enriched.synthesisAvailable,
          keyFindingsCount: enriched.keyFindings?.length ?? 0,
          claimVerificationsCount: enriched.claimVerifications?.length ?? 0,
          claimVerificationClassifications: enriched.claimVerifications?.map((c) => c.classification) ?? null,
        }));

        expect(enriched).toBeDefined();
      }
    },
    180_000,
  );

  it.skipIf(!RUN_LIVE || !HAS_AI_KEY)(
    "Schritt 2 (real AI): decomposeClaim for two example wellness claims, CLAIM_AUDITOR_ENABLED",
    async () => {
      const client = getAnthropicClient().messages;
      const claims = [
        "Kreatin schadet den Nieren bei gesunden Erwachsenen.",
        "Intervallfasten verbessert die Insulinsensitivität innerhalb von zwei Wochen deutlich.",
      ];

      for (const claim of claims) {
        const result = await decomposeClaim(claim, client);
        console.info("[pkg10-manual][decompose]", JSON.stringify({ claim, result }));
        expect(result).not.toBeNull();
        // Evidence-integrity check: the Claim Auditor must never itself
        // judge truth — only decompose/operationalize. There is no
        // boolean "isTrue"/"verdict" field in the schema at all; this
        // assertion exists so a future schema change that added one would
        // fail this test loudly.
        expect(result).not.toHaveProperty("isTrue");
        expect(result).not.toHaveProperty("verdict");
      }
    },
    120_000,
  );
});
