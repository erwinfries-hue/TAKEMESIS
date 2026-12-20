import "server-only";
import { getSupabaseClient } from "@/lib/db/supabase-client";
import type { CanonicalQuestionRepository } from "./canonical-question-repository";
import { appendHistory } from "./canonical-question-repository";
import type {
  CanonicalQuestion,
  CanonicalQuestionStatus,
  CanonicalQuestionUpdate,
  CreateCanonicalQuestionInput,
  EvidenceReadinessStatus,
  QuestionQualityStatus,
  QuestionType,
  ReportReliabilityStatus,
  SignalSource,
  StatusHistoryEntry,
} from "./types";

/**
 * Untested against a live database call-by-call (same caveat pattern as
 * SupabaseStudyCacheRepository) but the underlying `canonical_questions`
 * table has been applied to the live, connected Supabase project
 * (dzmhibsbbwdcbzzhbpnh) via mcp__Supabase__apply_migration — see
 * docs/EVIDENCE_QUESTION_ENGINE_PLAN.md P0.1.
 */
interface CanonicalQuestionRow {
  id: string;
  topic_slug: string;
  subtopic_slug: string | null;
  question_de: string;
  question_en: string;
  question_fr: string;
  original_market_phrasing: string | null;
  synonyms: string[];
  related_question_ids: string[];
  question_type: QuestionType;
  population: string | null;
  intervention_or_exposure: string | null;
  comparator: string | null;
  outcome: string | null;
  context: string | null;
  exclusion_notes: string | null;
  signal_source: SignalSource | null;
  signal_detected_at: string | null;
  demand_indicator: number | null;
  market_priority_score: number | null;
  question_quality_status: QuestionQualityStatus;
  question_quality_notes: string | null;
  evidence_readiness_status: EvidenceReadinessStatus;
  evidence_readiness_notes: string | null;
  report_reliability_status: ReportReliabilityStatus;
  report_reliability_notes: string | null;
  search_strategy_version: string | null;
  search_databases: string[];
  last_evidence_check_at: string | null;
  next_evidence_check_at: string | null;
  linked_study_ids: string[];
  linked_report_id: string | null;
  report_version: number | null;
  status: CanonicalQuestionStatus;
  scientific_approved: boolean;
  scientific_approved_by: string | null;
  scientific_approved_at: string | null;
  marketing_approved: boolean;
  marketing_approved_by: string | null;
  marketing_approved_at: string | null;
  status_history: StatusHistoryEntry[];
  preflight_cost_cents: number | null;
  deep_qualification_cost_cents: number | null;
  report_cost_cents: number | null;
  selection_count: number;
  teaser_start_count: number;
  purchase_count: number;
  error_count: number;
  created_at: string;
  updated_at: string;
}

