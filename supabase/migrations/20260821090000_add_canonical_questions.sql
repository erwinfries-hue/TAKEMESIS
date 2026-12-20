-- Evidence-Ready Question Engine, P0.1 (docs/EVIDENCE_QUESTION_ENGINE_ARCHITECTURE.md
-- §2). GATE 0 approved by Erwin, 2026-12-20.
--
-- One row per wissenschaftlich vorgeprüfte Kandidatenfrage. Deliberately
-- NOT a second search index: linked_study_ids only references the existing
-- `studies` cache, never duplicates its content. Four quality dimensions
-- (question_quality, evidence_readiness, report_reliability,
-- market_opportunity) are kept as fully separate columns on purpose — the
-- concept's Scientific Red Team finding was that merging them into one
-- score inevitably lets market demand compensate for weak evidence, which
-- CLAUDE.md forbids. No raw abstract/full-text column, same reasoning as
-- the `studies` table (licensing — CLAUDE.md "no copying unlicensed full
-- text").

create table canonical_questions (
  id uuid primary key default gen_random_uuid(),

  -- Identität
  topic_slug text not null,
  subtopic_slug text,
  question_de text not null,
  question_en text not null,
  question_fr text not null,
  original_market_phrasing text,
  synonyms text[] not null default '{}',
  related_question_ids uuid[] not null default '{}',

  -- Wissenschaftlicher Scope
  question_type text not null check (
    question_type in ('intervention', 'exposure_outcome', 'diagnostic', 'prognostic', 'association', 'other')
  ),
  population text,
  intervention_or_exposure text,
  comparator text,
  outcome text,
  context text,
  exclusion_notes text,

  -- Marktsignale — strukturell getrennt von den Evidenz-Spalten unten,
  -- fliesst nur in die Bearbeitungsreihenfolge ein, nie in die
  -- Evidenzbewertung selbst (docs/EVIDENCE_QUESTION_ENGINE_CONCEPT.md §3-A4).
  signal_source text check (
    signal_source is null or signal_source in ('search_console', 'trends', 'internal_aggregate', 'news', 'manual')
  ),
  signal_detected_at timestamptz,
  demand_indicator numeric,
  market_priority_score numeric,

  -- Evidenz: vier getrennte Qualitätsdimensionen, niemals zu einem
  -- Gesamtscore verrechnet.
  question_quality_status text not null default 'not_assessed' check (
    question_quality_status in ('not_assessed', 'needs_revision', 'ok')
  ),
  question_quality_notes text,
  evidence_readiness_status text not null default 'not_assessed' check (
    evidence_readiness_status in ('not_assessed', 'insufficient', 'preflighted', 'evidence_ready')
  ),
  evidence_readiness_notes text,
  report_reliability_status text not null default 'not_assessed' check (
    report_reliability_status in ('not_assessed', 'claim_auditor_passed', 'claim_auditor_flagged')
  ),
  report_reliability_notes text,

  search_strategy_version text,
  search_databases text[] not null default '{}',
  last_evidence_check_at timestamptz,
  next_evidence_check_at timestamptz,
  linked_study_ids uuid[] not null default '{}',
  linked_report_id uuid references reports (id) on delete set null,
  report_version integer,

  -- Governance
  status text not null default 'CANDIDATE' check (
    status in (
      'CANDIDATE', 'QUESTION_STRUCTURED', 'PREFLIGHTED', 'EVIDENCE_READY',
      'REPORT_VERIFIED', 'REVIEW_REQUIRED', 'SUSPENDED'
    )
  ),
  scientific_approved boolean not null default false,
  scientific_approved_by text,
  scientific_approved_at timestamptz,
  marketing_approved boolean not null default false,
  marketing_approved_by text,
  marketing_approved_at timestamptz,
  -- Append-only Liste [{status, at, reason}] — gleiches Prinzip wie das
  -- bestehende Audit-Log (src/lib/admin/audit-log-repository.ts), kein
  -- neues Tabellenschema nur für Nachvollziehbarkeit.
  status_history jsonb not null default '[]',

  -- Kosten/Wirkung
  preflight_cost_cents integer,
  deep_qualification_cost_cents integer,
  report_cost_cents integer,
  selection_count integer not null default 0,
  teaser_start_count integer not null default 0,
  purchase_count integer not null default 0,
  error_count integer not null default 0,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Verhindert exakte Dubletten derselben Frage im selben Thema/Fragetyp;
-- Nahezu-Dubletten werden separat, kostengünstig geprüft (P0.3), nicht hier
-- erzwungen.
create unique index canonical_questions_dedup_idx
  on canonical_questions (topic_slug, question_type, lower(question_en));

create index canonical_questions_status_idx on canonical_questions (status);
create index canonical_questions_next_check_idx on canonical_questions (next_evidence_check_at);

alter table canonical_questions enable row level security;
