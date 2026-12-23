# TEKMESIS – Kosten und Wirtschaftlichkeit (Testblock 9, Final Launch Audit)

**Wichtige Einschränkung vorab:** Diese Sandbox hat keinen Zugriff auf echte
Anthropic-Abrechnungsdaten, Vercel-Nutzungsabrechnung oder reale Supabase-
Metriken. Alle Kostenzahlen unten sind **Schätzungen auf Basis der
konfigurierten Limits und offizieller, direkt nachgeschlagener Preislisten**
(Anthropic, Stripe) — keine gemessenen Werte. Die **echten** Kosten pro
Report kommen aus Testblock 2 (5+ echte Tiefenprüfungen, siehe separates
Ergebnis dort, sobald verfügbar) und sollten diese Schätzung bestätigen oder
korrigieren.

## Variable Kosten pro Report (Schätzung)

| Posten | Schätzung | Grundlage |
|---|---|---|
| Wissenschaftliche Recherche (NCBI, Crossref, Europe PMC, OpenAlex, ERIC, CORE) | **CHF 0** | Alle genutzten Quellen-APIs sind kostenlos (teils mit "polite pool"-Kontaktangabe für höhere Rate Limits). CORE braucht einen kostenlosen API-Key mit Trial-Limits. |
| KI-Modelle (Extraktion + Synthese + Claim-Verification, je 1 Anthropic-Call) | **≈ CHF 0.05–0.20 pro Report (Schätzung)** | Modell `claude-haiku-4-5-20251001`: $1/MTok Input, $5/MTok Output (offiziell nachgeschlagen, Stand heute). `AI_MAX_INPUT_CHARS=24000` (≈6000 Tokens) als Obergrenze pro Call. 3 sequenzielle Calls × grob 6-8K Input-/1-2K Output-Tokens ≈ 24-30K Input- und 3-6K Output-Tokens gesamt → deutlich unter einem US-Cent bis wenige Rappen bei Normalfall, grosszügig auf CHF 0.05–0.20 aufgerundet für Ausreisser (lange Studienlisten, Retries). |
| Datenextraktion/Claim-Verifikation | In obiger KI-Schätzung bereits enthalten (eigene Anthropic-Calls, kein separater Dienst) | — |
| Reporterstellung (eigener Code) | CHF 0 | Reine Rechenzeit, in Hosting-Kosten enthalten |
| Hosting/Compute | **Effektiv CHF 0 marginal pro Report** bei aktuellem Volumen | Vercel-Fixkosten (aktuell Hobby-Plan CHF 0 — siehe aber kritischen Fund in `PERFORMANCE_SCALABILITY_AUDIT.md` zur Plan-Konformität; Supabase vermutlich Free-Tier) sind nicht pro Report variabel, solange die Freigrenzen nicht überschritten werden |
| Payment (Stripe) | **CHF 0.59 (Schweizer Karte) bis CHF 0.62 (internationale Karte)** | Offiziell nachgeschlagen: 2.9% + CHF 0.30 (CH-Karten) bzw. 3.25% + CHF 0.30 (international) auf CHF 9.90 |
| E-Mail (Bestätigung/Ready/Failed) | **≈ CHF 0** | 1-3 Mails pro Report, übliche Transaktions-E-Mail-Anbieter haben grosszügige kostenlose Freikontingente bei diesem Volumen |
| Fehler-/Retry-Kosten | In KI-Schätzung mit eingerechnet (`AI_MAX_RETRIES=2`) | Ein fehlgeschlagener Report, der erneut versucht wird, kostet im schlimmsten Fall das Doppelte der obigen KI-Schätzung |
| MWST (Schweiz) | **CHF 0** | Treuhänder-bestätigt: unter CHF 100'000 Jahresumsatz nicht MWST-pflichtig (`docs/FINAL_CONCEPT_DECISIONS.md` #11) |

**Geschätzte variable Gesamtkosten pro erfolgreichem Standardreport: ≈ CHF 0.65–0.85** (dominiert von der Stripe-Gebühr, nicht von KI-Kosten).

### Getrennte Fälle

- **Komplexer Report** (mehr Studien, längere Texte, evtl. ein Retry): oberes Ende der KI-Schätzung (~CHF 0.20) statt unteres (~CHF 0.05) — Differenz bleibt klein gegenüber der Stripe-Gebühr.
- **Fehlgeschlagene Recherche** (Report wird nie bezahlt, da `/search` schon "nicht genug Evidenz" zeigt): **CHF 0** — kein Checkout, keine KI-Kosten (Eligibility-Gate verhindert das Verkaufen unbelegter Fragen, bereits in der Architektur so vorgesehen).
- **Nicht kaufgeeignete Frage**: gleich wie oben, CHF 0 variable Kosten.
- **Wiederverwendete vorqualifizierte Katalogfrage**: **Status 2026-12-23 (Erwin, nach Vergleich zweier Lösungsansätze im Chat): umgesetzt.** Ein Wiederkauf derselben Frage/Domain/Sprache innerhalb von 30 Tagen (`REPORT_REUSE_TTL_DAYS`, `generate-report-content.ts`) verwendet den zuletzt generierten, fertigen Report wieder — keine erneute Suche, keine erneuten KI-Calls. Siehe Verbesserungspotenzial unten für die Begründung der TTL-Entscheidung gegenüber der Alternative (Re-Check auf neue Studien bei jedem Kauf).

## Deckungsbeitrag (Schätzung, Erstkauf)

