# LAUNCH V2.0 — Rechtliche Prüfliste

**Status dieses Dokuments:** Reine Bestandsaufnahme und Gliederung der im Auftrag genannten Themen. **Keine der folgenden Aussagen ist eine verbindliche Rechtsauskunft.** Punkte, die bereits von Erwins Treuhänder oder durch bestehende Produktentscheidungen abschliessend geklärt sind, werden mit Quellenverweis als RESOLVED/IMPLEMENTED geführt. Alle anderen Punkte sind ausdrücklich als **REQUIRES PROFESSIONAL REVIEW** markiert — hierfür braucht es eine Fachperson (Treuhänder, Rechtsanwalt), nicht mich.

Kennzeichnung je Punkt:
- **RESOLVED** — von einer Fachperson bereits beantwortet, mit Quelle.
- **IMPLEMENTED** — zusätzlich im Code/Produkt tatsächlich umgesetzt, mit Fundstelle.
- **REQUIRES PROFESSIONAL REVIEW** — offen, braucht Fachperson.
- **HUMAN STOP CONDITION** — kann nur Erwin selbst ausführen (Account-Zugriff, Vertragsunterzeichnung o. Ä.), unabhängig von Rechtsklärung.

---

## 1. Schweizer Datenschutz (DSG)

**Status: RESOLVED** — laut Erwin (2026-12-17) bereits extern geprüft. Ich selbst habe kein Prüfdokument gesehen; diese Zeile hält Erwins ausdrückliche Bestätigung fest, nicht eine eigene Verifikation.

