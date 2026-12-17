# LAUNCH V2.0 — Phase 0: Ist-Audit

**Status:** Gate G0 — zur Freigabe vorgelegt, keine Codeänderungen in dieser Phase.
**Methode:** Direkte Prüfung des Repositorys (`/home/user/TAKEMESIS`, Branch
`claude/takemesis-mvp-app-f622xx`), Stand der bereits in dieser Session
verifizierten Testläufe (893 Unit-Tests, 68 e2e-Tests, Lint/Typecheck grün),
sowie punktuelle Code-Einsicht der für diesen Auftrag relevanten Module.
Keine Annahme wird ohne Dateiverweis getroffen; wo kein Beleg vorliegt, steht
ausdrücklich „UNGEKLÄRT" oder „NICHT VORHANDEN".

---

## 1. Architektur (Ist)

```
User Input (frei / geführt / Studien-DOI)
   │
   ▼
Klassifikation (Domäne + High-Risk-Gate + Recherchierbarkeits-Gate)
   src/lib/classification/domain.ts, high-risk-detector, researchability.ts
   │
   ▼
Suche über 5 Quellen-Adapter (parallel, fehlertolerant)
   OpenAlex, Crossref, Europe PMC, NCBI E-utilities, arXiv
   src/lib/source-adapters/*
   │
   ▼
Dedup → Screening (Ausschlussgründe, inkl. "retracted") → Ranking → Relevanzfilter
   src/lib/search/{dedupe,screening,ranking,relevance}.ts
   │
   ▼
Eligibility-Gate (eligible / eligible_with_limitations / not_eligible)
   src/lib/eligibility/eligibility.ts
   │
   ├─→ Teaser (kostenlos)         src/lib/eligibility/teaser.ts
   │
   ▼
Stripe Checkout → Webhook (signaturverifiziert, idempotent) → Zahlung „paid"
   src/lib/checkout/*, src/app/api/stripe/webhook/
   │
   ▼
Reportgenerierung: Premium-Report-Datenaufbau + optionale KI-Extraktion/Synthese
   src/lib/reports/premium-report.ts, src/lib/ai/{study-extraction,report-synthesis}.ts
   │
   ▼
E-Mail (Resend) + sicherer Token-Link                src/lib/email/, src/lib/reports/token.ts
   │
   ▼
Reportanzeige (Browser-Druck) + Follow-up (Evidenz-Update-Check, Themen-Digest)
   src/components/premium-report/, src/lib/reports/update-check.ts, src/lib/topics/
```

Externe Abhängigkeiten: OpenAlex, Crossref, Europe PMC, NCBI, arXiv (alle ohne
Pflicht-API-Key ausser optional NCBI), Anthropic API (Claude Haiku,
env-gated), Supabase/Postgres (Zürich), Stripe, Resend, PostHog EU Cloud,
Sentry (verdrahtet, derzeit **inaktiv**, kein DSN gesetzt).

---

## 2. Funktionales Audit (Fragen 1–15 aus dem Auftrag)

