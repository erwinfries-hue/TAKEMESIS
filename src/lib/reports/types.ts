import type { Locale } from "@/lib/i18n/config";
import type { ReportStatus } from "./lifecycle";
import type { TeaserData } from "@/lib/eligibility/teaser";
import type { PremiumReportData } from "./premium-report";
import type { SearchStatsSummary } from "./search-stats";

export type ReportEligibility =
  | "eligible"
  | "eligible_with_limitations"
  | "not_eligible"
  | "restricted_high_risk";

export interface Report {
  id: string;
  tokenHash: string;
  status: ReportStatus;
  eligibility: ReportEligibility | null;
  domainSlug: string | null;
  originalQuestion: string;
  interpretedQuestion: string | null;
  locale: Locale;
  sourceRoute: string | null;
  /** Lightweight run stats, captured at preview time — for admin visibility only, not a full record archive (see docs/OPEN_RISKS.md on report_sources/search_runs being deliberately unused). */
  searchStats: SearchStatsSummary | null;
  /** The free-teaser data shown before payment, persisted so it's reproducible later even if a re-search would return slightly different results. */
  previewPayload: TeaserData | null;
  /** The full premium report, populated once generation succeeds (paid → processing → ready). */
  finalPayload: PremiumReportData | null;
  reportVersion: string | null;
  priceVersion: string | null;
  stripeCheckoutSessionId: string | null;
  stripePaymentIntentId: string | null;
  email: string | null;
  createdAt: string;
  updatedAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  failureCode: string | null;
  /** Set once the "report ready" confirmation email is confirmed sent — lets the resend sweep (docs/OPEN_RISKS.md #30) find reports whose email was dropped without ever double-sending to one that already succeeded. */
  confirmationEmailSentAt: string | null;
  /** Set each time the one-time Evidenz-Update-Check (decision #7) runs — rate-limits re-triggering (update-check.ts's MIN_UPDATE_CHECK_INTERVAL_HOURS), independent of confirmationEmailSentAt. */
  lastUpdateCheckAt: string | null;
  /**
   * The user's own sub-claims (LAUNCH_V2_PLAN.md PKG-10, Claim Auditor
   * MVP), set only when this report originated from the Claim Auditor
   * entry point instead of a direct question — null otherwise. Carried
   * through to report generation so claim-verification.ts (PKG-1) can
   * classify these specific sub-claims, not just the AI's own synthesized
   * key findings.
   */
  claimAuditorSubClaims: string[] | null;
  /**
   * Sanitized marketing-link code from the `?w=` query parameter (e.g.
   * "forum-kreatin-a"), captured at draft-creation time on /search —
   * either directly or forwarded from an Evidence Library page's "read
   * the full report" link (go-to-market test sprint, 2026-12-23, see
   * ablage/vermarktung/test-sprint-konzept.md in tekmesis-agenten). Null
   * for a direct/organic visit with no campaign code. Lets Controlling
   * attribute a purchase to the post/channel that drove it — previously
   * there was no way to tell which marketing channel, if any, led to a
   * given report.
   */
  campaignSource: string | null;
}

export interface CreateReportInput {
  tokenHash: string;
  originalQuestion: string;
  /** The Claim Auditor's derived research question, set only for that entry path — displayed as "Interpretierte Forschungsfrage" alongside the user's own originalQuestion. Omitted (stays null) for the normal question flow. */
  interpretedQuestion?: string | null;
  locale: Locale;
  domainSlug: string;
  sourceRoute: string | null;
  eligibility: ReportEligibility;
  priceVersion: string;
  searchStats: SearchStatsSummary;
  previewPayload: TeaserData;
  /** See Report.claimAuditorSubClaims. Omitted (stays null) for the normal question flow. */
  claimAuditorSubClaims?: string[] | null;
  /** See Report.campaignSource. Omitted (stays null) when there was no `?w=` code. */
  campaignSource?: string | null;
}
