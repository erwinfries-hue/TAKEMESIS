# Priorisierter Implementation Plan: Evidence-Ready Question Engine

Status: **GATE 0 freigegeben (Erwin, 2026-12-20).** P0.1-P0.6
vollständig umgesetzt, getestet (production-ready). P0.7 (Pilotbenchmark)
teilweise durchgeführt — siehe dessen Fortschrittsvermerk unten und
`docs/EVIDENCE_QUESTION_ENGINE_BENCHMARK.md`. Empfehlung: CONDITIONAL GO
für GATE 2, zwei offene Blocker (Anthropic-Key, manuelle Fachprüfung).
Begleitdokument zu D1 (`EVIDENCE_QUESTION_ENGINE_CONCEPT.md`) und D2
(`EVIDENCE_QUESTION_ENGINE_ARCHITECTURE.md`). Nach Erwins Freigabe dieses
Plans darf der genehmigte P0-Umfang selbstständig umgesetzt werden (GATE 1),
Tests und Fehlerkorrekturen inklusive — weitere Rückfragen nur bei
wesentlichen Scope-Änderungen oder den in `docs/CLAUDE.md` genannten
Human-Stop-Conditions.

---

## P0 — Qualitätsnachweis und Produktkern

### P0.1 — Datenmodell `canonical_questions`

- **Ergebnis:** Neue Supabase-Migration (`canonical_questions`-Tabelle wie
  in D2 §2 spezifiziert, RLS aktiv) + Repository-Interface
  (`CanonicalQuestionRepository`, Supabase- und In-Memory-Implementierung —
  exakt das Muster von `StudyCacheRepository`).
- **Betroffene Module:** `supabase/migrations/`, neues `src/lib/questions/`.
- **Priorität:** P0, Voraussetzung für alles Weitere.
- **Aufwand:** klein-mittel (1 Migration, 2 Repository-Implementierungen,
  Unit-Tests nach bestehendem Muster).
- **Abhängigkeiten:** keine.
- **Zusätzliche Betriebskosten:** keine (Supabase-Tabelle, kein neuer
  Dienst).
- **Risiken:** Schema muss die vier getrennten Dimensionen sauber abbilden
  (Red Team Scientific) — Code-Review-Punkt vor Merge.
- **Tests:** Unit-Tests für Repository (CRUD, Dedup-Index-Verhalten,
  Status-Übergänge), nach dem Muster von
  `src/lib/studies/*.test.ts`.
- **Abnahmekriterium:** Migration läuft fehlerfrei, Repository-Tests grün,
  kein Zugriff auf die Tabelle ohne RLS-Kontext möglich (verifiziert per
  Test).

### P0.2 — Wissenschaftliche Fragestandardisierung (`question-engineering.ts`)

- **Ergebnis:** Neues KI-Modul exakt nach dem 5×-bewährten Muster
  (`single-question-classification.ts` als Vorlage), plus Wrapper mit
  Flag/Rate-Limit/Fail-open (`src/lib/classification/
  question-engineering-check.ts`, analog zu `single-question-check.ts`).
- **Betroffene Module:** `src/lib/ai/question-engineering.ts`,
  `src/lib/classification/question-engineering-check.ts`,
  `src/lib/env/schema.ts` (`QUESTION_ENGINEERING_AI_ENABLED`),
  `src/lib/security/limits.ts`.
- **Priorität:** P0.
- **Aufwand:** mittel (neues KI-Modul + Tests, aber bewährtes Muster).
- **Abhängigkeiten:** P0.1 (schreibt in `canonical_questions`).
- **Zusätzliche Betriebskosten:** Anthropic-API-Calls, begrenzt durch
  eigenes Tageslimit (siehe D2 §6).
- **Risiken:** Fragetyp-Fehlklassifikation (z. B. Interventionsfrage als
  Assoziationsfrage behandelt) — Mitigation: Admin-Review-Pflicht vor
  `scientific_approved=true` fängt das ab, kein automatischer
  Qualitätsclaim.
- **Tests:** Unit-Tests analog zu `single-question-classification.test.ts`
  (gültige/ungültige Antworten, Prompt-Injection-Fälle über
  `wrapUntrustedText`).
- **Abnahmekriterium:** 10 manuell geprüfte Marktfragen (aus den
  bestehenden Topic-Beispielen) werden korrekt in Fragetyp + Scope-Felder
  überführt; keine Regression in bestehenden 1282 Tests.

