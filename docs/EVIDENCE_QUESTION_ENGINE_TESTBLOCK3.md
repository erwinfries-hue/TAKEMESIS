# TEKMESIS – Evidence-Ready Question Engine (Testblock 3, Final Launch Audit)

**Datum:** 2026-12-23
**Status:** TESTED (Mischung aus bereits bestehender automatisierter Testabdeckung + neuer Live-Verifikation heute)

## Was geprüft wurde

Die Evidence-Ready Question Engine (P0.1–P0.8,
`docs/EVIDENCE_QUESTION_ENGINE_PLAN.md`) verwaltet den Katalog-Lebenszyklus
einer Frage von `CANDIDATE` bis `REPORT_VERIFIED`/`EVIDENCE_READY`:
Dubletten-Vorfilter (P0.3), zweistufiger Preflight (P0.4), Statusmaschine
(P0.5), Admin-Cockpit (P0.8). Dieser Testblock fasst die bereits bestehende,
reale (nicht gemockte Logik prüfende) Testabdeckung zusammen und ergänzt sie
um eine neue Live-Verifikation von heute (Stufe 2 gegen echte Quellen-APIs).

## Bestehende automatisierte Abdeckung (Teil der 1483 grünen Unit-Tests)

| Komponente | Datei | Tests | Was real geprüft wird |
|---|---|---|---|
| Dubletten-Vorfilter (P0.3) | `duplicate-check.ts` | 7 | Mechanische Term-Overlap-Heuristik, nie ein AI-Call — deterministisch, kein KI-Key nötig |
| Preflight Stufe 1+2 (P0.4) | `preflight.ts` | 9 | `runResearchabilityPreflight` (Fast-Path+AI-Fallback) und `runDeepQualification` (echte `runSearchWithAdapters`+`assessEligibility`-Verkettung) |
| Stufe-2-Parität mit `/search` | `preflight-benchmark-parity.test.ts` | 60 (`it.each` über das ganze Benchmark) | Harte Abnahmekriterium aus dem Plan: `runDeepQualification` liefert für alle 60 Benchmark-Fragen exakt denselben `EligibilityStatus` wie der bestehende `/search`-Pfad bei identischem Fake-Adapter |
| Admin-Cockpit-Aktionen (P0.8) | `candidate-actions.ts` | 10 | Anlegen, Dubletten-Flagging, Statuswechsel, wissenschaftliche/Marketing-Freigabe, inkl. Audit-Log-Eintrag pro Aktion |
| Statusmaschine (P0.5) | `status-transitions.ts` | 20 | **Governance-Kontrolle, real verifiziert:** ein Cron-Job darf `REVIEW_REQUIRED`/`SUSPENDED` NIE selbst auflösen und NIE selbst nach `REPORT_VERIFIED` befördern — nur eine explizite Admin-Aktion (direkte Umsetzung des Red-Team-Funds in `EVIDENCE_QUESTION_ENGINE_CONCEPT.md` §12: "ein Cron darf nie die Instanz sein, die eine Frage endgültig freigibt oder sperrt") |
| Fragenkatalog-Zusammenfassung (P0.6) | `catalogue.ts` | 3 | — |
| Pilotbenchmark (P0.7) | `pilot-benchmark.ts` | 3 | Vergleichsmetriken (offTopicShare etc.) gegen echte `runSearchWithAdapters`-Ergebnisse |
| Fragen-Engineering-Gate (P0.2) | `question-engineering-check.ts` | 5 | Rate-Limit/Flag/Fail-Open-Vertrag — **das AI-Modul selbst (`engineerScientificQuestions`) ist in dieser Sandbox nicht live testbar, siehe unten** |

## Neue Live-Verifikation heute: Stufe 2 gegen echte Quellen-APIs

`runDeepQualification()` (Stufe 2) für 4 reale Kandidatenfragen direkt
gegen die echten, kostenlosen Quellen-APIs ausgeführt (kein Anthropic-Key
nötig, Stufe 2 ist rein mechanisch):

| Frage | Eligibility | includedCount | resultBearingCount | notEligibleReason |
|---|---|---|---|---|
| "Hilft Kreatin beim Muskelaufbau?" | `eligible` | 28 | 22 | — |
| "Hilft ein Nahrungsergänzungsmittel namens 'Zelltonin-X' beim Abnehmen?" (erfundenes Produkt) | `not_eligible` | 0 | 0 | `mostly_off_topic` |
| "Wie viele Studien zu digitalem Detox bei Berufstätigen über 50 in ländlichen Regionen gibt es?" (sehr eng) | `not_eligible` | 0 | 0 | `mostly_off_topic` |
| "Verbessert eine mediterrane Ernährung die kognitive Leistung im Alter?" | `eligible_with_limitations` | 4 | 4 | — |

Alle 3 im System vorgesehenen `EligibilityStatus`-Ausprägungen wurden also
real, nicht nur im Fake-Adapter-Test, beobachtet. Der letzte Fall (nur 4
von 30 Kandidaten eingeschlossen) fiel in dasselbe, in Testblock 1
dokumentierte Zeitfenster mit teilweisem Quellen-Ausfall (Europe PMC/NCBI) —
die niedrige Trefferzahl ist dadurch mitverursacht und nicht allein als
Aussage über die Frage selbst zu werten (siehe Testblock-1-Dokument,
Befund C).

## Ehrlich nicht verifizierbar in dieser Sandbox

- **P0.2 Fragen-Engineering (`engineerScientificQuestions`):** braucht
  echten `ANTHROPIC_API_KEY`, nicht vorhanden. `question-engineering-check.test.ts`
  prüft nur den Rate-Limit-/Fail-Open-Vertrag drumherum, nicht die
  tatsächliche KI-Strukturierungsqualität einer rohen Kandidatenfrage.
- **Preflight Stufe 1 AI-Fallback (`checkResearchability`):** ohne Key
  fällt sie strukturell immer auf `researchable: true` (`ai_unavailable`)
  zurück — der Fast-Path-Zweig (mechanisch) ist dagegen vollständig
  real verifiziert (60/60 Benchmark-Fragen).

## Status

**TESTED.** Keine neuen Funde in diesem Testblock — die Governance-Kontrolle
(Cron darf nie final freigeben/sperren) und die Stufe-2-Parität mit `/search`
sind die beiden Punkte, die am meisten Vertrauen rechtfertigen: beide real,
nicht nur konzeptionell, gegen die tatsächliche Logik geprüft.
