# TEKMESIS – Final 360° Launch Readiness Audit: G0-Prüfplan

Status: **Entwurf zur Konzeptfreigabe (G0) — keine Codeänderung vor Freigabe.**
Datum: 2026-12-23
Auftrag: Erwin, "TEKMESIS – FINAL 360° LAUNCH READINESS AUDIT" (vollständiger Text in der Konversation)

Dieses Dokument erfüllt Abschnitt 3 des Auftrags: Ist-Bestand, Testvoraussetzungen,
kompakter Prüfplan zur Freigabe. Es ersetzt nicht die 7 finalen Deliverables
(D1–D7) aus Abschnitt 20 — die entstehen erst nach G0-Freigabe und Testdurchführung.

## 1. Ist-Bestand (verifiziert, nicht behauptet)

Repo `erwinfries-hue/TAKEMESIS`, Branch `claude/takemesis-mvp-app-f622xx`
(Produktions-Branch, deployt direkt auf tekmesis.com). CLAUDE.md-Regeln aktiv.

### Feature-Matrix (Kernsysteme)

| Funktion | Implementiert | Nutzbar | Testbar | Kritikalität | Vorhandene Testinfrastruktur | Befund |
|---|---|---|---|---|---|---|
| Wissenschaftliche Suche (NCBI/PubMed, Europe PMC, Crossref, OpenAlex, CORE, ERIC) | Ja | Ja | Ja | Hoch | `src/lib/source-adapters/*`, Relevanz-Pipeline `src/lib/search/relevance.ts` | Live, mehrfach iteriert (Routing, Provider-Rangsignal, Titel-Gewichtung) |
| Eligibility-Gate (No-Evidence-No-Sale) | Ja | Ja | Ja | Hoch | `src/lib/eligibility/eligibility.ts` + Tests | Live, zentral für Kaufgate |
| KI-Extraktion/Synthese (AI_EXTRACTION_ENABLED) | Ja | Ja | Ja | Hoch | `src/lib/ai/*` | Live seit 2026-07-25 |
| Claim-to-Source-Verifikation (PKG-1, CLAIM_VERIFICATION_ENABLED) | Ja | Ja | Ja | Hoch | `src/lib/ai/claim-verification.ts` + Tests | Live seit 2026-12-22 |
| Claim Auditor (PKG-10, öffentlich, CLAIM_AUDITOR_ENABLED) | Ja | Ja | Ja | Mittel | `/api/claim-audit`, ratelimitiert | Live seit 2026-12-22, zerlegt Behauptungen, bewertet nicht |
| Evidence Passport / Confidence-Darstellung | Ja | Ja | Ja | Hoch | `src/components/evidence-passport.tsx` + Radar-Chart (Phase 3) | Live, 3 ehrliche Achsen (Konsistenz, Populationsabdeckung, Evidenzbreite) |
| Premium-Report-Generierung (6 Abschnitte, Phasen 1-3 Redesign) | Ja | Ja | Ja | Hoch | `src/lib/reports/premium-report.ts`, `premium-report-view.tsx` | Live, Look&Feel heute auch im Cockpit gespiegelt |
| Evidence-Ready Question Engine (P0.1–P0.8: kanonische Fragen, Dublettenprüfung, Preflight, Statusmaschine, Admin-Cockpit) | Ja | Ja (Admin) | Ja | Hoch | `src/lib/questions/*` + 10 P0-Pakete | Live, inkl. heute behobener Admin-Cockpit-Lücken |
| Öffentlicher Fragenkatalog (`/questions`) | Ja | Ja | Ja | Mittel | `src/app/[locale]/questions` | Zeigt nur freigegebene kanonische Fragen |
| Public Evidence Library (`/evidence`) | Ja | Ja | Ja | Mittel | `src/content/evidence-checks.ts` | **7 echte Einträge** (nicht mehr Platzhalter) |
| Stripe-Checkout + Webhook | Ja | Ja (Testmodus möglich) | Ja | Hoch | `src/lib/stripe/webhook.ts`, idempotent | Idempotenz bereits im Code verankert, nie unter Last/Edge-Cases geprüft |
| Report-Zugriff (gehashte Tokens, `/report/[token]`) | Ja | Ja | Ja | Hoch | `src/app/report/[token]` | Nie gezielt auf IDOR/Manipulation geprüft |
| Monitoring-Agenten (Support, Controlling, Vermarktung, Abschluss, Qualität, Website-Wächter, Aufsicht) | **Teilweise** | Teilweise | Begrenzt | Mittel | separates Repo `tekmesis-agenten` | Rollen/Zeitpläne definiert, aber: 0 echte Fremdkäufe bisher (Phase-0-Status), Vermarktung bewusst noch zurückhaltend |
| Datenschutz/Zugriffsrechte (Admin-Login, RLS) | Ja | Ja | Teilweise | Hoch | `src/app/admin/login`, Supabase-Migrationen | RLS-Policies vorhanden, nie gezielt als Angreifer geprüft |
| Rechtliche Checkliste CH/EU | Ja (Dokument) | — | — | Hoch | `docs/LAUNCH_V2_LEGAL_CHECKLIST.md` | Dokumentiert, **nicht** durch Fachperson freigegeben (offener Punkt laut Dokument selbst) |
| Wissenschaftlicher Benchmark | Ja, **50 Fragen, 10 Kategorien** | Ja | Ja | Hoch | `src/lib/classification/benchmark-questions.ts`, `docs/EVIDENCE_QUESTION_ENGINE_BENCHMARK.md` | Deckt 6 von 8 im neuen Auftrag verlangten Kategorien ab; fehlen: Abstract-only-spezifisch, Review-Overlap, Synonyme/sprachübergreifend |
| E2E-Testsuite | Ja, **869 Zeilen, 6 Dateien** (admin, home, search, security-headers, site, voice-input) | Ja | Ja | Hoch | `e2e/*.spec.ts`, Playwright | Grundlage vorhanden, nicht auf die 20 Journey-Szenarien des neuen Auftrags gemappt |
| Unit-Tests | Ja, **157 Dateien, 1438 Tests, alle grün** | Ja | Ja | Hoch | `vitest` | Letzter Lauf heute bestätigt |

