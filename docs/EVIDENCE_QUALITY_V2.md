# Evidence Quality V2.0 — Claim-to-Source-Verifikation (PKG-1)

**Status:** TESTED (siehe `docs/LAUNCH_V2_TEST_RESULTS.md` für den vollständigen Regressionsbeleg; Implementierung in Commit `1601238`)
**Gehört zu:** `docs/LAUNCH_V2_PLAN.md`, Paket PKG-1
**Bindende Projektregel:** `docs/CLAUDE.md` — "No implementation before concept approval"

## 1. Zweck

Jede im Premium-Report gezeigte Kernaussage soll nachweisbar auf konkrete Quellenstudien zurückführbar sein, mit expliziter Klassifikation (unterstützt/teilweise unterstützt/widersprochen/nicht eindeutig) und explizitem Verifikationsstatus — statt bislang rein freitextlicher, nur promptseitig "geerdeter" Synthese ohne strukturierte Rückverfolgbarkeit (Audit-Befund AUD-01, S1).

Der Auftrag erlaubt ausdrücklich einen zweiten KI-Prüfpass als **zusätzliche** Kontrollebene — er ersetzt keine echte Quellenprüfung, sondern macht die bestehende Synthese nachprüfbar strukturiert statt rein freitextlich.

## 2. Ist-Zustand (verifiziert)

- `src/lib/ai/study-extraction.ts`: extrahiert pro Studie strukturierte Felder (Population, Intervention, Outcome, Ergebnis, Unsicherheit, Limitationen, Funding/Conflicts) via Claude-Tool-Use, Zod-validiert.
- `src/lib/ai/report-synthesis.ts`: ein Tool-Use-Call erzeugt `{ keyFindings: string[], synthesis: string, practicalInterpretation: string }` aus Frage + Confidence-Label + Studienliste. Schema: `REPORT_SYNTHESIS_RESULT_SCHEMA` (Zod), erzwungener Tool-Use (`record_report_synthesis`). **Kein Claim-ID-, kein Quellenbezugsfeld vorhanden.**
- `src/lib/reports/premium-report.ts`: `PremiumReportData`-Interface bereits mit `keyFindings` (nullable), `evidencePassport`, `profiles` (inkl. `citation`, `doi`, `sourceUrl` je Studie).
- `src/lib/reports/generate-report-content.ts`: ruft `enrichPremiumReportWithAi(...)` auf, Ergebnis wird über `deps.reportRepository.update(reportId, {...})` persistiert — in einer `jsonb`-Spalte (`final_payload`, siehe `supabase/migrations/20260725220000_init_core_schema.sql`). **Keine SQL-Migration nötig** — neue Felder sind additive Erweiterungen des bestehenden JSON-Payloads.
- Bestehendes Fail-safe-Muster (laut `docs/OPEN_RISKS.md`): ungültige/fehlerhafte KI-Antwort → Zod-Validierung schlägt fehl → `null`-Fallback, nie ein unchecked `as`-Cast.
- Env-Gate-Muster: `AI_EXTRACTION_ENABLED` schaltet bestehende KI-Pfade ab, ohne Code-Revert.

## 3. Neues Datenmodell

```ts
// src/lib/ai/claim-verification.ts
export type ClaimClassification =
  | "supported"
  | "partially_supported"
  | "contradicted"
  | "inconclusive";

export type ClaimVerificationStatus =
  | "verified"       // KI-Prüfpass erfolgreich durchgelaufen
  | "unverifiable"   // KI-Prüfpass nicht verfügbar / fehlgeschlagen — NIE als "verified" ausgegeben
  | "flagged";        // KI-Prüfpass lief, aber mit Unsicherheits-/Konflikt-Hinweis

export interface ClaimVerification {
  claimId: string;
  statement: string;                 // exakter Satz aus keyFindings/synthesis
  supportingStudyIds: string[];      // Referenz auf PremiumStudyProfile-Einträge (citation/doi)
  classification: ClaimClassification;
  verificationStatus: ClaimVerificationStatus;
  limitationsNote: string | null;
}
```

Erweiterung von `PremiumReportData` (additiv, kein bestehendes Feld entfernt/verändert):

```ts
claimVerifications: ClaimVerification[] | null; // null = Prüfpass nicht gelaufen (AI deaktiviert oder Fehler)
```

## 4. Neuer Verifikations-Schritt

