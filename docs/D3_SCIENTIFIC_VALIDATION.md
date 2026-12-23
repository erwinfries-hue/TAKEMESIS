# D3 — TEKMESIS: Scientific Validation (Final Launch Audit)

Konsolidiert Testblock 1 (Wissenschaftliche Trefferqualität), Testblock 2
(Tiefenprüfungen echter Reports) und Testblock 3 (Evidence-Ready Question
Engine).

## Testblock 1 — Wissenschaftliche Trefferqualität

Vollständig in `docs/SCIENTIFIC_RETRIEVAL_QUALITY_AUDIT.md`. Live-Sweep
über 16 echte Benchmark-Fragen gegen die realen, kostenlosen Quellen-APIs.

**Positiv bestätigt:** Die live aktiven Produktions-Relevanzfilter
(Aquakultur-/Tierfutter-Ausschluss) funktionieren real wie vorgesehen (0→11
korrekte Ausschlüsse im Vergleichslauf, keine Fisch-Studien mehr unter den
Top-Treffern). Erfundene DOI/PMID-Verweise liefern korrekt 0 Treffer statt
einer erfundenen Studienzuordnung. Per-Quelle-Fehlerisolierung hält unter
echtem, beobachtetem API-Ausfall (nicht nur simuliert).

**Gefunden und behoben:** Eine Schreibvarianten-Lücke ("Creatin" vs.
"Kreatin") kollabierte den Treffer für die identische Frage von 28 auf 1
eingeschlossenes Ergebnis — im Deutsch-Englisch-Wörterbuch und im
Domain-Klassifikator ergänzt, mit den echten Funktionen neu verifiziert
(Commit `00fc8db`).

**Ehrlich offen:** Keine unabhängig erstellte Referenzbasis für echte
Precision/Recall (hätte eine eigene Literaturrecherche pro Frage
gebraucht); Retraction-Erkennung nicht erneut mit einem bekannt
zurückgezogenen Paper getestet; KI-Query-Widening ohne Anthropic-Key nicht
prüfbar.

**Status: PASS**, 1 gefundener und behobener Fund, keine S0/S1-Funde.

## Testblock 2 — Tiefenprüfungen echter Reports

**Status: IN BEARBEITUNG, reduzierter Scope.** Eine separate Sub-Session
(`session_01NeJgcef72EcBiBeVQ3wDHa`) führt die geplanten 5 (+ später 24)
Tiefenprüfungen aus — ohne echten Anthropic-Key in der dafür vorgesehenen
Cloud-Umgebung (Plattform-Bug: der Key kommt dort nicht an). Auf Erwins
Entscheidung läuft stattdessen ein reduzierter Scope: reine
Retrieval-Pipeline (Suche, Dedupe, Screening, Ranking) ohne KI-Synthese/
Claim-Verification, Prüfpunkte A/B/F/H und nicht-KI-abhängige Teile von
C/G anhand der echten Quellen, Prüfpunkt D (Claim-to-Source) entfällt
mangels KI-Synthese und wird von Erwin selbst manuell anhand der echten
Quellenlisten eingeschätzt.

**Stand 2026-12-23, 08:13 Uhr:** Batch 1 (5 Fragen, reduzierter Scope)
scheint abgeschlossen — die Sub-Session fragt inzwischen, woher die 22
Fragen für Batch 2 kommen sollen, wartet dafür auf Erwins Antwort auf eine
`AskUserQuestion`-Freigabe (diese Session kann das nicht für ihn
beantworten). Frage 1 ("Hilft Kreatin beim Muskelaufbau?") war real
durchlaufen und deckte sich mit dem unabhängigen Testblock-1-Ergebnis zur
selben Frage (60 Kandidaten, 28 eingeschlossen, `eligible`). Die
detaillierten Ergebnisse der Fragen 2–5 liegen in dieser Session noch
nicht vor — Erwin müsste sie aus der Sub-Session hierher übertragen oder
dort direkt weiterarbeiten lassen.

**Dieses Dokument wird aktualisiert, sobald die Batch-1-Ergebnisse
vorliegen** — der finale D7-GO/NO-GO-Stand hängt von diesem Ergebnis ab,
da es die einzige echte inhaltliche Tiefenprüfung bezahlter
Report-Qualität in diesem gesamten Audit ist.

## Testblock 3 — Evidence-Ready Question Engine

Vollständig in `docs/EVIDENCE_QUESTION_ENGINE_TESTBLOCK3.md`. Bereits
bestehende, reale Testabdeckung zusammengefasst (117+ dedizierte Tests,
davon 60 Stufe-2-Paritätstests gegen den `/search`-Pfad) plus ein neuer
Live-Sweep heute: `runDeepQualification()` für 4 reale Fragen gegen die
echten Quellen-APIs, alle 3 vorgesehenen `EligibilityStatus`-Werte real
beobachtet (`eligible`, `eligible_with_limitations`, `not_eligible`).
Governance-Kontrolle real verifiziert: ein Cron-Job kann eine Frage nie
selbst final freigeben oder sperren (`REVIEW_REQUIRED`/`SUSPENDED` sind
admin-only Transitionen) — direkte Umsetzung des eigenen Red-Team-Funds
aus der Konzeptphase.

**Ehrlich offen:** Das KI-Modul selbst (P0.2, Fragen-Strukturierung) ist
ohne Anthropic-Key nicht live testbar — nur sein Fail-Open-/
Rate-Limit-Vertrag ist geprüft, nicht die inhaltliche Qualität der
KI-Strukturierung.

**Status: PASS**, keine neuen Funde.

## Gesamtverdikt D3

**Testblock 1 und 3: PASS.** **Testblock 2: PENDING** — das ist der
wichtigste verbleibende offene Punkt vor einem uneingeschränkten GO
(siehe D7), weil es die einzige echte inhaltliche Prüfung bezahlter
Report-Synthese in diesem Audit ist.