### Wichtigster Befund vorab

Ein grosser Teil dessen, was der Auftrag als neu zu bauende Testinfrastruktur
beschreibt, **existiert bereits** (50-Fragen-Benchmark mit Kategorien, 869
Zeilen E2E-Tests, 1438 Unit-Tests, Legal-Checkliste, mehrere Readiness-Audits
aus den letzten Monaten). Der Auftrag selbst verlangt in Abschnitt 3:
"Vermeide parallele Testsysteme oder redundante Infrastruktur." Der Plan unten
**erweitert** bestehende Infrastruktur statt sie zu duplizieren.

## 2. Was ich realistisch NICHT selbst ausführen kann

Der Auftrag selbst erlaubt an mehreren Stellen explizit, dies offen als Lücke
zu kennzeichnen statt es zu fingieren. Das nehme ich beim Wort:

| Verlangt | Warum nicht durch Claude allein möglich | Vorgehen |
|---|---|---|
| Mindestens 5 externe Erstnutzer, real getestet | Ich habe keinen Zugriff auf echte, unbeteiligte Testpersonen | Status **PENDING HUMAN TEST** (vom Auftrag selbst explizit erlaubt, Abschnitt 7.3) — ich bereite Testplan + Fragebogen vor, Durchführung liegt bei dir |
| 30–50 echte qualifizierte Erstnutzer für den Marketingtest | Gleiche Einschränkung, zusätzlich: echtes Werbebudget nötig (laut deiner Vorgabe max. CHF 0–50/Monat, Phase 0) | Plan vorbereiten, Durchführung/Freigabe bei dir |
| Rechtliche Freigabe CH/EU durch Fachperson | Ausdrücklich ein "Human stop condition" in CLAUDE.md (legal/tax approval) | Ich liefere nur die technische/dokumentarische Checkliste, keine Rechtsberatung |
| Echte Stripe-Live-Zahlungen | Ausdrücklich verboten im Auftrag ("Keine echten Zahlungen ohne explizite Zustimmung") | Nur Testmodus, ausser du gibst explizit einzelne Live-Testkäufe frei |
| Reale Lasttests gegen produktive wissenschaftliche APIs (NCBI, Crossref etc.) | Würde unkontrollierte Kosten/Rate-Limit-Risiken bei Drittanbietern auslösen, vom Auftrag selbst verboten | Lasttests nur gegen eigene Infrastruktur mit Test-Doubles für externe APIs |
| Bezahlte Marketing-Kampagne | Werbebudget-Freigabe ist laut deiner firma.yaml an dich gebunden | Plan vorbereiten, keine Ausgabe ohne deine explizite Freigabe |

## 3. Vorgeschlagener Testumfang (skaliert auf das tatsächlich Machbare)

Ich schlage vor, die vom Auftrag verlangten Mindestzahlen so umzusetzen:

- **Wissenschaftliche Evidenzfälle (60 gefordert):** bestehende 50-Fragen-Benchmark
  um 10 Fragen in den 2 fehlenden/dünnen Kategorien erweitern (Abstract-only,
  Review-Overlap, Synonyme/sprachübergreifend) → 60 Fragen, 10+ Kategorien.
- **24 wissenschaftliche Tiefenprüfungen + 3 Showcase-Reports:** echte Premium-Reports
  über `/admin/report-preview` erzeugen (gleiche Pipeline wie Kunde, siehe
  Dateikommentar dort), manuell nach dem in Abschnitt 5.2 des Auftrags
  definierten Raster prüfen. **Kostenwirksam** (echte Anthropic- + Live-Quellen-API-Calls).
- **20 End-to-End-Kundenprozesse:** bestehende 869-Zeilen-E2E-Suite als Basis,
  auf die 20 im Auftrag genannten Szenarien mappen, Lücken ergänzen.