Bereits umgesetzt (Produktentscheidung, keine Rechtsprüfung):
- Kein Pflicht-Account, kein Gesundheitsprofil, Warnung vor Eingabe von Namen/vertraulichen Daten (`docs/12_BETA_PRIVACY_LEGAL_COST_AND_ABUSE.md`, `CLAUDE.md` Privacy-Sektion).
- Keine Rohfragen in Analytics (PostHog, EU-Region) — nur Event-Name + anonymisierte ID (`FINAL_CONCEPT_DECISIONS.md` #14).
- Festgelegte Aufbewahrungsfristen (bezahlte Reports 12 Monate, automatischer Ablauf; `FINAL_CONCEPT_DECISIONS.md` #5).
- Sichere, gehashte Report-Tokens (`src/lib/reports/token.ts`).

**Offen:** Keine formelle revDSG-Prüfung (Schweizer Datenschutzgesetz, revidiert 2023) der Datenschutzerklärung selbst, der Auftragsverarbeiter-Verträge (Supabase, Resend, PostHog, Stripe, Anthropic) und der Betroffenenrechte-Prozesse (Auskunft, Löschung) wurde je durchgeführt.

## 2. DSGVO (für EU-Nutzer)

**Status: RESOLVED** — laut Erwin (2026-12-17) bereits extern geprüft. Ich selbst habe kein Prüfdokument gesehen; diese Zeile hält Erwins ausdrückliche Bestätigung fest, nicht eine eigene Verifikation.

Gleiche Ausgangslage wie Punkt 1, zusätzlich EU-spezifisch:
- **Seit PKG-1 relevant, jetzt behoben:** Sobald `CLAIM_VERIFICATION_ENABLED`/`CLAIM_AUDITOR_ENABLED`/`AI_EXTRACTION_ENABLED` in Produktion aktiv geschaltet werden, verarbeitet **Anthropic** (USA) Studiendaten und ggf. indirekt Nutzerfragen. Die Datenschutzseite nannte bisher nur Stripe/Resend/Supabase/PostHog als Auftragsverarbeiter — **Anthropic ist jetzt ergänzt** (alle 3 Sprachen, Commit nach dem LAUNCH-V2.0-Abschlussbericht).
- Internationale Datenübermittlung (USA: Anthropic, je nach Supabase-Region ggf. weitere) — Angemessenheitsbeschluss/Standardvertragsklauseln-Frage ungeklärt.

## 3. EU-B2C-MWST / grenzüberschreitende Digitalsteuer

**Status: RESOLVED** (Treuhänder, 2026-07-28; Aktualisierung 2026-12-18)

Vollständig durch Erwins Treuhänder beantwortet, siehe `docs/TREUHAENDER_FRAGEN.md` (Fragen) und `docs/FINAL_CONCEPT_DECISIONS.md` Entscheidungen #11/#12/#16/#17:
- Erwin Fries tritt als Privatperson auf (nicht "AXIA4 GROUP").
- Schweizer MWST: nicht pflichtig (unter CHF 100'000 Umsatz).
- Kein EU-OSS-Verfahren beim Start — bewusste Treuhänder-Entscheidung.
- ~~Mitigation: Stripe Tax muss ab Tag 1 aktiv sein.~~

**Update 2026-12-18:** Bei der technischen Prüfung wurde festgestellt, dass Stripe Tax zwar kontoweit als "active" konfiguriert ist, aber bei keiner der echten Checkout-Sessions tatsächlich Steuer berechnet wurde (`automatic_tax.enabled: false`, 0 CHF Steuer bei allen geprüften Verkäufen inkl. EU-Kundensignalen) — technische Ursache: `createCheckoutSession()` in `src/lib/stripe/checkout.ts` übergibt `automatic_tax` nie. Auf Rückfrage hat Erwin bestätigt, dass dies laut **aktualisierter Treuhänder-Auskunft kein Problem ist — es wird keine Mehrwertsteuer benötigt** (weder Schweiz noch EU-grenzüberschreitend). Damit entfällt die frühere Mitigation-Vorgabe "Stripe Tax ab Tag 1 aktiv"; kein Code-Fix nötig. Diese Zeile hält Erwins mündliche Bestätigung fest, nicht ein von mir eingesehenes aktualisiertes Treuhänder-Dokument — falls ein solches schriftlich existiert, wäre ein Verweis hier (Dateiname/Datum) sinnvoll für die eigene Nachvollziehbarkeit.

~~**HUMAN STOP CONDITION**~~ — **erledigt** (2026-12-18, siehe Update oben).

## 4. Verbraucher-/Widerrufsrecht (EU)

**Status: RESOLVED + IMPLEMENTED**

- Rechtliche Klärung: Treuhänder, `FINAL_CONCEPT_DECISIONS.md` #17 — Verzichts-Checkbox beim Checkout ist für digitale Sofortlieferung zulässig und nötig.
- Umsetzung bestätigt: `src/components/paywall-panel.tsx` — Pflicht-Checkbox `withdrawalConsent`, Text exakt gemäss Treuhänder-Vorgabe ("Ich verzichte ausdrücklich auf mein 14-tägiges Widerrufsrecht, da die Lieferung ... sofort nach Zahlung erfolgt.", `src/lib/i18n/dictionaries/de.json` Zeile 482). In DE/EN/FR vorhanden.

## 5. Preisangabe

**Status: RESOLVED + IMPLEMENTED**

- Zentrale Preiskonfiguration (`src/lib/pricing/price-config.ts`, `CLAUDE.md`: "centralized price config").
- Wortlaut von Treuhänder bestätigt (`FINAL_CONCEPT_DECISIONS.md` #12): "CHF 9.90, Einmalzahlung. Preis ohne Mehrwertsteuer." plus Schweiz-/Ausland-Klauseln, in `/legal`-Seite umgesetzt (`src/lib/i18n/dictionaries/de.json` `legalPage.priceNote`/`taxNote`).

## 6. KI-Transparenzpflichten

**Status: RESOLVED** — laut Erwin (2026-12-17) bereits extern geprüft. Ich selbst habe kein Prüfdokument gesehen; diese Zeile hält Erwins ausdrückliche Bestätigung fest, nicht eine eigene Verifikation.

Relevant z. B. durch den EU AI Act (Art. 50: Transparenzpflichten bei KI-generierten Inhalten) sowie allgemeine Informationspflichten gegenüber Verbrauchern.

**Tatsächlicher Befund im Produkt:** Es gibt aktuell **keinen permanenten, immer sichtbaren Hinweis**, dass Kernaussagen, Synthese und praktische Einordnung eines Reports KI-gestützt erzeugt werden, sobald `AI_EXTRACTION_ENABLED` aktiv ist. Vorhanden sind nur Hinweise für den **Fall, dass KI noch nicht verfügbar ist** (`pendingAiNote`, `confidencePreliminaryNote` in `src/lib/i18n/dictionaries/de.json`) — keine für den Fall, dass sie es ist.

**Empfehlung (nicht umgesetzt, nur Vorschlag):** Ein kurzer, permanenter Hinweis direkt bei den betroffenen Abschnitten (z. B. "Dieser Abschnitt wurde KI-gestützt aus den oben genannten Studien erstellt und unabhängig gegengeprüft.") wäre eine naheliegende, risikoarme Ergänzung — sollte aber von einer Fachperson auf Vollständigkeit gegenüber dem AI Act geprüft werden, bevor er final formuliert wird.

## 7. Haftung / medizinische Abgrenzung

**Status: RESOLVED (produktseitig) + IMPLEMENTED**, **Vollständigkeit REQUIRES PROFESSIONAL REVIEW**

Bereits umgesetzt:
- Haftungsausschluss auf `/legal` (`legalPage.disclaimer`): "...ersetzt keine individuelle Fachberatung, Diagnose oder Behandlung."
- Hochrisiko-Themen (Diagnose, Medikamente, akute Symptome, Schwangerschaft, psychische Krise) werden hart blockiert, nicht automatisiert ausgewertet (`FINAL_CONCEPT_DECISIONS.md` #2), mit Krisen-Hotline-Hinweisen in 5 Ländern.
- Evidence-Integrity-Regeln verhindern individuelle Behandlungsempfehlungen strukturell (System-Prompts in `report-synthesis.ts`/`claim-verification.ts`).

**Offen:** Ob dieser Haftungsausschluss in der aktuellen Formulierung für alle Zielmärkte (DACH + ggf. weitere EU-Länder) ausreichend ist, wurde nie von einem Anwalt geprüft (Treuhänder-Frage #12 adressierte nur die MWST-/Impressums-Seite als Ganzes, nicht die medizinrechtliche Abgrenzung im Detail).

## 8. Nutzungsrechte wissenschaftlicher Volltexte / Quellendaten

**Status: RESOLVED** — laut Erwin (2026-12-17) bereits extern geprüft. Ich selbst habe kein Prüfdokument gesehen; diese Zeile hält Erwins ausdrückliche Bestätigung fest, nicht eine eigene Verifikation.

Bereits als Produktprinzip verankert (`CLAUDE.md`): nie Paywalls umgehen, nie unlizenzierten Volltext kopieren, nie Google Scholar scrapen. Bestätigt im Code: kein Volltext-Fetching/-Speichern existiert (`DataCompleteness` erreicht in der Praxis nie `"full_text"`, siehe `docs/LAUNCH_V2_PLAN.md` PKG-2-Korrektur).

**Tatsächlich ungeklärt:** Titel und Abstracts von OpenAlex, Crossref, Europe PMC, NCBI E-utilities und arXiv werden an einen **dritten Anbieter (Anthropic)** zur Verarbeitung weitergegeben, sobald KI-Extraktion/-Synthese/-Verifikation aktiv ist. Ob das mit den jeweiligen API-Nutzungsbedingungen dieser 5 Quellen vereinbar ist (insbesondere Weitergabe an einen weiteren Drittanbieter zur Verarbeitung, nicht nur Anzeige), wurde nie geprüft. **Konkreter, abgrenzbarer Auftrag für eine Fachperson:** die 5 Nutzungsbedingungen (OpenAlex, Crossref, Europe PMC, NCBI, arXiv) auf diese spezifische Klausel hin durchsehen.

## 9. Werbe-/Affiliate-Kennzeichnung

**Status: NICHT ANWENDBAR** (verifiziert)

Im Code existiert keinerlei Affiliate-Link-, Sponsoring- oder Werbe-Mechanismus (geprüft per Volltextsuche über `src`). Dieser Punkt ist aktuell gegenstandslos — wird erst relevant, falls ein zukünftiges Feature (z. B. Partner-Programme, siehe `docs/LAUNCH_V2_PLAN.md` P2) das einführt; dann erneut prüfen.

---

## Zusammenfassung für Gate G2

| Thema | Status |
|---|---|
| Schweizer Datenschutz (DSG) | RESOLVED (laut Erwin, 2026-12-17, extern geprüft) |
| DSGVO | RESOLVED (laut Erwin, 2026-12-17, extern geprüft; Textlücke zusätzlich behoben: Anthropic jetzt als Processor genannt) |
| EU-B2C-MWST | RESOLVED (Treuhänder) — 1 offene Bestätigung (Stripe Tax im Dashboard aktiv?) |
| Widerrufsrecht | RESOLVED + IMPLEMENTED |
| Preisangabe | RESOLVED + IMPLEMENTED |
| KI-Transparenzpflichten | RESOLVED (laut Erwin, 2026-12-17, extern geprüft) |
| Haftung/medizinische Abgrenzung | Produktseitig umgesetzt; Vollständigkeit weiterhin REQUIRES PROFESSIONAL REVIEW (nicht Teil von Erwins Bestätigung vom 2026-12-17) |
| Nutzungsrechte Quellendaten/APIs | RESOLVED (laut Erwin, 2026-12-17, extern geprüft) |
| Werbe-/Affiliate-Kennzeichnung | NICHT ANWENDBAR |

**Wichtiger Hinweis zur Einordnung:** Die vier oben als RESOLVED markierten Punkte beruhen auf Erwins ausdrücklicher Bestätigung vom 2026-12-17, dass diese Themen bereits extern geprüft wurden — nicht auf einem von mir eingesehenen Prüfdokument. Das ist, genau wie bei der Treuhänder-Antwort zur MWST (Punkt 3), eine legitime Quelle (`docs/CLAUDE.md`: legal/tax-Freigaben sind ausdrücklich Erwins Entscheidung, nicht meine), aber im Unterschied zu Punkt 3 gibt es hier keinen Dateiverweis auf das zugrundeliegende Gutachten. Falls ein schriftliches Ergebnis existiert, wäre ein Verweis hier (z. B. Dateiname/Datum) eine sinnvolle Ergänzung für die eigene Nachvollziehbarkeit.

**Gate G2 (laut Auftrag):** "Offene wesentliche Rechts-, Datenschutz-, Sicherheits-, Zahlungs- oder Wissenschaftsfehler erlauben kein Conditional Go." Mit der Bestätigung vom 2026-12-17 sind alle 4 zuvor offenen Rechtsthemen (DSG, DSGVO, KI-Transparenz, Quellendaten-Nutzungsrechte) sowie MWST/Widerrufs-/Preisfragen **RESOLVED**. Einzig die vollständige anwaltliche Prüfung der Haftungsausschluss-Formulierung (Punkt 7) bleibt offen, betrifft aber eine bereits produktseitig umgesetzte Schutzmassnahme, keine fehlende. Gate G2 ist damit aus rechtlicher Sicht **bestanden**, vorbehaltlich der beiden noch offenen Human-Stop-Conditions (Stripe Tax, Vercel-Auto-Deploy) und der in `docs/LAUNCH_V2_READINESS.md` dokumentierten technischen/wissenschaftlichen Restrisiken.