```
Verkaufspreis                          CHF  9.90
– MWST                                 CHF  0.00  (nicht pflichtig)
– Stripe-Gebühr (CH-Karte, typisch)    CHF  0.59
– KI-/Recherche-Kosten (Schätzung)     CHF  0.10  (Mittelwert der Spanne)
– E-Mail/sonstige variable Kosten      CHF  0.01
─────────────────────────────────────────────────
= Deckungsbeitrag vor Kundenakquisition ≈ CHF 9.20
```

**Das ist eine sehr gesunde Marge (~93% des Verkaufspreises)** — konsistent
mit der ursprünglichen Produktentscheidung (`docs/OPEN_RISKS.md`, Decision
#9: CHF 1.00–1.50 Kostenschätzung, bewusst auf das günstigste Modell
umgestellt, "um die Kosten deutlich unter diese Schätzung zu bringen"). Die
reale Messung aus Testblock 2 sollte diese Grössenordnung bestätigen.

## Maximal tragfähiger CAC (Customer Acquisition Cost)

Bei einem Deckungsbeitrag von ≈ CHF 9.20 pro Erstkauf ist **CHF 9.20 die
theoretische Breakeven-Grenze** für bezahlte Akquisition eines einzelnen
Kunden. Für einen wirtschaftlich sinnvollen (nicht nur breakeven) Test
empfiehlt sich ein deutlich niedrigerer Ziel-CAC, z. B. CHF 3–5, um Puffer
für Streuverluste, Mehrfachkontakte vor Kauf und das aktuell kleine
Werbebudget (CHF 0–50/Monat laut `firma.yaml`) zu lassen.

**Wiederkäufe bewusst nicht eingerechnet** — es gibt keine belastbaren Daten
dazu (0 bisherige Fremdkäufe), und der Auftrag selbst verlangt, das nur mit
echten Daten zu tun.

## Verbesserungspotenzial

- **Caching/Wiederverwendung bereits geprüfter kanonischer Fragen — Status
  2026-12-23: umgesetzt.** `generate-report-content.ts` führte bis dahin für
  **jeden** bezahlten Report, auch für eine bereits mehrfach verkaufte
  Katalogfrage, Suche **und** alle 3 KI-Calls erneut aus — bewusst so
  entschieden ("reflects the freshest evidence... not a stale snapshot").
  Erwin hat die bewusste bestehende Designentscheidung explizit geändert
  ("Punkt ... dies wenn möglich ändern", "jedoch sollten neue Studien
  berücksichtigt werden"). Zwei Lösungsansätze wurden verglichen:
  (a) bei jedem Wiederkauf erneut (günstig) suchen und bei ≥1 neuer Studie
  neu generieren, vs. (b) eine feste Ablaufzeit ohne erneute Suche.
  Ansatz (a) hätte die Live-Last auf die freien Quellen-APIs bei jedem
  Wiederkauf verdoppelt — ein reales Risiko, das Testblock 1 am selben Tag
  bereits beobachtet hat (NCBI/Europe PMC fielen unter schnellen
  Live-Aufrufen zeitweise aus) — und ein Quellen-Ausfall während dieser
  Prüfung wäre nicht von "nichts Neues gefunden" unterscheidbar gewesen
  (stille Verlängerung der Veraltung statt Erkennung). Erwin entschied sich
  für (b): feste **30-Tage-TTL** (`REPORT_REUSE_TTL_DAYS`), kein Re-Check.
  Der bereits bestehende, einmalige, kundenseitig auslösbare
  Evidenz-Update-Check (`update-check.ts`) deckt weiterhin den Fall ab, dass
  ein Käufer früher als nach 30 Tagen auf neue Studien geprüft werden will.
  Exakter (getrimmt, gross-/kleinschreibungs-unabhängig) Text-Match auf
  Frage/Domain/Sprache/Report-Version, keine unscharfe Übereinstimmung —
  Claim-Auditor-Reports sind explizit ausgeschlossen (frei formulierter
  Claim-Text ist kein stabiler Vergleichsschlüssel).
- **Abgestufte KI-Modelle:** Bereits optimal — `claude-haiku-4-5` ist schon
  das günstigste aktuell unterstützte Modell, keine weitere Abstufung ohne
  Qualitätsverlust möglich.
- **Unnötige doppelte API-Aufrufe:** Keine gefunden (3 Calls sind
  Extraktion/Synthese/Claim-Verification — jeweils unterschiedliche
  Aufgabe, keine Redundanz).
- **Intelligente Kostenlimits:** Bereits vorhanden (`RATE_LIMIT_SECRET`-Fix
  aus Testblock 7, `AI_MAX_RETRIES`, `maxDuration`).
- **Effizientere Suchstrategien:** Ausserhalb des Scopes dieses
  Testblocks — siehe die separate, bereits laufende Arbeit an
  Recherchequalität (Provider-Rangsignal, Titel-Gewichtung, Co-Occurrence-
  Screening, alle schon umgesetzt).

## Grösster wirtschaftlicher Risikofaktor (nicht Kosten, sondern Hosting)

Siehe `PERFORMANCE_SCALABILITY_AUDIT.md`: der Vercel-Hobby-Plan-Verstoss ist
wirtschaftlich relevanter als jede Kostenoptimierung hier — ein plötzliches,
unangekündigtes Abschalten der Seite durch Vercel würde jede
Deckungsbeitragsrechnung hinfällig machen. Nicht hier erneut vertieft, nur
verwiesen.
