import type { CreateReportInput, Report } from "./types";

export interface ReportRepository {
  create(input: CreateReportInput): Promise<Report>;
  findById(id: string): Promise<Report | null>;
  findByTokenHash(tokenHash: string): Promise<Report | null>;
  findByCheckoutSessionId(sessionId: string): Promise<Report | null>;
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