- Eigenständiges Modul `src/lib/ai/claim-verification.ts`, analog zu `report-synthesis.ts` aufgebaut: ein Claude-Tool-Use-Call mit erzwungenem Tool (`record_claim_verification`), Zod-Schema für die Antwort.
- **Eingabe ausschliesslich:** die strukturierten, bereits extrahierten Studienfelder (aus `study-extraction.ts`) plus die zu prüfenden `keyFindings`-Sätze. **Nicht** die Synthese-Fliesstext-Begründung selbst — der Prüfpass muss unabhängig aus den Rohdaten neu klassifizieren, nicht die Synthese bestätigen, was sie über sich selbst behauptet.
- **Modellwahl:** Claude Haiku (konsistent mit bestehender Kostendisziplin des Projekts). Da die Aufgabe eine eng umrissene Klassifikation gegen vorgegebene strukturierte Fakten ist (kein offenes Schreiben), ist ein stärkeres Modell nicht a priori nötig. Falls PKG-9 (Red Team/Benchmark) systematische Fehlklassifikationen zeigt, wird dies dokumentiert und ein Modell-Upgrade **nur für diesen einen Call** als separate, erneut freizugebende Massnahme vorgeschlagen — keine stillschweigende Änderung.
- **Fail-safe:** Bei KI-Ausfall, Timeout oder ungültiger Antwort (Zod-Validierung schlägt fehl): `claimVerifications = null`. Die Report-UI zeigt in diesem Fall ehrlich "nicht automatisiert geprüft" statt die Abwesenheit zu verschweigen oder fälschlich "verifiziert" zu suggerieren (Evidence-Integrity-Regel aus `docs/CLAUDE.md`).
- **Kill-Switch:** neue env-Variable `CLAIM_VERIFICATION_ENABLED` (unabhängig von `AI_EXTRACTION_ENABLED`), damit der neue Prüfpass isoliert deaktivierbar ist, ohne die bestehende KI-Pipeline abzuschalten.

## 5. Instrumentierung (PKG-4-Anteil, in PKG-1 integriert)

