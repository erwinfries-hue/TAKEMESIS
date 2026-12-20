# Technische Architektur: Evidence-Ready Question Engine

Status: **Konzeptentwurf zur Freigabe (GATE 0), noch keine Codeänderung.**
Begleitdokument zu `docs/EVIDENCE_QUESTION_ENGINE_CONCEPT.md` (D1). Dieses
Dokument (D2) beschreibt, *wie* die in D1 beschriebenen Komponenten gebaut
würden, falls Erwin freigibt — keine Implementierung vor GATE 0.

---

## 1. Wiederverwendung bestehender Komponenten (Übersicht)

| Bedarf | Wiederverwendetes Modul | Neu nötig |
|---|---|---|
| Themen-Taxonomie | `src/content/topics.ts` | Unterthema-Ebene (neue Tabelle) |
| Domain-Klassifikation | `src/lib/classification/domain.ts` | — |
| Hochrisiko-Gate | `src/lib/classification/high-risk.ts` | — |
| Stufe-1-Preflight | `src/lib/classification/researchability.ts` (`checkResearchability`) | — |
| Stufe-2-Preflight | `src/lib/search/run-search.ts` + `src/lib/eligibility/eligibility.ts` + Muster aus `src/lib/admin/example-question-check.ts` | Persistenz-Wrapper |
| Quellenrouting | `src/lib/source-adapters/registry.ts` | — |
| Study-Cache | `src/lib/studies/*`, Tabelle `studies` | Query-Erweiterung um Topic-Scan-Herkunft |
| Claim-Prüfung (Report Reliability) | `src/lib/ai/claim-decomposition.ts` + `claim-verification.ts` | — |
| Scheduling | `vercel.json` Crons, Muster `src/app/api/cron/topic-digest` | 2–3 neue Cron-Routen |
| Rate-Limiting/Kosten | `src/lib/security/{limits.ts,get-rate-limiter.ts,rate-limiter.ts}` | Neue Job-Budget-Konstanten |
| Prompt-Injection-Schutz | `src/lib/ai/untrusted-content.ts` | — |
| KI-Gate-Pattern | 5 bestehende Module (z. B. `src/lib/ai/single-question-classification.ts`) | 2 neue Module nach demselben Muster |
| Admin-Oberfläche | `requireAdminSession`, `/admin/example-questions` | Ausbau derselben Seite + 1 neue Review-Seite |
| Analytics | `src/lib/analytics/events.ts` (`sanitizeMetadata`-Allowlist) | Neue, ebenso allowlisted Event-Namen |
| Dublettencache-Muster | `learned_search_terms`-Tabelle (Upsert-Prinzip) | Analoge Struktur für Frage-Dubletten |
| Evidence-Veröffentlichung | `src/content/evidence-checks.ts` (Public Evidence Library) | Erzeugungsprozess statt Handarbeit |

**Kein Rewrite, keine zweite Suchpipeline, keine zweite Datenbank** — exakt
die Vorgabe aus Auftrag §2.1.

---

## 2. Datenmodell

Eine neue Supabase-Tabelle `canonical_questions`, im selben Stil wie die
bestehenden Migrationen (`supabase/migrations/`), RLS aktiviert, keine
unnötigen personenbezogenen Daten.

```sql
create table canonical_questions (
  id uuid primary key default gen_random_uuid(),

  -- Identität
  topic_slug text not null,                 -- FK auf topics.ts (keine DB-FK, da topics.ts statisch ist)
  subtopic_slug text,                        -- neue Unterthema-Ebene, optional
  question_de text not null,
  question_en text not null,
  question_fr text not null,
  original_market_phrasing text,             -- Herkunftsformulierung, falls von A1/A2/A3
  synonyms text[] not null default '{}',
  related_question_ids uuid[] not null default '{}',

  -- Wissenschaftlicher Scope
  question_type text not null,               -- 'intervention' | 'exposure_outcome' | 'diagnostic' | 'prognostic' | 'association' | 'other'
  population text,
  intervention_or_exposure text,
  comparator text,
  outcome text,
  context text,
  exclusion_notes text,

  -- Marktsignale (getrennt von Evidenz, nie vermischt)
  signal_source text,                        -- 'search_console' | 'trends' | 'internal_aggregate' | 'news' | 'manual'
  signal_detected_at timestamptz,
  demand_indicator numeric,                  -- nur Priorisierungs-Hilfswert, NIE Teil der Evidenzbewertung
  market_priority_score numeric,

  -- Evidenz (vier getrennte Dimensionen — niemals zu einem Score verrechnet)
  question_quality_status text,              -- 'not_assessed' | 'needs_revision' | 'ok'
  question_quality_notes text,
  evidence_readiness_status text,            -- 'not_assessed' | 'insufficient' | 'preflighted' | 'evidence_ready'
  evidence_readiness_notes text,
  report_reliability_status text,            -- 'not_assessed' | 'claim_auditor_passed' | 'claim_auditor_flagged'
  report_reliability_notes text,
  market_opportunity_status text,            -- getrennt geführt, siehe oben (demand_indicator/market_priority_score)

  search_strategy_version text,
  search_databases text[] not null default '{}',
  last_evidence_check_at timestamptz,
  next_evidence_check_at timestamptz,
  linked_study_ids uuid[] not null default '{}',   -- Referenzen in die bestehende studies-Tabelle
  linked_report_id uuid references reports(id),    -- nur gesetzt bei Modell B (Verified Report Asset)
  report_version integer,

  -- Governance
  status text not null default 'CANDIDATE',  -- CANDIDATE | QUESTION_STRUCTURED | PREFLIGHTED | EVIDENCE_READY | REPORT_VERIFIED | REVIEW_REQUIRED | SUSPENDED
  scientific_approved boolean not null default false,
  scientific_approved_by text,
  scientific_approved_at timestamptz,
  marketing_approved boolean not null default false,
  marketing_approved_by text,
  marketing_approved_at timestamptz,
  status_history jsonb not null default '[]', -- append-only Liste {status, at, reason}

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

create unique index canonical_questions_dedup_idx
  on canonical_questions (topic_slug, question_type, lower(question_en));

alter table canonical_questions enable row level security;
```

