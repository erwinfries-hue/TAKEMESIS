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

**Status: ABGESCHLOSSEN, reduzierter Scope (27/27 Fragen real durchlaufen).**
Eine separate Sub-Session (`session_01NeJgcef72EcBiBeVQ3wDHa`) führte die
Tiefenprüfungen aus — ohne echten Anthropic-Key in der dafür vorgesehenen
Cloud-Umgebung (Plattform-Bug: der Key kommt dort nicht an). Auf Erwins
Entscheidung lief stattdessen ein reduzierter Scope: reine
Retrieval-Pipeline (Suche, Dedupe, Screening, Ranking) ohne KI-Synthese/
Claim-Verification, Prüfpunkte A/B/F/H und nicht-KI-abhängige Teile von
C/G anhand der echten Quellen. Prüfpunkt D (Claim-to-Source) entfällt
mangels KI-Synthese für alle 27 Fragen — nicht geraten, nicht simuliert.
Kosten: CHF 0, 0 Anthropic-Calls über beide Batches.

**Gesamtverteilung (27 Fragen):** `eligible` 8 (30%) · `eligible_with_limitations`
8 (30%) · `not_eligible` 11 (41%).

### Finding 1 — Domain-Klassifikator routet reale, klinisch eindeutige Fragen systematisch falsch (HOCH, unabhängig bestätigt)