- Für den neuen Verifikations-Call sowie die zwei bestehenden Calls (`study-extraction`, `report-synthesis`): Logging von Token-Verbrauch/Kosten (soweit die Anthropic-Antwort das liefert), Latenz, Erfolg/Fehlschlag — als strukturiertes Log plus Sentry-Breadcrumb (Sentry ist bereits verdrahtet, inaktiv ohne DSN — siehe `docs/OPEN_RISKS.md` #37).
- Zweck: reale Kostensteigerung pro Report messen, nicht schätzen, damit die 20-%-Kostenregel (Auftrag Abschnitt 7.4) mit echten Zahlen ausgewertet werden kann, bevor PKG-1 als "ACCEPTED" gilt.

## 6. Integration / betroffene Module

| Modul | Änderung |
|---|---|
| `src/lib/ai/claim-verification.ts` | **Neu.** Verifikations-Call + Zod-Schema. |
| `src/lib/ai/report-enrichment.ts` | Erweiterung: ruft nach `report-synthesis` zusätzlich `claim-verification` auf, komponiert Ergebnis in `PremiumReportData`. |
| `src/lib/reports/premium-report.ts` | Erweiterung des `PremiumReportData`-Interface um `claimVerifications`. |
| `src/lib/env/schema.ts` | Neue optionale env-Variable `CLAIM_VERIFICATION_ENABLED`. |
| UI (Report-Darstellung, betroffen von PKG-3) | Neue Inline-Marker je Kernaussage + Beleg-Prüfungs-Panel — wird im Rahmen von PKG-3 umgesetzt, nicht Teil von PKG-1 selbst, aber PKG-1 liefert die dafür nötigen Daten. |

**Keine Datenbankmigration nötig** — `final_payload` ist bereits `jsonb`, neue Felder sind rückwärtskompatibel additiv.

## 7. Implementierungsschritte

1. `ClaimVerification`-Typen + Zod-Schema definieren, inkl. Unit-Tests für Schema-Validierung (gültige Antwort, ungültige Antwort → `null`-Fallback, nach Muster `study-extraction.test.ts`).
2. `claim-verification.ts` implementieren: Prompt-Aufbau (nur strukturierte Studienfelder + keyFindings als Eingabe), Tool-Use-Call, Fehlerbehandlung.
3. `CLAIM_VERIFICATION_ENABLED`-Flag in `src/lib/env/schema.ts` ergänzen, Default-Verhalten festlegen (konservativ: aus, bis explizit aktiviert — zu entscheiden bei Freigabe).
4. `report-enrichment.ts` erweitern: bedingter Aufruf des neuen Moduls, Zusammenführung in `PremiumReportData`.
5. Kosten-/Latenz-Logging für die drei betroffenen KI-Calls ergänzen (Sentry-Breadcrumbs + strukturiertes Log).
6. Unit-Tests für `report-enrichment.ts` erweitern (Fall: Verifikation erfolgreich / Fall: Verifikation deaktiviert / Fall: Verifikation schlägt fehl → `null`).
7. Regressionstest der bestehenden Suite (893 Unit-Tests, Build, 68 E2E) — keine bestehende Funktion darf brechen, da alle Änderungen additiv sind.
8. Dokumentation der gemessenen Kostenwirkung in `docs/LAUNCH_V2_COST_MODEL.md` (eigenes Deliverable, wird nach diesem Paket befüllt).

## 8. Erwartete Kosten-/Performance-Auswirkung

- **Kosten:** Ein zusätzlicher Haiku-Tool-Use-Call pro bezahltem Report (nur im bezahlten Pfad, nicht im freien Teaser). **GESCHÄTZT** vor Implementierung; wird durch Schritt 5 real **GEMESSEN**. Erwartungsgemäss moderat, da Eingabe aus bereits extrahierten Kurzdaten besteht (kein erneuter Volltext-Abruf).
- **Latenz:** Ein zusätzlicher sequenzieller KI-Call verlängert die Report-Generierungszeit um die Dauer eines Haiku-Calls (Grössenordnung Sekunden, nicht Minuten) — Reports werden asynchron generiert (Status `processing` → `ready`), daher kein direktes Nutzer-Warten betroffen.
- **Bestehende Funktionen:** Keine Änderung an bestehendem Verhalten, da `claimVerifications` ein neues, nullable Feld ist — bestehende Report-Anzeige (vor PKG-3) ignoriert das Feld einfach.

## 9. Risiken und Gegenmassnahmen

| Risiko | Gegenmassnahme |
|---|---|
| Falsch-positive "unterstützt"-Klassifikation bei subtilen Fällen | PKG-9 Red-Team-Prüfung mit gezielten Grenzfällen (widersprüchliche Studien, Null-Ergebnisse) vor Gate G3 |
| Prompt-Injection über Studienabstracts in den neuen Prüf-Call | Teil von PKG-7 — Eingabe-Sanitisierung/Test vor Produktivschaltung |
| Kostensteigerung über Toleranzschwelle (>20 %) | Schritt 5 (Messung) liefert reale Zahlen; bei Überschreitung: Dokumentation gemäss Kostenregel, erneute Freigabe einholen, bevor das Paket als ACCEPTED gilt |
| KI-Ausfall führt zu leerem Panel statt ehrlichem Hinweis | Explizit getesteter Fail-safe-Pfad (`null` → UI-Text "nicht automatisiert geprüft") |
| Live-Verifikation gegen echtes Modell in dieser Sandbox nicht möglich (kein Netzwerkzugriff zu Anthropic hier) | Offen als Umgebungsgrenze dokumentiert; Live-Verifikation erfolgt nach Deployment in der echten Vercel-Umgebung mit echtem `ANTHROPIC_API_KEY` — kann in dieser Sitzung nicht selbst ausgeführt werden |

## 10. Tests

**Automatisiert:**
- Unit: Zod-Schema-Validierung (gültig/ungültig/fehlend).
- Unit: `claim-verification.ts` mit simuliertem Anthropic-Client (Erfolg, Fehler, Timeout).
- Unit: `report-enrichment.ts` Komposition (alle 3 Fallpfade).
- Regression: vollständige bestehende Suite (893 Unit, Build, 68 E2E) muss unverändert grün bleiben.

**Manuell (nach Deployment, ausserhalb dieser Sandbox):**
- Reale Prüfung gegen mindestens die 2 bereits dokumentierten Live-Testfälle aus `docs/OPEN_RISKS.md` (Kreatin/Muskelaufbau, Herz-Kreislauf-Training) — Abgleich, ob die Klassifikation inhaltlich plausibel ist.

## 11. Pass-/Fail-Abnahmekriterien

- **PASS**, wenn: (a) alle neuen Unit-Tests grün, (b) bestehende Suite unverändert grün, (c) kein Key-Finding ohne zugeordnete Quellenangabe in den Testfällen, (d) KI-Ausfall führt nachweislich zu `null` statt zu einer falschen "verifiziert"-Anzeige, (e) gemessene Kostensteigerung dokumentiert (unabhängig vom Wert — Dokumentation ist die Bedingung, nicht Unterschreitung der 20-%-Schwelle, da Letzteres nur die Freigabepflicht auslöst, keine automatische Blockade).
- **FAIL**, wenn: irgendein bestehender Test bricht, oder eine fehlgeschlagene Verifikation stillschweigend als erfolgreich dargestellt wird.

## 12. Rollback

Rein additiv: neues Modul, neues nullable Feld, neue env-Variable. Rollback-Optionen ohne Datenverlust:
1. **Sofort, ohne Redeploy:** `CLAIM_VERIFICATION_ENABLED=false` setzen — deaktiviert nur den neuen Prüfpass, bestehende Pipeline läuft unverändert weiter.
2. **Code-Rollback:** `git revert` des PKG-1-Commits — da kein bestehendes Feld verändert und keine Migration nötig war, ist dies ohne Dateninkonsistenz möglich.

## 13. Zusammenfassung für die Freigabe

Dieses Paket fügt eine unabhängige, nullable, fehlertolerante Zusatzprüfung hinzu, ohne bestehende Reportdaten oder -darstellung zu verändern. Es ist technisch risikoarm (additiv, mit Kill-Switch), aber der wissenschaftlich wichtigste Einzelschritt im gesamten LAUNCH-V2.0-Vorhaben, da er die erste strukturierte Rückverfolgbarkeit von Kernaussagen zu Quellen einführt.
