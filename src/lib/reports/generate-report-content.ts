import "server-only";
import { runSearch as defaultRunSearch } from "@/lib/search/run-search";
import { assessEligibility as defaultAssessEligibility } from "@/lib/eligibility/eligibility";
import { buildPremiumReportData, PREMIUM_REPORT_VERSION, type PremiumReportData } from "./premium-report";
import { enrichPremiumReportWithAi as defaultEnrichPremiumReportWithAi } from "@/lib/ai/report-enrichment";
import { sendEmail as defaultSendEmail } from "@/lib/email/send";
import { buildReportFailedEmail, buildReportReadyEmail } from "@/lib/email/templates";
import { transitionReportStatus } from "./report-service";
import type { ReportRepository } from "./report-repository";
import { serverEnv } from "@/lib/env/server";
import { clientEnv } from "@/lib/env/client";

/**
 * Report-reuse TTL (Final-Launch-Audit Testblock 9 follow-up, Erwin,
 * 2026-12-23: a popular catalog question shouldn't need a full
 * re-search+re-synthesis on every single purchase). A repeat purchase of
 * the exact same question/domain/locale within this many days reuses the
 * most recent matching "ready" report's finalPayload verbatim instead of
 * re-running search+AI — chosen over a "re-check for new studies on every
 * purchase" design (see the comparison in chat, 2026-12-23): that
 * alternative would double the live load on the free source APIs on every
 * repeat sale (a real, already-observed rate-limiting risk — Testblock 1)
 * and a transient source outage during that check would look identical to
 * "nothing changed", silently extending staleness rather than catching it.
 * A fixed, short TTL has no such failure mode: it's simply never wrong by
 * more than REPORT_REUSE_TTL_DAYS days. The existing one-time,
 * customer-triggered Evidenz-Update-Check (update-check.ts) remains the
 * answer for a buyer who wants to know about newer studies sooner than
 * that.
 */
export const REPORT_REUSE_TTL_DAYS = 30;

export interface GenerateReportContentDeps {
  reportRepository: ReportRepository;
  runSearch?: typeof defaultRunSearch;
  assessEligibility?: typeof defaultAssessEligibility;
  enrichPremiumReportWithAi?: typeof defaultEnrichPremiumReportWithAi;
  sendEmail?: typeof defaultSendEmail;
  /** Base URL used to build the report link in the "ready" email — injectable so tests never depend on env. */
  reportUrlFor?: (token: string) => string;
  /** Injectable for deterministic tests; defaults to the real current time. */
  now?: () => Date;
}

/**
 * The step that was missing entirely before this pass: turns a report that
 * is "paid" (from Stripe fulfillment) or "failed" (an admin retry) into a
 * real, rendered "ready" report.
 *
 * First checks for a reusable prior report (see REPORT_REUSE_TTL_DAYS) —
 * exact same question/domain/locale, built under the current
 * PREMIUM_REPORT_VERSION, "ready", not a Claim Auditor report, created
 * within the TTL window. When found, its finalPayload is copied verbatim
 * (own originalQuestion/interpretedQuestion substituted back in, though
 * these are the match key so they're already identical) — no re-search, no
 * AI calls. Its `searchDate` therefore still correctly shows when that
 * evidence was actually gathered (premium-report-view.tsx already renders
 * it), so this stays honest by construction rather than needing a new
 * "reused" disclosure of its own.
 *
 * Otherwise falls back to the original behavior: a fresh live search
 * (docs/OPEN_RISKS.md: `report_sources`/`search_runs` are intentionally
 * not used, so this always re-runs rather than replaying a stored result
 * set) plus the 3 AI calls, so a report older than the TTL — or the first
 * purchase of any given question — still reflects the freshest evidence
 * available at generation time.
 *
 * Always resolves (never throws): on any failure, the report is
 * transitioned to "failed" with a short failure code rather than left
 * stuck in "processing" — visible in `/admin` for a manual retry.
 */