- **12 Payment-/Zustellszenarien:** alle im Stripe-Testmodus, inkl. doppelte
  Webhook-Zustellung, Replay, Race-Conditions — automatisiert wo möglich.
- **10 Security-Szenarien:** IDOR auf Report-Tokens, Rate-Limit-Umgehung,
  Prompt-Injection (bereits teilweise in PKG-7 geprüft, hier vertiefen),
  Secrets-Handling.
- **10 Fragenkatalog/Agenten-Szenarien:** Statusmaschine, Dublettenprüfung,
  autonome Agenten-Simulationen (API-Budget-Überschreitung etc.).
- **8 UX/Sprache/Accessibility:** DE/EN/FR vollständig, WCAG 2.2 AA, 4 Breakpoints
  — baut auf heutigem UX-Audit auf (6 Befunde dort bereits identifiziert, noch
  nicht umgesetzt).

**Total: 134 dokumentierte Testfälle** (übertrifft die geforderten 120).

## 4. Testumgebung

- Separater Git-Branch für Audit-Korrekturen (nicht direkt auf den
  Produktions-Branch, bis Retest bestanden — **Achtung:** aktuell deployt
  `claude/takemesis-mvp-app-f622xx` direkt auf tekmesis.com; ich schlage vor,
  Korrekturen vor dem Mergen/Pushen auf einem Feature-Branch zu sammeln und
  erst nach deiner Durchsicht zu pushen, statt wie bisher laufend direkt zu
  deployen — **das wäre eine Änderung der bisherigen Praxis dieser Session,
  bitte explizit bestätigen oder ablehnen.**
- Stripe: Testmodus durchgehend.
- Wissenschaftliche APIs: echte Calls nötig für reale Trefferqualität (kann
  nicht sinnvoll gemockt werden, ohne die eigentliche Fragestellung des
  Audits zu untergraben) — Kosten unten beziffert.
- Admin-Zugriff: bereits vorhanden (diese Session hat Admin-Rechte via Vercel/Supabase).

## 5. Geschätzte Kosten

| Posten | Schätzung |
|---|---|
| 60-Fragen-Benchmark (Live-Suche, kein KI-Call nötig für reine Retrieval-Metriken) | Gering, nur Rate-Limit-Zeit (~1-2h Laufzeit) |
| 24 Tiefenprüfungen + 3 Showcase-Reports (echte AI-Extraktion/Synthese/Claim-Verification) | Je Report ~3 Anthropic-Calls (Extraktion, Synthese, Claim-Verification) × 27 Reports ≈ 80 Calls, bei Haiku-Preisen niedrig zweistelliger CHF-Betrag geschätzt — **ich messe die echten Kosten beim ersten Durchlauf und melde, bevor ich die restlichen 26 laufen lasse** |
| Last-/Performancetests (eigene Infrastruktur) | Keine externen Kosten |
| Keine Marketing-/Werbekosten in diesem Audit | CHF 0 (siehe Abschnitt 2) |

## 6. Risiken

- Produktions-Branch ist auch Live-Site — Korrekturen könnten versehentlich
  Live-Verhalten ändern, bevor sie geprüft sind (siehe Testumgebungs-Punkt oben).
- Echte API-Kosten bei 27 Tiefenprüfungen, auch wenn moderat.
- Scope ist sehr gross (134 Testfälle, 7 Zieldokumente) — realistischer
  Zeithorizont: mehrere Arbeitssitzungen, nicht eine einzelne Antwort.
- Manche Befunde (z.B. die 6 bereits identifizierten UX-Punkte aus dem
  heutigen Audit) sind noch nicht umgesetzt und würden in diesem Audit erneut
  auftauchen — ich schlage vor, sie hier mitzubeheben statt doppelt zu dokumentieren.

## 7. Abnahmekriterien

Übernehme die 5 Gates (A–E) und 3 Freigabeentscheide exakt wie im Auftrag
(Abschnitt 18–19) definiert, mit der Einschränkung aus Abschnitt 2: Gate D
(externe Nutzertests) wird voraussichtlich **PENDING HUMAN TEST** bleiben,
bis du reale Tester organisierst — das blockiert laut Auftrag selbst nicht
zwingend einen "Conditional Go" für einen kontrollierten Markttest.

## 8. Offene Entscheidung für dich (G0-Freigabe)

1. Freigabe des Testumfangs oben (134 Fälle, Erweiterung bestehender Benchmark
   statt Neubau)?
2. Freigabe, echte AI-/API-Kosten für 24+3 Tiefenprüfungen auszulösen (erster
   Batch von ~5 Reports, dann Kosten-Zwischenmeldung, dann Rest)?
3. Soll ich für die Dauer dieses Audits auf einen separaten Branch wechseln
   statt wie bisher direkt auf den Produktions-Branch zu pushen?
4. Bestätigst du, dass externe Nutzertests und der 30–50-Personen-Marketingtest
   als PENDING HUMAN TEST geführt werden (keine Simulation durch KI-Personas,
   wie der Auftrag selbst verlangt)?