### P0.3 — Semantische Dublettenprüfung

- **Ergebnis:** Günstiger Vorfilter (Domain + Term-Overlap, kein KI-Call)
  plus Dedup-Unique-Index aus P0.1; KI-Vergleich nur für Grenzfälle.
- **Betroffene Module:** `src/lib/questions/duplicate-check.ts` (neu,
  reuse `classifyDomain`).
- **Priorität:** P0.
- **Aufwand:** klein.
- **Abhängigkeiten:** P0.1, P0.2.
- **Zusätzliche Betriebskosten:** minimal (seltene KI-Calls).
- **Risiken:** Falsch-Positive (zwei tatsächlich unterschiedliche Fragen
  als Dublette markiert) — Mitigation: Zusammenlegung ist nur ein
  Vorschlag, erfordert Admin-Bestätigung (Auftrag B5 — "dürfen nicht allein
  wegen ähnlicher Formulierung zusammengelegt werden").
- **Tests:** Unit-Tests mit den bekannten echten Beispielen (z. B.
  "Hilft Kreatin beim Muskelaufbau?" DE/EN/FR-Varianten vs. "Schadet
  Kreatin der Niere?" — bewusst keine Dublette).
- **Abnahmekriterium:** 0 falsch zusammengelegte Fragen im Testset.

### P0.4 — Evidence Preflight (Stufe 1 + 2)

- **Ergebnis:** Stufe 1 = direkter Aufruf von `checkResearchability`
  (keine neue Logik). Stufe 2 = neue Funktion
  `runDeepQualification(canonicalQuestion)`, die `runSearchWithAdapters` +
  `assessEligibility` aufruft und das Ergebnis persistiert (Erweiterung des
  bestehenden Musters aus `checkExampleQuestionsForTopic`).
- **Betroffene Module:** `src/lib/questions/preflight.ts` (neu),
  `src/lib/search/run-search.ts` (nur Aufruf, keine Änderung),
  `src/lib/eligibility/eligibility.ts` (nur Aufruf, keine Änderung).
- **Priorität:** P0, wichtigster Teil (Auftrag: "wichtigster Teil des
  Projekts").
- **Aufwand:** mittel.
- **Abhängigkeiten:** P0.1–P0.3.
- **Zusätzliche Betriebskosten:** echte Adapter-Calls pro Kandidat
  (OpenAlex/Crossref/Europe PMC/NCBI/CORE — selbe Kosten wie eine normale
  Nutzersuche), begrenzt durch `CANDIDATE_PREFLIGHT_DAILY_BUDGET`.
- **Risiken:** Reine Trefferzahl wird fälschlich als Qualitätssignal
  verwendet (Auftrag C4, No-Go) — Mitigation: `evidence_readiness_status`
  wird **ausschliesslich** aus `EligibilityStatus` abgeleitet (bereits
  misst Eligibility Relevanz, nicht nur Zahl), kein zusätzlicher
  Zähl-Score.
- **Tests:** Reuse-Verifikation (dieselben 50 Benchmark-Fragen aus
  `benchmark-questions.ts` laufen unverändert durch Stufe 2 und liefern
  dieselben Eligibility-Ergebnisse wie im normalen Suchpfad — Regressionstest,
  dass der neue Wrapper die bestehende Pipeline nicht verändert).
- **Abnahmekriterium:** Für alle 50 Benchmark-Fragen liefert Stufe 2
  exakt dasselbe `EligibilityStatus` wie der bestehende `/search`-Pfad
  (Diff-Test) — harte Voraussetzung, bevor Stufe 2 für echte Kandidaten
  läuft.

### P0.5 — Qualitätsstatus und Versionierung

- **Ergebnis:** Statusmaschine (D2 §5) implementiert, `status_history`
  wird bei jedem Übergang befüllt, zwei getrennte Freigabe-Flags
  (`scientific_approved`, `marketing_approved`).
- **Betroffene Module:** `src/lib/questions/status-transitions.ts` (neu).
- **Priorität:** P0.
- **Aufwand:** klein-mittel.
- **Abhängigkeiten:** P0.1, P0.4.
- **Risiken:** Automatischer Übergang zu einem Freigabe-Status ohne
  Admin-Aktion (Auftrag E5/E6, No-Go) — Mitigation: Code-Review-Punkt,
  beide Freigabe-Flags haben keinen Cron-Schreibzugriff (nur Admin-Route).
- **Tests:** Unit-Tests für jeden erlaubten/verbotenen Übergang.
- **Abnahmekriterium:** Kein automatisierter Test-Lauf kann
  `scientific_approved`/`marketing_approved` ohne simulierte
  Admin-Session auf `true` setzen.

### P0.6 — Erster navigierbarer Fragenkatalog (UX)

- **Ergebnis:** Neue Route (Name final mit Erwin abstimmen, Vorschlag
  `/[locale]/questions`), Themenbrowser über `topics.ts` + Unterthema aus
  `canonical_questions`, Question Cards mit echtem Status, Verlinkung in
  die bestehende Suchseite (`/search?q=...`).
- **Betroffene Module:** `src/app/[locale]/questions/`, neue Komponenten
  analog zu bestehenden Topic-/Evidence-Library-Seiten.
- **Priorität:** P0.
- **Aufwand:** mittel.
- **Abhängigkeiten:** P0.1–P0.5 (zeigt nur Fragen mit echtem Status).
- **Risiken:** Zu grosser Katalog wirkt unübersichtlich (UX Red Team) —
  Mitigation: P0 zeigt bewusst nur 8–10 Fragen, kein Wachstum vor GATE 2.
- **Tests:** Playwright-E2E (Katalogseite rendert, Klick auf Frage führt
  zur korrekten vorausgefüllten Suche), Snapshot für Question Card mit
  jedem möglichen Status (nie mehr Sicherheit zeigen als erreicht).
- **Abnahmekriterium:** 8–10 echte, manuell freigegebene Fragen sichtbar,
  jede mit korrektem, ehrlichem Status; Playwright grün; `npm run test:a11y`
  grün.

### P0.7 — Pilotbenchmark gegen bestehendes TEKMESIS

- **Ergebnis:** Vergleich freie Fragestellung vs. kuratierter
  Katalog-Weg anhand derselben inhaltlichen Fragen (Auftrag 11.2) — Nutzung
  der bestehenden 50 Benchmark-Fragen plus der 8–10 neuen Katalogfragen.
- **Betroffene Module:** neue Testdatei `src/lib/questions/
  pilot-benchmark.test.ts` oder vergleichbar, reuse
  `benchmark-questions.ts`.
- **Priorität:** P0, letzter Schritt vor GATE 2.
- **Aufwand:** klein-mittel (Messung, nicht Neubau).
- **Abhängigkeiten:** P0.1–P0.6.
- **Risiken:** Scheinverbesserung durch bevorzugt einfache Themen (Auftrag
  11.2, explizit genannt) — Mitigation bereits eingebaut: dieselben
  Fragen in beiden Pfaden.
- **Tests:** siehe Ergebnis — das P0.7-"Ergebnis" ist selbst ein
  Testlauf/Messung, kein neuer Code.
- **Abnahmekriterium:** Dokumentierter Vergleichsbericht (Vorlage für D4,
  `EVIDENCE_QUESTION_ENGINE_BENCHMARK.md`) mit den KPIs aus Auftrag 11.3
  (Precision/Recall gegen Referenzmenge, Anteil korrekt formulierter
  Fragen, Kosten pro Kandidat) — **kein** GO für GATE 3, solange dieser
  Bericht keine echte Verbesserung zeigt oder nicht zeigt, warum nicht.

**Status (20.12.2026):** `pilot-benchmark.ts` (KPI-Berechnung,
getestet) gebaut. Zusätzlich ein echter, erweiterter Live-Pilotlauf
durchgeführt (6 statt 3 Markt-/strukturiert-Fragenpaare über 6
verschiedene Themen, echte Netzwerkaufrufe an OpenAlex/Crossref/NCBI/
arXiv, zwei Durchgänge) — siehe
`docs/EVIDENCE_QUESTION_ENGINE_BENCHMARK.md` für die vollständigen,
unverfälschten Ergebnisse und `docs/EVIDENCE_QUESTION_ENGINE_REVIEW_WORKSHEET.md`
für 48 echte Treffer als ausfüllbare Arbeitsvorlage für Erwins/einer
Fachperson manuelle Tiefenprüfung. Kernbefund (bestätigt über 6 Themen):
Fragestrukturierung hilft stark bei lexikalisch mehrdeutigen oder zu
generischen Begriffen (Kreatin/Kreatin-Kinase: offTopicShare 89,6 % →
16,7 %; Ausdauersport/Psyche: 86,7 % → 15,6 %; Social Media/Wohlbefinden:
74,3 % → 0 %), nur teilweise bei populärwissenschaftlich verrauschten
Themen (Melatonin: 75,0 % → 57,8 %) und kaum bei bereits eindeutigen
Begriffen (Homeoffice: 4,4 % → 2,2 %; Smartphone/Schlaf: 26,7 % →
17,8 %) — **keine pauschale Verbesserung, ehrlich differenziert
berichtet; keines der 6 Themen verschlechterte sich.** Zusätzlicher,
unabhängiger Befund (nicht Teil der Question Engine, sondern der
bestehenden Screening-Pipeline): mehrfache "Peer Review Report For:"-
Einträge von F1000Research zur selben Studie werden als eigene Treffer
gezählt — dokumentiert, bewusst nicht in diesem Paket behoben. Nicht
abgeschlossen: die volle Auftrags-11.1-Skala (60-100 Kandidaten) und
eine echte, protokollierte Precision/Recall-Messung gegen die jetzt
bereitgestellte Referenzmenge — beides blockiert auf (a) einen
Anthropic-Key für `QUESTION_ENGINEERING_AI_ENABLED` (Human Stop
Condition "secret", derselbe Blocker wie beim offenen
PKG-1/PKG-10-Testlauf) und (b) Erwins/einer Fachperson tatsächliche
Tiefenprüfung anhand der Arbeitsvorlage. Empfehlung bis dahin:
**CONDITIONAL GO für GATE 2**, kein uneingeschränktes GO für GATE 3.

---

## P1 — Automatische Erweiterung und Vermarktung (nach bestandenem P0)

Kurz skizziert, Detailplanung erst nach P0.7-Ergebnis sinnvoll:

1. **Market & Research Radar** (`/api/cron/market-signal-scan`,
   `/api/cron/publication-scan`) — nur zulässige Quellen (D1 §6), eigene
   Tagesbudgets (D2 §6).
2. **Automatisierter Kandidatenpool** — `/api/cron/
   candidate-preflight-queue`, `AUTO_CREATED_CANDIDATES_DAILY_LIMIT`
   (Red-Team-Korrektur AI-Governance).
3. **Kontrollierte laufende Revalidierung** — `/api/cron/
   catalogue-revalidation`, reuse `studies`-Cache-Wachstumssignal.
4. **Market Opportunity Ranking** — reine Priorisierungsfunktion,
   getrennt von Evidenzbewertung (D2 §2).
5. **Marketing-Agent-Schnittstelle** — `src/lib/ai/
   marketing-draft-generation.ts`, nur Entwürfe, keine Veröffentlichung.
6. **Qualitätsgeprüfte öffentliche Evidence-Seiten** — Erzeugungsprozess
   für neue `evidence-checks.ts`-Einträge aus `REPORT_VERIFIED`-Fragen,
   weiterhin mit Erwins manueller Schlussfreigabe (wie heute).

Jedes P1-Arbeitspaket bekommt vor Umsetzung dieselbe Abnahmekriterien-
Struktur wie P0, sobald GATE 2 bestanden ist — hier bewusst nicht
vorweggenommen, um keine Scheingenauigkeit vor echten Pilotdaten zu
erzeugen.

## P2 — Langfristige Differenzierung

Unverändert gegenüber Auftrag Abschnitt 13, P2 — bewusst nicht
detailliert, da von P0/P1-Ergebnissen abhängig (adaptive
Aktualisierungsintervalle, Evidence Graph, Research Gaps,
personalisierte Empfehlungen ohne sensible Profile, Living Evidence
Reports, Qualitätsprognosen).

---

## Zusammenfassung P0-Aufwand

Kein Arbeitspaket erfordert einen Rewrite oder ein neues Framework. Der
grösste Einzelaufwand liegt in P0.4 (Preflight-Wrapper) und P0.6
(Katalog-UI) — beide bauen auf bestehenden, bereits produktiv laufenden
Modulen auf. Realistische Reihenfolge: P0.1 → P0.2/P0.3 parallel → P0.4 →
P0.5 → P0.6 → P0.7. Kein Schritt braucht eine neue produktive
Veröffentlichung vor P0.7s Ergebnis (GATE 2).