export async function generateReportContent(
  deps: GenerateReportContentDeps,
  reportId: string,
  reportToken: string | null,
): Promise<void> {
  const runSearch = deps.runSearch ?? defaultRunSearch;
  const assessEligibility = deps.assessEligibility ?? defaultAssessEligibility;
  const enrichPremiumReportWithAi = deps.enrichPremiumReportWithAi ?? defaultEnrichPremiumReportWithAi;
  const sendEmail = deps.sendEmail ?? defaultSendEmail;
  const now = deps.now ?? (() => new Date());
  const reportUrlFor =
    deps.reportUrlFor ?? ((token: string) => `${clientEnv.NEXT_PUBLIC_APP_BASE_URL}/report/${token}`);

  const report = await transitionReportStatus(deps.reportRepository, reportId, "processing");

  try {
    if (!report.domainSlug) {
      throw new Error(`Report ${reportId} has no domainSlug — cannot re-run its search`);
    }

    let finalPayload: PremiumReportData | undefined;
    if (report.claimAuditorSubClaims === null) {
      const createdAfter = new Date(now().getTime() - REPORT_REUSE_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
      const reusableSource = await deps.reportRepository.findReusableSource({
        domainSlug: report.domainSlug,
        locale: report.locale,
        originalQuestion: report.originalQuestion,
        reportVersion: PREMIUM_REPORT_VERSION,
        createdAfter,
      });
      if (reusableSource?.finalPayload) {
        finalPayload = {
          ...reusableSource.finalPayload,
          originalQuestion: report.originalQuestion,
          interpretedQuestion: report.interpretedQuestion,
        };
      }
    }

    if (!finalPayload) {
      // Claim Auditor reports (LAUNCH_V2_PLAN.md PKG-10) store the derived
      // research question as interpretedQuestion and keep the user's own
      // claim text as originalQuestion — search on the derived question
      // (cleaner for the search pipeline), but buildPremiumReportData always
      // echoes back whatever text was searched on, so both fields are
      // restored from the report row afterward. For the normal question flow
      // interpretedQuestion is null, so this is a no-op (unchanged behavior).
      const searchQuestion = report.interpretedQuestion ?? report.originalQuestion;
      const searchResult = await runSearch(searchQuestion, report.domainSlug, report.locale);
      const eligibility = assessEligibility(searchResult);
      const baseReport = {
        ...buildPremiumReportData({ searchResult, eligibility, locale: report.locale }),
        originalQuestion: report.originalQuestion,
        interpretedQuestion: report.interpretedQuestion,
      };
      const detailedRecords = searchResult.detailed.map((scored) => scored.deduped.record);
      finalPayload = await enrichPremiumReportWithAi({
        report: baseReport,
        detailedRecords,
        topicSlug: searchResult.topicSlug,
        claimAuditorSubClaims: report.claimAuditorSubClaims,
      });
    }

    await transitionReportStatus(deps.reportRepository, reportId, "ready", {
      finalPayload,
      reportVersion: PREMIUM_REPORT_VERSION,
    });

    if (report.email && reportToken) {
      try {
        await sendEmail({
          to: report.email,
          content: buildReportReadyEmail({
            locale: report.locale,
            reportUrl: reportUrlFor(reportToken),
            supportEmail: serverEnv.SUPPORT_EMAIL,
          }),
        });
        // Marks the send as confirmed so the daily resend sweep
        // (resend-confirmation-emails.ts, docs/OPEN_RISKS.md #30) never
        // double-sends to a report whose email actually went out — only
        // reports where this never got recorded (e.g. the function was
        // killed by the route's maxDuration right after this point) are
        // picked up by that sweep.
        await deps.reportRepository.update(reportId, {
          confirmationEmailSentAt: new Date().toISOString(),
        });
      } catch (emailError) {
        console.error(`Report ${reportId}: ready but failed to send the notification email`, emailError);
      }
    }
  } catch (error) {
    console.error(`Report ${reportId}: content generation failed`, error);
    await transitionReportStatus(deps.reportRepository, reportId, "failed", {
      failureCode: "generation_failed",
    });

    if (report.email) {
      try {
        await sendEmail({
          to: report.email,
          content: buildReportFailedEmail({
            locale: report.locale,
            reportUrl: reportToken ? reportUrlFor(reportToken) : "",
            supportEmail: serverEnv.SUPPORT_EMAIL,
          }),
        });
      } catch (emailError) {
        console.error(`Report ${reportId}: failed, and the failure-notification email also failed`, emailError);
      }
    }
  }
}