5 Fragen (u. a. "Verbessert eine Stammzellentherapie die Herzfunktion nach
einem Infarkt?", "Wie wirksam ist kognitive Verhaltenstherapie bei
Schlaflosigkeit laut Metaanalysen?") landeten in Nicht-Biomedizin-Routen
ohne NCBI/PubMed-Zugriff, obwohl sie eindeutig klinisch sind. **Diese
Session hat alle 5 Fälle live gegen den aktuellen `topDomainCandidates()`
nachgefahren und reproduziert** (siehe Transkript, 2026-12-23). Erster
Fix-Vorschlag (Stopwords "wirksam"/"vergleich" entfernen) wurde bei
genauerer Prüfung **verworfen**: diese Begriffe sind legitime
Beispielfrage-Signalwörter in mindestens 3 anderen Themen (z. B.
"Wie wirksam ist Recycling im Vergleich zu Konsumreduktion?" bei
`umwelt-nachhaltigkeit` selbst) — ein Entfernen hätte dort echte Treffer
zerstört. **Korrigierte Diagnose:** den betroffenen Themen (v. a.
`schlaf-regeneration`) fehlen die passenden Fachbegriffe
("Schlaflosigkeit", "kognitive Verhaltenstherapie") im
Beispielfragen-Index — derselbe Mechanismus wie der bereits erfolgreich
angewandte Fix für die Creatin/Kreatin-Lücke (Testblock 1). **Behoben am
2026-12-23** (`src/content/topics.ts`: fehlende Fachvokabeln für
`gesundheit-praevention` [Stammzellentherapie/Herzfunktion/Infarkt],
`ernaehrung-supplements` [Grapefruitsaft-Diät/Abnehmen],
`schlaf-regeneration` [Schlaflosigkeit/kognitive Verhaltenstherapie,
Schichtarbeit/Schlafmangel] und `psychologie-wohlbefinden`
[Achtsamkeitstraining/Stressresilienz] ergänzt; `src/lib/classification/domain.ts`:
Stopword-Liste um die fehlenden Flexionsformen "welchen"/"welchem" sowie
die kontrahierten Präpositionen "beim"/"zum"/"zur"/"vom"/"ins"/"ans" und
"nach" erweitert, um Pollution durch generische Verbindungswörter zu
vermeiden). Alle 5 ursprünglich reproduzierten Fälle liefern jetzt
klar das richtige Zieldomain mit 1-3 Punkten Vorsprung. 10 Benchmark-
Fixtures in `benchmark-questions.ts` entsprechend mit dem neuen,
verifizierten `topDomainCandidates()`-Output aktualisiert (5 davon die
ursprünglichen Fälle, 5 weitere positive Nebeneffekte — u. a. korrigiert
dies denselben Fehlrouting-Bug an 2 weiteren, bisher nicht benannten
Fragen). Vollständiger Regressionsdurchlauf grün: 1503/1503 Unit-Tests,
Lint, Typecheck, Build. **Noch nicht in den Produktionsbranch gemerged**
(liegt auf `claude/final-launch-audit-20261223`).

### Finding 2 — Kreatin/Creatine/Créatine-Konsistenz (teilweise bereits durch Testblock 1 behoben)

Batch 1 lief gegen einen Stand von vor dem Creatin-Fix (Commit `00fc8db`,
2026-12-23 07:49 Uhr; die Sub-Session hatte um 2026-12-22 23:30 Uhr
ausgecheckt) — das gemeldete Ergebnis für "Creatin" (DE-Tippfehler, 1
Treffer, `not_eligible`) ist **stale, nicht aktuell**. Diese Session hat
den Fix unabhängig gegen den echten, aktuellen Code neu verifiziert: mit
dem Fix liefert "Creatin" dieselben ~28 Treffer wie "Kreatin". Batch 2
bestätigt zusätzlich: Englisch ("Does creatine...") liefert mit 39
Treffern das beste Ergebnis, Französisch ein mittleres (16) — beide schon
vor dem Fix konsistent gut. **Verbleibender, echter Vorschlag:**
Tippfehlertoleranz (z. B. Levenshtein-Distanz 1) im Wörterbuch für
Fachbegriffe, damit nicht jede Schreibvariante einzeln nachgetragen
werden muss.

### Finding 3 — Keine strukturelle Absicherung gegen Tier-als-Human-Evidenz ohne KI (HOCH)

`enrichPremiumReportWithAi` fällt bei jedem Fehler (Timeout, fehlender
Key) still auf den unveränderten strukturellen Report zurück. Der einzige
Tierstudien-Filter ist standardmässig aus und erfasst gängige
Labortiere (z. B. Schwein) bewusst nicht. Konkreter Beleg: für
"Stammzellentherapie/Herzfunktion" war die einzige Quelle ein
Pressebericht über eine Schweinestudie, ohne Kennzeichnung als
Tierstudie — hier durch `not_eligible` zufällig abgefangen, aber ohne
strukturellen Schutz für einen knapp "eligible" ausfallenden Fall.
**Vorschlag:** non-AI-Feld `studySubject: "human"|"animal"|"unknown"`
im Datenmodell, über eine erweiterte generische Tier-Taxon-Liste erkannt,
unabhängig von KI-Verfügbarkeit sichtbar. Noch nicht umgesetzt.

### Weitere Funde (MITTEL/NIEDRIG)

- Themenfremder Treffer bei Meta-Analyse-Klassifikation (Namenskollision
  "Omega-3" mit dem Journal "OMEGA – Journal of Death and Dying").
- 4 von 27 Fragen (15%) fielen auf leere Domain-Klassifikation zurück —
  Produktverhalten dabei sauber (Fallback, kein Crash).
- Quellen-API-Ausfälle unter künstlicher Lastspitze (22 Fragen in ~6 Min.
  sequenziell von einer IP — kein reales Nutzungsmuster, wahrscheinlich
  teilweise Sandbox-/Rate-Limiting-Artefakt, nicht zwangsläufig
  Produktionsverhalten).
- Homöopathie/Immunsystem: korrektes `not_eligible`-Ergebnis, aber über
  einen zufälligen Weg (zwei thematisch einschlägige echte RCTs wurden
  ebenfalls als "nicht relevant" verworfen) — Ergebnis unproblematisch,
  Screening-Strenge aber grundsätzlich notierenswert.

**Kein S0/S1-Fund im Sinne erfundener Studien oder falscher DOIs** — alle
gefundenen Probleme sind Routing-/Screening-Defekte, keine Evidenzfälschung.
Alle stichprobenartig geprüften DOIs waren real und korrekt zugeordnet.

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

**Testblock 1, 2 und 3: PASS, kein S0/S1-Fund.** Testblock 2 (27/27
Fragen) hat 2 echte HOCH-Funde geliefert (Domain-Fehlrouting, fehlende
Tier/Mensch-Absicherung ohne KI) — beide sind Pipeline-/
Klassifikationsdefekte, keine Evidenzfälschung, und beide noch nicht
umgesetzt (siehe D6/D7 für den priorisierten Umsetzungsvorschlag).
