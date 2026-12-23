import type { Locale } from "@/lib/i18n/config";
import type { CreateReportInput, Report } from "./types";

export interface FindReusableSourceParams {
  domainSlug: string;
  locale: Locale;
  originalQuestion: string;
  reportVersion: string;
  /** ISO timestamp — only a source report created at or after this cutoff is reusable (the TTL window). */
  createdAfter: string;
}

export interface ReportRepository {
  create(input: CreateReportInput): Promise<Report>;
  findById(id: string): Promise<Report | null>;
  findByTokenHash(tokenHash: string): Promise<Report | null>;
  findByCheckoutSessionId(sessionId: string): Promise<Report | null>;
  /**
   * Most recent "ready" report for the exact same question/domain/locale,
   * built under the current PREMIUM_REPORT_VERSION, created within the
   * reuse TTL window — the lookup behind the report-reuse feature
   * (docs/, Final-Launch-Audit Testblock 9 follow-up, 2026-12-23: a
   * popular catalog question doesn't need a full re-search+re-synthesis on
   * every single purchase). Deliberately excludes Claim Auditor reports
   * (claimAuditorSubClaims not null) — their originalQuestion is the
   * buyer's own free-text claim, not a stable, repeatably-matchable
   * question. Exact (trimmed, case-insensitive) text match only, no fuzzy
   * matching — a near-miss falling through to a full regeneration is the
   * safe failure mode; silently serving a wrong cached answer is not.
   */
  findReusableSource(params: FindReusableSourceParams): Promise<Report | null>;
  update(id: string, patch: Partial<Omit<Report, "id" | "createdAt">>): Promise<Report>;
  /** Admin dashboard use only — fine at beta scale (decision #15: 15-person closed beta); paginate before public MVP. */
  listAll(): Promise<Report[]>;
  /**
   * Permanent, irreversible deletion — for an erasure request
   * (FINAL_CONCEPT_DECISIONS.md #5: "user can request earlier deletion
   * anytime"), admin-only. Every dependent table (payments, webhook
   * events, issue reports, etc.) has `on delete cascade` from `reports`
   * at the database level, so deleting the report row removes all of it.
   */
  deleteById(id: string): Promise<void>;
}