**Bewusste Design-Entscheidungen, abweichend vom Auftragsvorschlag:**

- `demand_indicator`/`market_priority_score` sind strukturell von den drei
  Evidenz-Status-Feldern getrennt — es gibt **keinen** gemeinsamen
  Gesamtscore in der Datenbank, weil ein einzelnes Feld in der Praxis immer
  irgendwann vermischt wird (Red Team, Scientific). Jede Anzeige muss alle
  vier Dimensionen einzeln lesen.
- Kein Volltext-/Rohabstract-Feld — wie bei der bestehenden `studies`-
  Tabelle bewusst ausgeschlossen (Lizenzfrage, `CLAUDE.md`).
- `status_history` als Append-only-JSON statt eigener Tabelle, analog zum
  bereits bestehenden Audit-Log-Muster (`src/lib/admin/
  audit-log-repository.ts`) — kein neues Tabellenschema für reine
  Nachvollziehbarkeit nötig.

## 3. Agenten und Schnittstellen

Alle Agenten laufen als Vercel-Cron-Routen nach dem Muster von
`src/app/api/cron/topic-digest`, nicht als separates Agenten-Framework:

| Route | Zweck | Frequenz (Vorschlag) |
|---|---|---|
| `/api/cron/market-signal-scan` | A1 (nur erlaubte Aggregate) + A2 News | wöchentlich |
| `/api/cron/publication-scan` | A3 — neue Publikationen je aktiver `topic_slug`/`subtopic_slug` über bestehende Adapter-Registry | wöchentlich, gestaffelt pro Topic (nicht alle am selben Tag — Lastschutz) |
| `/api/cron/candidate-preflight-queue` | B + C Stufe 1/2 für `CANDIDATE`-Einträge, priorisiert nach `market_priority_score` | täglich, mit festem Tagesbudget (Abschnitt 6) |
| `/api/cron/catalogue-revalidation` | E2 — `EVIDENCE_READY`/`REPORT_VERIFIED`-Einträge mit abgelaufenem `next_evidence_check_at` erneut prüfen | wöchentlich |

Jede Route: idempotent (verarbeitet nur Einträge mit passendem Status,
kein Doppel-Update bei Zweitlauf), mit Job-Log (reuse Muster
`generation_started`/`report_failed` aus `src/lib/analytics/events.ts`,
neue analoge Event-Namen für Preflight-Schritte), Abbruch bei
Budget-Erschöpfung statt Teilverarbeitung mit falschem Status.

Zwei neue KI-Module, exakt nach dem Muster der 5 bestehenden:

- `src/lib/ai/question-engineering.ts` — Marktformulierung →
  strukturierte Frage(n) + Fragetyp + PICO-o.-ä.-Felder. Flag
  `QUESTION_ENGINEERING_AI_ENABLED`.
- `src/lib/ai/market-signal-scoring.ts` — nur für A2 (Medientext-Snippet →
  Themenbezug ja/nein, nie Evidenzbewertung). Flag
  `MARKET_SIGNAL_SCORING_AI_ENABLED`.

Beide: Zod-Tool-Schema, `wrapUntrustedText` auf jedem extern stammenden
Text, fail-open (Fehler ⇒ Kandidat bleibt im vorherigen Status, nie
verloren oder automatisch falsch hochgestuft).

## 4. Verarbeitungsabläufe