| # | Frage | Befund | Beleg |
|---|---|---|---|
| 1 | Frage eingebbar? | Ja — 3 Modi: Freitext, geführtes Stichwort-Formular, DOI-Eingabe | `src/components/question-mode-selector.tsx`, `src/lib/search/templated-question.ts` |
| 2 | Korrekte Interpretation? | Regelbasierte Klassifikation (keine KI) mit French/Deutsch/Englisch-Stopwortlisten, Compound-Splitting für deutsche Komposita. Fehlerquote nicht quantitativ gemessen, aber mehrere real gefundene und behobene Fehlklassifikationen dokumentiert | `docs/OPEN_RISKS.md` (mehrere Einträge: „warum"-Stopwort-Bug, Kreatin-Fall) |
| 3 | Geeignete Quellen gesucht? | Ja, 5 Adapter parallel, pro Domäne geroutet | `docs/SOURCE_COVERAGE_MATRIX.md`, `src/lib/source-adapters/registry.ts` |
| 4 | Korrekte Deduplizierung? | Ja, implementiert mit Unit-Tests | `src/lib/search/dedupe.ts` + `dedupe.test.ts` |
| 5 | Ausschlussgründe nachvollziehbar? | Teilweise: `retracted`, `protocol_only`, `insufficient_detail`, `not_relevant` sind maschinell geprüft; inhaltliche Gründe (falsches Thema jenseits Keyword-Overlap, falsche Population, nicht vergleichbare Intervention) **nicht** automatisiert erkennbar — dokumentierte, akzeptierte Lücke | `src/lib/search/screening.ts`, `docs/OPEN_RISKS.md` #12 |
| 6 | Eignungsprüfung funktioniert? | Ja — `LIMITATIONS_MIN_INCLUDED_STUDIES = 2`, 3-stufiges Ergebnis | `src/lib/eligibility/eligibility.ts` |
| 7 | Teaser zeigt echte, korrekte Informationen? | Ja, baut auf denselben Realdaten wie der Report auf (kein separater Fake-Pfad) | `src/lib/eligibility/teaser.ts` |
| 8 | Checkout funktioniert im Testmodus? | **Ja, mit echten Live-Zahlungen bestätigt** (nicht nur Testmodus) — inkl. Erfolg, Abbruch, doppelter Webhook (Stripe-Retry), Refund | `docs/OPEN_RISKS.md` Einträge #14, #31 (reale Transaktionen dokumentiert) |
| 9 | Bezahlter Report korrekt erstellt? | Ja, live mit echten Studien (27–46 inkludierte Studien je nach Frage) bestätigt | `docs/OPEN_RISKS.md` #2 (Kreatin-Beispiel) |
| 10 | Quellenlinks funktionieren? | Struktur vorhanden (`sourceUrl` pro Studie), keine systematische Linkprüfung über alle Quellen hinweg nachgewiesen | `src/lib/reports/premium-report.ts` |
| 11 | Reportzugriff funktioniert? | Ja — Hash-Token-Link, alle Lifecycle-Zustände abgedeckt (not-found/processing/failed/expired/revoked/refunded) | `src/app/report/[token]/page.tsx` |
| 12 | Follow-up/Export funktionieren? | Follow-up ja (Evidenz-Update-Check, Themen-Digest, Zitier-Export BibTeX/RIS). **Export ist Browser-Druck, kein serverseitiges PDF** | `src/lib/reports/update-check.ts`, `src/lib/topics/run-digest.ts`; **kein** PDF-Paket in `package.json` |
| 13 | Alle Sprachversionen vollständig? | DE/EN/FR mit struktureller Schlüssel-Parität (37 Top-Level-Sektionen je Sprache identisch). **Nicht** Zeichenkette-für-Zeichenkette auf fehlende verschachtelte Keys geprüft | `src/lib/i18n/dictionaries/{de,en,fr}.json` |
| 14 | Mobile funktionsfähig? | e2e-Suite deckt u. a. Mobile-Viewport-Fälle und automatisierte Accessibility-Scans ab (axe, WCAG 2.2 AA-Tags), in dieser Session grün bestätigt (68/68). **Keine manuelle 375/390/768/1440px-Sichtprüfung in dieser Audit-Phase durchgeführt** | `e2e/*.spec.ts`, `@axe-core/playwright` |
| 15 | Nutzerfreundliche Fehlerbehandlung? | Ja für die bekannten Fehlerpfade (Quellen nicht erreichbar, zu lange Frage, Rate-Limit, ungültige DOI) — jeweils eigene, übersetzte Notice-Komponenten statt Rohfehler | `src/components/*-notice.tsx` |

---

## 3. Baseline-Messung

| Kennzahl | Status | Beleg/Einschränkung |
|---|---|---|
| Durchschnitts-/P95-Reportdauer | **UNGEKLÄRT** — keine Instrumentierung gefunden | kein Logging-Code für Latenz-Perzentile gefunden |
| Kosten pro erfolgreichem Report | **GESCHÄTZT, nicht gemessen.** Einzige vorhandene Zahl: Erwins eigener Budget-Richtwert „CHF 50/Monat Start-Limit", „wenige Franken/Monat bei 15 Beta-Testern" | `docs/ANTHROPIC_API_KEY_ANLEITUNG.md` |
| Kosten pro fehlgeschlagenem Versuch | **UNGEKLÄRT** | kein Tracking-Code gefunden |
| Fehlerquote (Produktion) | **UNGEKLÄRT** — Sentry ist verdrahtet, aber kein DSN gesetzt, also inaktiv | `instrumentation.ts`, `docs/OPEN_RISKS.md` #37 |
| API-Ausfallverhalten | Dokumentiert und getestet (fail-soft, `SearchFailedNotice`), aber keine aggregierte Ausfallrate über Zeit gemessen | `src/lib/search/run-search.ts` + Tests |
| Reportlänge/-struktur | Strukturell fix (9 Abschnitte), Länge variiert mit Studienzahl — nicht separat gemessen | `src/lib/reports/premium-report.ts` |
| Quellenbasis-Grösse | Variiert stark nach Thema, 3 real dokumentierte Fälle: 27, 39, 46 inkludierte Studien | `docs/OPEN_RISKS.md` |
| Volltext-/Abstract-/Metadata-Verteilung | Pro Studie als `dataCompleteness` gespeichert (`full_text`/`abstract`/`metadata_only`), aber **keine aggregierte Verteilungsstatistik über reale Reports hinweg vorliegend** | `src/lib/source-adapters/types.ts` |
| Funnel-Konversionen | PostHog-Events sind definiert, aber laut `docs/OPEN_RISKS.md` wird nur ein Bruchteil der ~25 Events tatsächlich gefeuert (`domain_classified` bestätigt, die meisten anderen nicht verdrahtet) | `docs/OPEN_RISKS.md` #15 |
| Performance/Accessibility | e2e+axe-Suite grün (68/68, inkl. `@a11y`-Tag-Tests), kein Lighthouse-/Web-Vitals-Messwert vorliegend | diese Session, `e2e/*.spec.ts` |

**Fazit Baseline:** Die meisten betriebswirtschaftlich/technisch relevanten
Kennzahlen (Latenz, Kosten/Report, Fehlerquote, Funnel-Conversion) sind
**nicht instrumentiert**, nicht geschätzt-als-gemessen dargestellt, sondern
ehrlich als fehlend dokumentiert. Das ist selbst ein P0-Befund (siehe
Tabelle unten, AUD-09).

---

## 4. Audit-Ergebnistabelle

| ID | Befund | Nachweis | Schweregrad | Ursache | Massnahme | Aufwand | Risiko | Abnahmekriterium | Klassifikation |
|---|---|---|---|---|---|---|---|---|---|
| AUD-01 | Keine strukturierte Claim-to-Source-Verifikation; Synthese verlässt sich nur auf Prompt-Grounding, keine zweite Prüfebene | `src/lib/ai/report-synthesis.ts` — Schema hat nur `keyFindings/synthesis/practicalInterpretation`, keine Claim-ID/Quellen-Zuordnung | **S1** | Feature nie gebaut (AI-Synthese kam erst spät dazu, P0-02 aus diesem Auftrag ist neu) | Claim-Verification-Layer bauen (P0-02) | Hoch | KI kann unbelegte/übergeneralisierte Aussage produzieren, die niemand gegenprüft | Jeder Claim in 3 Showcase-Reports hat nachvollziehbare Studienzuordnung | EXTEND |
| AUD-02 | Evidence-Overlap (systematische Reviews vs. ihre Primärstudien) wird nicht erkannt | Kein Treffer für Overlap-Detection in `src/lib/search/` | **S2** | Nie als Risiko bewertet, da Confidence-Label nicht primär auf rohe Studienzahl abstellt | Mindestens: keine automatische Hochstufung allein durch Studienzahl sicherstellen (bereits so, siehe AUD-03) | Mittel | Scheinbar hohe Studienzahl täuscht Konsens vor | Kein Testfall mit bekanntem Overlap erzeugt unbegründet hohe Confidence | FIX (dokumentieren) / DEFER (voller Detector) |
| AUD-03 | Confidence-Label bereits regelbasiert auf Qualitätsmerkmalen, nicht auf roher Studienzahl | `src/lib/eligibility/teaser.ts: deriveConfidenceLabel()` | — | — | — | — | — | — | KEEP |
| AUD-04 | Evidence Passport existiert bereits konzeptionell und strukturell, aber 2 der 8 im Auftrag gewünschten Dimensionen (Konsistenz, Übertragbarkeit) fehlen bewusst, weil sie strukturierte Population/Outcome-Extraktion voraussetzen | `src/lib/eligibility/evidence-passport.ts` Kommentarblock | **S2** | Abhängig von AI-Extraktion, die nur bei gekauften Reports läuft | Fehlende Dimensionen als „Nicht beurteilbar" statt verschweigen (bereits so umgesetzt lt. Code-Kommentar — verifizieren in UI) | Niedrig (UI-Verifikation) bis Mittel (echte Extraktion) | Gering, da bereits konservativ gehandhabt | UI zeigt „Nicht beurteilbar" für beide Dimensionen, wenn Daten fehlen | EXTEND |
| AUD-05 | Retraction-Check ist vorhanden, aber nur binär (`retracted`/`corrected`/`none`/`unknown`), kein Live-Call gegen eine Retraction-Datenbank wie Retraction Watch | `src/lib/search/screening.ts`, `src/lib/source-adapters/types.ts` | **S2** | Die 5 Quellenadapter liefern retractionStatus aus ihren eigenen Metadaten, nicht aus einer dedizierten Prüf-API | Dokumentieren, dass „unknown" keine Integritätsgarantie ist (bereits im Code kommentiert) — UI-Text verifizieren | Niedrig | Ein zurückgezogener, aber von der Quelle nicht als solcher markierter Artikel würde nicht erkannt | Bekannter Testfall mit Retraction-Markierung in Quelldaten wird korrekt ausgeschlossen (Unit-Test vorhanden) | FIX (Text-Klarstellung) |
| AUD-06 | Datenbasis (FULL_TEXT/ABSTRACT/METADATA_ONLY) bereits pro Studie gespeichert und in UI/Report sichtbar gemacht; es fehlt nur der explizite 4. Zustand „UNKNOWN" (aktuell immer einer der 3 determiniert) | `src/lib/source-adapters/types.ts` | — | — | — | Niedrig | Gering | — | KEEP |
| AUD-07 | Kein Claim Auditor (freie Behauptungsprüfung) vorhanden | Keine passende Komponente/Route gefunden | — | Noch nie beauftragt | P1-A neu bauen | Hoch | — | — | NICHT VORHANDEN → P1 |
| AUD-08 | Keine teilbaren Evidence Cards (Share-Funktion) vorhanden — nur eine ältere "Teilbare Evidence Card"-Erwähnung in der Aufgabenhistorie, aktueller Code-Stand nicht verifiziert in dieser Audit-Runde | — | — | — | In P1-B prüfen, ob bereits teilweise vorhanden | Mittel | — | — | UNGEKLÄRT → P1 |
| AUD-09 | Keine Kosten-/Latenz-/Fehlerquoten-Instrumentierung für Produktionsbetrieb | Abschnitt 3 (Baseline) | **S1** | Nie priorisiert, da keine signifikante Nutzerlast bisher | Einfaches Logging (Dauer, Tokenverbrauch pro KI-Call, Fehlercode) ergänzen; Sentry-DSN setzen (menschlicher Schritt) | Niedrig–Mittel | Ohne diese Daten ist das im Auftrag geforderte Kostenmodell (Abschnitt 7.4/10.5) nicht seriös belegbar, nur schätzbar | Mindestens 10 reale Reports mit geloggter Dauer/Tokenzahl vorliegend | EXTEND |
| AUD-10 | Sentry-Fehlerüberwachung code-fertig, aber inaktiv (kein DSN) | `instrumentation.ts`, `docs/OPEN_RISKS.md` #37 | **S1** | Menschlicher Schritt aussteht (Secret-Erstellung) | DSN durch Auftraggeber setzen | Keine (Agent-seitig) | Produktionsfehler bleiben bis zur Behebung unsichtbar | DSN gesetzt, ein Testfehler erscheint in Sentry | Human Stop Condition |
| AUD-11 | Funnel-Analytics nur teilweise verdrahtet (~1 von 25 definierten Events tatsächlich gefeuert) | `docs/OPEN_RISKS.md` #15 | **S2** | Historisch nie vollständig nachgezogen | Fehlende Events verdrahten, priorisiert nach Phase-7-Bedarf (Conversion-Messung) | Mittel | Ohne das ist Abschnitt 10.4 (Conversion-Messung) nicht belegbar | Mindestens `question_submitted`, `checkout_completed`, `report_ready` feuern nachweislich | EXTEND |
| AUD-12 | Kein serverseitiges PDF — "Export" ist Browser-Druck via CSS `@media print` | `src/app/globals.css`, kein PDF-Paket in `package.json` | — | Bewusste Entscheidung (kein Tool-Overhead) | Keine Änderung nötig, sofern Nutzer das akzeptieren | — | Gering, funktioniert in jedem modernen Browser | — | KEEP |
| AUD-13 | Admin-Authentifizierung: ein einziges geteiltes Secret für eine E-Mail-Allowlist, kein individuelles Passwort, keine MFA | `src/lib/admin/auth.ts` | **S2** | Bewusste MVP-Vereinfachung für Einzel-Betreiber | MFA erst bei grösserem Team nötig — als P1/P2 vormerken | — | Akzeptabel für aktuelle Betriebsgrösse, Risiko bei mehreren Admin-Nutzern | — | DEFER |
| AUD-14 | Supabase RLS ist auf allen Tabellen aktiviert, aber ohne Policies — Schutz kommt ausschliesslich aus `service_role`-Key-exklusiver Nutzung | `supabase/migrations/20260725220000_init_core_schema.sql` | **S2** (kein akutes Leck, aber Architekturrisiko) | Bewusstes Deployment-Muster (keine Endkunden-Accounts, daher keine Policies nötig) | Keine Aktion nötig, solange kein Kundenkonto-Feature kommt | — | Gering im Ist-Zustand | — | KEEP |
| AUD-15 | Preis unverändert CHF 9.90, zentrale Konfiguration vorhanden | `src/lib/pricing/price-config.ts` | — | — | — | — | — | — | KEEP |
| AUD-16 | Homepage enthält bereits "No-Evidence-No-Sale"-Sektion, "Warum nicht ChatGPT"-Vergleichstabelle, Preis-Transparenz — der im Auftrag vorgeschlagene neue Hero-Claim "Ist das wirklich wissenschaftlich belegt?" ist **nicht** der aktuelle Text (aktuell: produktbeschreibender Satz) | `src/lib/i18n/dictionaries/de.json` (`home.description`), `src/app/[locale]/page.tsx` | **S2** | Nie priorisiert | Hero-Text-A/B gemäss Abschnitt 6 des Auftrags umsetzen (P0-07) | Niedrig | Marketing-Risiko, kein technisches Risiko | Neuer Hero-Text live, Markenclaim "FROM STUDIES TO CLARITY." bleibt | FIX |
| AUD-17 | Rechtliche Themen (CH-Datenschutz, DSGVO, EU-MWST, Widerrufsrecht) bereits einmal mit Treuhänder geklärt (VAT/OSS), aber **nicht** erneut gegen die in diesem Auftrag verlangte vollständige Liste (KI-Transparenzpflicht, Affiliate-Kennzeichnung, Nutzungsrechte an Volltexten) geprüft | `docs/OPEN_RISKS.md` #1, `docs/TREUHAENDER_FRAGEN.md` | **S1** (für neue Punkte) | Diese Zusatzpunkte wurden im ursprünglichen Treuhänder-Gespräch nicht gestellt | Neue rechtliche Prüfliste erstellen, als `REQUIRES PROFESSIONAL REVIEW` kennzeichnen | Niedrig (Liste), Hoch (echte Rechtsprüfung) | Hoch bei KI-Transparenzpflicht (EU AI Act-Bezug) und Volltextnutzung | Liste erstellt, keine ungeprüfte Rechtsbehauptung veröffentlicht | Human Stop Condition |

---

## 5. KEEP / FIX / EXTEND / DEFER / REMOVE — Zusammenfassung

- **KEEP:** No-Evidence-No-Sale-Gate, Eligibility-Engine, Dedup/Screening-Kern, Confidence-Label-Logik (bereits konservativ), Evidence-Passport-Grundgerüst, Stripe-Lifecycle-Maschine, Report-Token-Sicherheit, PDF-via-Browserdruck, Preiskonfiguration, RLS-Architektur im aktuellen Ist-Zustand ohne Kundenkonten.
- **FIX:** Homepage-Hero-Text, Retraction-Status-Kommunikation in der UI ("unknown" ≠ "geprüft, unauffällig"), Übersetzungs-Vollständigkeit auf Blattebene stichprobenartig nachprüfen.
- **EXTEND:** Claim-to-Source-Verifikation (P0-02 — grösster Einzelbefund), Kosten-/Latenz-Instrumentierung (P0-Voraussetzung für Abschnitt 7.4/10.5), Funnel-Event-Verdrahtung, Evidence-Passport um die beiden fehlenden Dimensionen (sobald AI-Extraktion das hergibt).
- **DEFER:** Vollständiger Evidence-Overlap-Detector, Admin-MFA, Claim Auditor (P1-A), Evidence Cards (P1-B, Status unklar — zuerst prüfen), Public Evidence Library (P1-C).
- **REMOVE:** Keine Funktion identifiziert, die entfernt werden sollte — keine beeinträchtigt eine bestehende Kernfunktion negativ genug, um Entfernung zu rechtfertigen.

---

## 6. Gate G0 — Bewertung

| Kriterium | Erfüllt? |
|---|---|
| Ist-Architektur dokumentiert | Ja (Abschnitt 1) |
| Kernfunktionen überprüft | Ja, anhand Code statt nur Doku (Abschnitt 2) |
| Technische/wissenschaftliche Ausgangsrisiken sichtbar | Ja (Abschnitt 4, insbesondere AUD-01/AUD-09/AUD-17) |
| Baseline vorhanden oder Nichtmessbarkeit dokumentiert | Ja — ehrlich als grösstenteils fehlend dokumentiert (Abschnitt 3) |
| Änderungen priorisiert | Ja (Abschnitt 5) |
| Umsetzbarer P0-Plan vorhanden | Ja, folgt in `docs/LAUNCH_V2_PLAN.md` nach Freigabe dieses Audits |

**Empfehlung:** Gate G0 ist aus Audit-Sicht **bestanden**. Der grösste
Einzelbefund (AUD-01, Claim-to-Source-Verifikation) rechtfertigt, P0-02 als
den eigentlichen Schwerpunkt der P0-Phase zu behandeln — nicht, wie im
ursprünglichen Auftragsdokument suggeriert, eine gleichmässige Bearbeitung
aller P0-Punkte.

**Wichtiger Hinweis vor Fortsetzung:** Mehrere Punkte in diesem Auftrag
(AUD-10 Sentry-DSN, AUD-17 vollständige Rechtsprüfung, jede Preis-/
Werbeausgaben-/neue-Bezahldienst-Entscheidung, echte Kundenkontakte für den
kontrollierten Markttest) sind laut `docs/CLAUDE.md` **Human Stop
Conditions** — diese kann und wird dieser Agent nicht selbständig
ausführen, unabhängig vom weiteren Projektfortschritt.
