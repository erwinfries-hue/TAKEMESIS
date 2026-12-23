import "server-only";
import { getSupabaseClient } from "@/lib/db/supabase-client";
import type { FindReusableSourceParams, ReportRepository } from "./report-repository";
import type { CreateReportInput, Report } from "./types";

/**
 * Untested against a live database (no Supabase project provisioned in this
 * session — see docs/OPEN_RISKS.md). Structurally correct against the
 * migration in supabase/migrations/20260725220000_init_core_schema.sql;
 * needs a real run before being trusted in production, same as the Phase 4
 * source adapters.
 */
interface ReportRow {
  id: string;
  token_hash: string;
  status: Report["status"];
  eligibility: Report["eligibility"];
  domain_slug: string | null;
  original_question: string;
  interpreted_question: string | null;
  locale: Report["locale"];
  source_route: string | null;
  search_stats: Report["searchStats"];
  preview_payload: Report["previewPayload"];
  final_payload: Report["finalPayload"];
  report_version: string | null;
  price_version: string | null;
  stripe_checkout_session_id: string | null;
  stripe_payment_intent_id: string | null;
  email: string | null;
  created_at: string;
  updated_at: string;
  expires_at: string | null;
  revoked_at: string | null;
  failure_code: string | null;
  confirmation_email_sent_at: string | null;
  last_update_check_at: string | null;
  claim_auditor_sub_claims: string[] | null;
  campaign_source: string | null;
}

function toDomain(row: ReportRow): Report {
  return {
    id: row.id,
    tokenHash: row.token_hash,
    status: row.status,
    eligibility: row.eligibility,
    domainSlug: row.domain_slug,
    originalQuestion: row.original_question,
    interpretedQuestion: row.interpreted_question,
    locale: row.locale,
    sourceRoute: row.source_route,
    searchStats: row.search_stats,
    previewPayload: row.preview_payload,
    finalPayload: row.final_payload,
    reportVersion: row.report_version,
    priceVersion: row.price_version,
    stripeCheckoutSessionId: row.stripe_checkout_session_id,
    stripePaymentIntentId: row.stripe_payment_intent_id,
    email: row.email,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    expiresAt: row.expires_at,
    revokedAt: row.revoked_at,
    failureCode: row.failure_code,
    confirmationEmailSentAt: row.confirmation_email_sent_at,
    lastUpdateCheckAt: row.last_update_check_at,
    claimAuditorSubClaims: row.claim_auditor_sub_claims,
    campaignSource: row.campaign_source,
  };
}

function toRowPatch(patch: Partial<Omit<Report, "id" | "createdAt">>): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (patch.tokenHash !== undefined) row.token_hash = patch.tokenHash;
  if (patch.status !== undefined) row.status = patch.status;
  if (patch.eligibility !== undefined) row.eligibility = patch.eligibility;
  if (patch.domainSlug !== undefined) row.domain_slug = patch.domainSlug;
  if (patch.originalQuestion !== undefined) row.original_question = patch.originalQuestion;
  if (patch.interpretedQuestion !== undefined) row.interpreted_question = patch.interpretedQuestion;
  if (patch.locale !== undefined) row.locale = patch.locale;
  if (patch.sourceRoute !== undefined) row.source_route = patch.sourceRoute;
  if (patch.searchStats !== undefined) row.search_stats = patch.searchStats;
  if (patch.previewPayload !== undefined) row.preview_payload = patch.previewPayload;
  if (patch.finalPayload !== undefined) row.final_payload = patch.finalPayload;
  if (patch.reportVersion !== undefined) row.report_version = patch.reportVersion;
  if (patch.priceVersion !== undefined) row.price_version = patch.priceVersion;
  if (patch.stripeCheckoutSessionId !== undefined)
    row.stripe_checkout_session_id = patch.stripeCheckoutSessionId;
  if (patch.stripePaymentIntentId !== undefined)
    row.stripe_payment_intent_id = patch.stripePaymentIntentId;
  if (patch.email !== undefined) row.email = patch.email;
  if (patch.expiresAt !== undefined) row.expires_at = patch.expiresAt;
  if (patch.revokedAt !== undefined) row.revoked_at = patch.revokedAt;
  if (patch.failureCode !== undefined) row.failure_code = patch.failureCode;
  if (patch.confirmationEmailSentAt !== undefined)
    row.confirmation_email_sent_at = patch.confirmationEmailSentAt;
  if (patch.lastUpdateCheckAt !== undefined) row.last_update_check_at = patch.lastUpdateCheckAt;
  if (patch.claimAuditorSubClaims !== undefined)
    row.claim_auditor_sub_claims = patch.claimAuditorSubClaims;
  if (patch.campaignSource !== undefined) row.campaign_source = patch.campaignSource;
  // No DB trigger bumps this on UPDATE (only `default now()` on INSERT), and
  // the in-memory repository always sets it — without this, updatedAt would
  // stay frozen at creation time forever, silently breaking anything that
  // trusts it to mean "last changed" (e.g. detecting a report stuck in paid).
  row.updated_at = new Date().toISOString();
  return row;
}

