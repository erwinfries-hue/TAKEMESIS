import type { Report } from "./types";

/**
 * Safety-net check for the daily resend-confirmation-emails cron
 * (resend-confirmation-emails.ts, docs/OPEN_RISKS.md #30): that cron runs
 * once per day (03:15 UTC), so any "ready" report with a known email
 * should have confirmationEmailSentAt set within roughly 24h of becoming
 * ready, however the report was created in the day. 26h gives one full
 * sweep cycle a margin before this is treated as a real problem rather
 * than "the nightly sweep just hasn't run yet".
 *
 * Real finding behind this (Erwin, 2026-12-23): Resend's API doesn't
 * throw on a send failure (fixed in send.ts), so a failed send had been
 * silently recorded as successful — this check exists so a *future*
 * failure (of the original send, or of the sweep itself, e.g. Resend
 * down, CRON_SECRET missing) surfaces in admin instead of staying
 * invisible indefinitely.
 */
export const MISSING_CONFIRMATION_EMAIL_THRESHOLD_HOURS = 26;

export function isMissingConfirmationEmail(
  report: Pick<Report, "status" | "email" | "confirmationEmailSentAt" | "updatedAt">,
  now: Date = new Date(),
  thresholdHours: number = MISSING_CONFIRMATION_EMAIL_THRESHOLD_HOURS,
): boolean {
  if (report.status !== "ready" || !report.email || report.confirmationEmailSentAt) {
    return false;
  }
  const ageMs = now.getTime() - new Date(report.updatedAt).getTime();
  return ageMs > thresholdHours * 60 * 60 * 1000;
}