function toDomain(row: CanonicalQuestionRow): CanonicalQuestion {
  return {
    id: row.id,
    topicSlug: row.topic_slug,
    subtopicSlug: row.subtopic_slug,
    questionDe: row.question_de,
    questionEn: row.question_en,
    questionFr: row.question_fr,
    originalMarketPhrasing: row.original_market_phrasing,
    synonyms: row.synonyms,
    relatedQuestionIds: row.related_question_ids,
    questionType: row.question_type,
    population: row.population,
    interventionOrExposure: row.intervention_or_exposure,
    comparator: row.comparator,
    outcome: row.outcome,
    context: row.context,
    exclusionNotes: row.exclusion_notes,
    signalSource: row.signal_source,
    signalDetectedAt: row.signal_detected_at,
    demandIndicator: row.demand_indicator,
    marketPriorityScore: row.market_priority_score,
    questionQualityStatus: row.question_quality_status,
    questionQualityNotes: row.question_quality_notes,
    evidenceReadinessStatus: row.evidence_readiness_status,
    evidenceReadinessNotes: row.evidence_readiness_notes,
    reportReliabilityStatus: row.report_reliability_status,
    reportReliabilityNotes: row.report_reliability_notes,
    searchStrategyVersion: row.search_strategy_version,
    searchDatabases: row.search_databases,
    lastEvidenceCheckAt: row.last_evidence_check_at,
    nextEvidenceCheckAt: row.next_evidence_check_at,
    linkedStudyIds: row.linked_study_ids,
    linkedReportId: row.linked_report_id,
    reportVersion: row.report_version,
    status: row.status,
    scientificApproved: row.scientific_approved,
    scientificApprovedBy: row.scientific_approved_by,
    scientificApprovedAt: row.scientific_approved_at,
    marketingApproved: row.marketing_approved,
    marketingApprovedBy: row.marketing_approved_by,
    marketingApprovedAt: row.marketing_approved_at,
    statusHistory: row.status_history,
    preflightCostCents: row.preflight_cost_cents,
    deepQualificationCostCents: row.deep_qualification_cost_cents,
    reportCostCents: row.report_cost_cents,
    selectionCount: row.selection_count,
    teaserStartCount: row.teaser_start_count,
    purchaseCount: row.purchase_count,
    errorCount: row.error_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** camelCase domain patch -> snake_case column patch, only for the keys actually present. */
function toRowPatch(patch: CanonicalQuestionUpdate): Record<string, unknown> {
  const map: Record<string, unknown> = {};
  const set = (col: string, val: unknown) => {
    if (val !== undefined) map[col] = val;
  };
  set("topic_slug", patch.topicSlug);
  set("subtopic_slug", patch.subtopicSlug);
  set("question_de", patch.questionDe);
  set("question_en", patch.questionEn);
  set("question_fr", patch.questionFr);
  set("original_market_phrasing", patch.originalMarketPhrasing);
  set("synonyms", patch.synonyms);
  set("related_question_ids", patch.relatedQuestionIds);
  set("question_type", patch.questionType);
  set("population", patch.population);
  set("intervention_or_exposure", patch.interventionOrExposure);
  set("comparator", patch.comparator);
  set("outcome", patch.outcome);
  set("context", patch.context);
  set("exclusion_notes", patch.exclusionNotes);
  set("signal_source", patch.signalSource);
  set("signal_detected_at", patch.signalDetectedAt);
  set("demand_indicator", patch.demandIndicator);
  set("market_priority_score", patch.marketPriorityScore);
  set("question_quality_status", patch.questionQualityStatus);
  set("question_quality_notes", patch.questionQualityNotes);
  set("evidence_readiness_status", patch.evidenceReadinessStatus);
  set("evidence_readiness_notes", patch.evidenceReadinessNotes);
  set("report_reliability_status", patch.reportReliabilityStatus);
  set("report_reliability_notes", patch.reportReliabilityNotes);
  set("search_strategy_version", patch.searchStrategyVersion);
  set("search_databases", patch.searchDatabases);
  set("last_evidence_check_at", patch.lastEvidenceCheckAt);
  set("next_evidence_check_at", patch.nextEvidenceCheckAt);
  set("linked_study_ids", patch.linkedStudyIds);
  set("linked_report_id", patch.linkedReportId);
  set("report_version", patch.reportVersion);
  set("status", patch.status);
  set("scientific_approved", patch.scientificApproved);
  set("scientific_approved_by", patch.scientificApprovedBy);
  set("scientific_approved_at", patch.scientificApprovedAt);
  set("marketing_approved", patch.marketingApproved);
  set("marketing_approved_by", patch.marketingApprovedBy);
  set("marketing_approved_at", patch.marketingApprovedAt);
  set("preflight_cost_cents", patch.preflightCostCents);
  set("deep_qualification_cost_cents", patch.deepQualificationCostCents);
  set("report_cost_cents", patch.reportCostCents);
  set("selection_count", patch.selectionCount);
  set("teaser_start_count", patch.teaserStartCount);
  set("purchase_count", patch.purchaseCount);
  set("error_count", patch.errorCount);
  return map;
}

export class SupabaseCanonicalQuestionRepository implements CanonicalQuestionRepository {
  async findById(id: string): Promise<CanonicalQuestion | null> {
    const { data, error } = await getSupabaseClient().from("canonical_questions").select().eq("id", id).maybeSingle();
    if (error) throw error;
    return data ? toDomain(data as CanonicalQuestionRow) : null;
  }

  async findByDedupKey(topicSlug: string, questionType: string, questionEn: string): Promise<CanonicalQuestion | null> {
    const { data, error } = await getSupabaseClient()
      .from("canonical_questions")
      .select()
      .eq("topic_slug", topicSlug)
      .eq("question_type", questionType)
      .ilike("question_en", questionEn)
      .maybeSingle();
    if (error) throw error;
    return data ? toDomain(data as CanonicalQuestionRow) : null;
  }

  async create(input: CreateCanonicalQuestionInput): Promise<CanonicalQuestion> {
    const now = new Date().toISOString();
    const { data, error } = await getSupabaseClient()
      .from("canonical_questions")
      .insert({
        topic_slug: input.topicSlug,
        subtopic_slug: input.subtopicSlug ?? null,
        question_de: input.questionDe,
        question_en: input.questionEn,
        question_fr: input.questionFr,
        original_market_phrasing: input.originalMarketPhrasing ?? null,
        question_type: input.questionType,
        signal_source: input.signalSource ?? null,
        signal_detected_at: input.signalSource ? now : null,
        demand_indicator: input.demandIndicator ?? null,
        status_history: [{ status: "CANDIDATE", at: now, reason: "created" }],
      })
      .select()
      .single();
    if (error) throw error;
    return toDomain(data as CanonicalQuestionRow);
  }

  async update(id: string, patch: CanonicalQuestionUpdate): Promise<CanonicalQuestion> {
    const { data, error } = await getSupabaseClient()
      .from("canonical_questions")
      .update(toRowPatch(patch))
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return toDomain(data as CanonicalQuestionRow);
  }

  async transitionStatus(id: string, status: CanonicalQuestionStatus, reason: string): Promise<CanonicalQuestion> {
    const existing = await this.findById(id);
    if (!existing) throw new Error(`canonical_questions: no row with id ${id}`);
    const now = new Date().toISOString();
    const { data, error } = await getSupabaseClient()
      .from("canonical_questions")
      .update({
        status,
        status_history: appendHistory(existing.statusHistory, { status, at: now, reason }),
      })
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return toDomain(data as CanonicalQuestionRow);
  }

  async listByStatus(status: CanonicalQuestionStatus, limit?: number): Promise<CanonicalQuestion[]> {
    let query = getSupabaseClient().from("canonical_questions").select().eq("status", status);
    if (typeof limit === "number") query = query.limit(limit);
    const { data, error } = await query;
    if (error) throw error;
    return (data as CanonicalQuestionRow[]).map(toDomain);
  }

  async listApprovedByTopic(topicSlug: string): Promise<CanonicalQuestion[]> {
    const { data, error } = await getSupabaseClient()
      .from("canonical_questions")
      .select()
      .eq("topic_slug", topicSlug)
      .eq("scientific_approved", true)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data as CanonicalQuestionRow[]).map(toDomain);
  }

  async listByTopic(topicSlug: string): Promise<CanonicalQuestion[]> {
    const { data, error } = await getSupabaseClient().from("canonical_questions").select().eq("topic_slug", topicSlug);
    if (error) throw error;
    return (data as CanonicalQuestionRow[]).map(toDomain);
  }
}