export class SupabaseReportRepository implements ReportRepository {
  async create(input: CreateReportInput): Promise<Report> {
    const { data, error } = await getSupabaseClient()
      .from("reports")
      .insert({
        token_hash: input.tokenHash,
        original_question: input.originalQuestion,
        interpreted_question: input.interpretedQuestion ?? null,
        locale: input.locale,
        domain_slug: input.domainSlug,
        source_route: input.sourceRoute,
        eligibility: input.eligibility,
        price_version: input.priceVersion,
        search_stats: input.searchStats,
        preview_payload: input.previewPayload,
        claim_auditor_sub_claims: input.claimAuditorSubClaims ?? null,
        campaign_source: input.campaignSource ?? null,
      })
      .select()
      .single();
    if (error) throw error;
    return toDomain(data as ReportRow);
  }

  async findById(id: string): Promise<Report | null> {
    const { data, error } = await getSupabaseClient()
      .from("reports")
      .select()
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? toDomain(data as ReportRow) : null;
  }

  async findByTokenHash(tokenHash: string): Promise<Report | null> {
    const { data, error } = await getSupabaseClient()
      .from("reports")
      .select()
      .eq("token_hash", tokenHash)
      .maybeSingle();
    if (error) throw error;
    return data ? toDomain(data as ReportRow) : null;
  }

  async findByCheckoutSessionId(sessionId: string): Promise<Report | null> {
    const { data, error } = await getSupabaseClient()
      .from("reports")
      .select()
      .eq("stripe_checkout_session_id", sessionId)
      .maybeSingle();
    if (error) throw error;
    return data ? toDomain(data as ReportRow) : null;
  }

  async findReusableSource(params: FindReusableSourceParams): Promise<Report | null> {
    // ilike with no wildcards is an exact, case-insensitive match — trimmed
    // here since the DB column isn't itself trimmed.
    const { data, error } = await getSupabaseClient()
      .from("reports")
      .select()
      .eq("status", "ready")
      .is("claim_auditor_sub_claims", null)
      .eq("domain_slug", params.domainSlug)
      .eq("locale", params.locale)
      .eq("report_version", params.reportVersion)
      .gte("created_at", params.createdAfter)
      .ilike("original_question", params.originalQuestion.trim())
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return data ? toDomain(data as ReportRow) : null;
  }

  async update(id: string, patch: Partial<Omit<Report, "id" | "createdAt">>): Promise<Report> {
    const { data, error } = await getSupabaseClient()
      .from("reports")
      .update(toRowPatch(patch))
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return toDomain(data as ReportRow);
  }

  async listAll(): Promise<Report[]> {
    const { data, error } = await getSupabaseClient()
      .from("reports")
      .select()
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data as ReportRow[]).map(toDomain);
  }

  async deleteById(id: string): Promise<void> {
    const { error } = await getSupabaseClient().from("reports").delete().eq("id", id);
    if (error) throw error;
  }
}