```
A1/A2/A3 (Cron)
   → neuer oder aktualisierter Eintrag, status=CANDIDATE, signal_source gesetzt
   → Dedup-Check gegen canonical_questions_dedup_idx + Domain-Vorfilter
        ja, Dublette  → related_question_ids ergänzt, kein neuer Eintrag
        nein           → weiter

question-engineering.ts (B, Preflight-Queue-Cron)
   → question_type + PICO-o.-ä.-Felder gesetzt, status=QUESTION_STRUCTURED
   → Fehler/Timeout  → status bleibt CANDIDATE, error_count++, Retry nächster Lauf

checkResearchability (C Stufe 1, reuse, Preflight-Queue-Cron)
   → nicht recherchierbar  → status=SUSPENDED, Begründung in status_history
   → recherchierbar        → weiter

runSearchWithAdapters + assessEligibility (C Stufe 2, reuse, Preflight-Queue-Cron,
nur für die nach market_priority_score priorisierten Top-N des Tagesbudgets)
   → not_eligible              → status=SUSPENDED
   → eligible_with_limitations → status=PREFLIGHTED, evidence_readiness_status gesetzt
   → eligible                  → status=EVIDENCE_READY

(nur Modell B, nur manuell final freigegebene Fragen)
buildPremiumReportData + enrichPremiumReportWithAi + verifyClaims (reuse)
   → Claim Auditor meldet Flag  → status=REVIEW_REQUIRED, report NICHT veröffentlicht
   → Claim Auditor sauber       → status=REPORT_VERIFIED, linked_report_id gesetzt

catalogue-revalidation-Cron
   → neue relevante Studie in studies-Cache seit last_evidence_check_at
        EVIDENCE_READY/REPORT_VERIFIED  → status=REVIEW_REQUIRED
   → Retraction/Integritätswarnung erkannt → status=REVIEW_REQUIRED, marketing_approved=false
```

Jeder Übergang wird in `status_history` angehängt (`{status, at, reason}`)
— nachvollziehbar wie vom Auftrag (E2) verlangt, ohne neue
Versionierungs-Infrastruktur.

## 5. Statusmodell

Exakt wie in Auftrag C5 vorgegeben. Ergänzend: der Übergang
`REVIEW_REQUIRED → SUSPENDED` erfordert **immer** eine manuelle
Admin-Aktion (kein Cron darf eine Frage endgültig sperren) — ebenso der
Übergang zu `scientific_approved=true`/`marketing_approved=true` (immer
Admin-Aktion, nie automatisch, Auftrag E5/E6).

## 6. Fehlerbehandlung und Kostenkontrolle

Neue Konstanten nach dem bestehenden Muster in `src/lib/security/limits.ts`:

```ts
export const PUBLICATION_SCAN_DAILY_ADAPTER_BUDGET = 50;   // je Adapter, getrennt von Nutzer-Rate-Limits
export const CANDIDATE_PREFLIGHT_DAILY_BUDGET = 20;         // Stufe-2-Läufe/Tag
export const AUTO_CREATED_CANDIDATES_DAILY_LIMIT = 30;      // Red-Team-Korrektur AI-Governance
export const QUESTION_ENGINEERING_AI_DAILY_LIMIT = 50;
export const MARKET_SIGNAL_SCORING_AI_DAILY_LIMIT = 50;
```

Jeder Cron bricht bei Budget-Erschöpfung sauber ab (verbleibende Kandidaten
bleiben im aktuellen Status, nächster Lauf macht weiter) — fail-open im
Sinn von "nichts wird fälschlich hochgestuft", nicht im Sinn von
"unbegrenzt weiterlaufen". Einzelne Request-Fehler (Adapter down, KI-Call
Timeout) erhöhen `error_count`, lösen nach 3 Fehlversuchen `REVIEW_REQUIRED`
statt endlosem Retry aus.

## 7. Sicherheit und Versionierung

- Jeder externe Text (Marktformulierung, News-Snippet, Publikationstitel/
  -abstract-Metadaten) läuft durch `wrapUntrustedText` vor jedem KI-Call —
  identisch zur bestehenden Praxis, keine Ausnahme für "interne" Agenten.
- `search_strategy_version` + `report_version` ermöglichen Reproduzierbarkeit
  (Auftrag C1) ohne neue Versionstabelle — einfache Textfelder, analog zu
  `PREMIUM_REPORT_VERSION` in `src/lib/reports/premium-report.ts`.
- RLS auf `canonical_questions` wie bei jeder anderen Tabelle in diesem
  Projekt; kein öffentlicher Lesezugriff auf die Rohtabelle — die
  öffentliche Katalogseite liest über eine serverseitige Funktion, die nur
  freigegebene Felder (nie `question_quality_notes`/interne Kosten)
  zurückgibt.
- Keine neue Secret-/Key-Verwaltung nötig für A3 (bestehende Adapter-Keys),
  für A1 (Search Console) und A2 (News-API) gilt die bestehende
  Human-Stop-Condition-Regel (`docs/CLAUDE.md` — "secret"/"account
  permission").
