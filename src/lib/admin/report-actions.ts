import "server-only";
import { transitionReportStatus } from "@/lib/reports/report-service";
import type { ReportRepository } from "@/lib/reports/report-repository";
import type { Report } from "@/lib/reports/types";
import { generateReportToken } from "@/lib/reports/token";
import {
  generateReportContent as defaultGenerateReportContent,
  type GenerateReportContentDeps,
} from "@/lib/reports/generate-report-content";
import type { AuditLogRepository } from "./audit-log-repository";

export interface AdminActionDeps {
  reportRepository: ReportRepository;
  auditLogRepository: AuditLogRepository;
  adminEmail: string;
}

/**
 * Typed into a plain text input (no JS confirm dialog — the admin page is
 * fully server-rendered) as a deliberate extra step before an irreversible
 * delete, on top of the HTML `pattern` attribute on that same input.
 */
export const DELETE_REPORT_CONFIRMATION_PHRASE = "LÖSCHEN";

export class DeleteConfirmationMismatchError extends Error {
  constructor() {
    super(`Confirmation phrase must be exactly "${DELETE_REPORT_CONFIRMATION_PHRASE}"`);
    this.name = "DeleteConfirmationMismatchError";
  }
}

/** Link revocation is a flag independent of lifecycle status — a report can be revoked regardless of what state it's in, same self-revoke mechanic decision #6 gives the buyer, exposed here for admin use (e.g. abuse reports). */
export async function revokeReport(deps: AdminActionDeps, reportId: string): Promise<Report> {
  const report = await deps.reportRepository.update(reportId, {
    revokedAt: new Date().toISOString(),
  });
  await deps.auditLogRepository.record({
    adminEmail: deps.adminEmail,
    action: "revoke_report",
    targetType: "report",
    targetId: reportId,
  });
  return report;
}

export async function blockReport(deps: AdminActionDeps, reportId: string): Promise<Report> {
  const report = await transitionReportStatus(deps.reportRepository, reportId, "blocked");
  await deps.auditLogRepository.record({
    adminEmail: deps.adminEmail,
    action: "block_report",
    targetType: "report",
    targetId: reportId,
  });
  return report;
}

export async function markRefundPending(deps: AdminActionDeps, reportId: string): Promise<Report> {
  const report = await transitionReportStatus(deps.reportRepository, reportId, "refund_pending");
  await deps.auditLogRepository.record({
    adminEmail: deps.adminEmail,
    action: "mark_refund_pending",
    targetType: "report",
    targetId: reportId,
  });
  return report;
}

export async function recordRefunded(deps: AdminActionDeps, reportId: string): Promise<Report> {
  const report = await transitionReportStatus(deps.reportRepository, reportId, "refunded");
  await deps.auditLogRepository.record({
    adminEmail: deps.adminEmail,
    action: "record_refunded",
    targetType: "report",
    targetId: reportId,
  });
  return report;
}

/**
 * A "failed" report was never successfully emailed a working link (that
 * only happens once generation reaches "ready"), so it's safe — and
 * necessary, since the original raw token was never persisted anywhere —
 * to mint a fresh token here rather than trying to recover the old one.
 */
export async function retryReport(
  deps: AdminActionDeps,
  reportId: string,
  generateContent: (
    contentDeps: GenerateReportContentDeps,
    id: string,
    token: string | null,
  ) => Promise<void> = defaultGenerateReportContent,
): Promise<Report> {
  const { token, tokenHash } = generateReportToken();
  await deps.reportRepository.update(reportId, { tokenHash });
  await generateContent({ reportRepository: deps.reportRepository }, reportId, token);
  const report = await deps.reportRepository.findById(reportId);
  if (!report) {
    throw new Error(`Report ${reportId} not found after retry`);
  }
  await deps.auditLogRepository.record({
    adminEmail: deps.adminEmail,
    action: "retry_report",
    targetType: "report",
    targetId: reportId,
  });
  return report;
}

/**
 * Permanent erasure (FINAL_CONCEPT_DECISIONS.md #5: "user can request
 * earlier deletion anytime") — irreversible, so it requires the admin to
 * type a fixed confirmation phrase first. The audit log entry deliberately
 * excludes the original question text: keeping even a truncated copy of it
 * would partially defeat the point of deleting personal data (CLAUDE.md:
 * "no unnecessary personal data").
 */
export async function deleteReportAndData(
  deps: AdminActionDeps,
  reportId: string,
  confirmation: string,
): Promise<void> {
  if (confirmation !== DELETE_REPORT_CONFIRMATION_PHRASE) {
    throw new DeleteConfirmationMismatchError();
  }
  const report = await deps.reportRepository.findById(reportId);
  if (!report) {
    throw new Error(`Report ${reportId} not found`);
  }
  await deps.reportRepository.deleteById(reportId);
  await deps.auditLogRepository.record({
    adminEmail: deps.adminEmail,
    action: "delete_report_and_data",
    targetType: "report",
    targetId: reportId,
    metadata: { previousStatus: report.status, createdAt: report.createdAt },
  });
}
