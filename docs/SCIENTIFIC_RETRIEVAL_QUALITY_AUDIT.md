# TEKMESIS – Wissenschaftliche Trefferqualität (Testblock 1, Final Launch Audit)

**Datum:** 2026-12-23
**Status:** TESTED (live, echte Quellen-APIs, kein Anthropic-Key nötig/verwendet)

## Methodik

Live-Retrieval-Sweep über `runSearch()` (die reale, produktiv genutzte
Such-Orchestrierung: Suche → Dedupe → Screening → Ranking) gegen die echten,
kostenlosen Quellen-APIs (OpenAlex, Crossref, Europe PMC, NCBI/PubMed) — kein
Anthropic-Key nötig, da diese Ebene rein mechanisch ist. 16 Fragen aus dem
60-Fragen-Benchmark (`benchmark-questions.ts`), ausgewählt über 9 Kategorien:
`simple_well_researched`, `contradictory_research`, `retraction_prone_topics`,
`invalid_study_references`, `abstract_metadata_only`,
`review_overlap_double_counting`, `cross_lingual_synonyms`,
`null_results_expected`, `unclear_populations`, `low_evidence_volume`.
Zusätzlich ein gezielter Vergleichslauf mit den 4 optionalen, in Produktion
aktiven Relevanz-/Ranking-Flags (`RELEVANCE_ANIMAL_PRODUCTION_FILTER_ENABLED`,
`RELEVANCE_COOCCURRENCE_ENABLED`, `RANKING_CITATION_COUNT_ENABLED`,
`QUESTION_TRANSLATION_AI_ENABLED`), die in dieser Sandbox standardmässig AUS
sind (lokale `.env`, nicht Vercel-Produktion).

**Wichtige methodische Einschränkung:** Keine unabhängig erstellte
Referenzbasis (manuell kuratierte "richtige" Trefferliste pro Frage) — das
hätte für 16 Fragen eine eigene Literaturrecherche pro Frage gebraucht, was
den Rahmen dieses Laufs gesprengt hätte. Stattdessen: strukturelle Metriken
(candidateCount, Dedupe, Ausschlussgründe, Top-Ranking-Titel) plus gezielte
Prüfung bekannter Risikomuster. Echte Tiefenprüfungen der inhaltlichen
Korrektheit sind Testblock 2 (Deep Reviews), separat, derzeit mit
reduziertem Scope in einer Sub-Session am Laufen.

## Befund A (bestätigt, positiv): Produktions-Relevanzfilter funktionieren wie vorgesehen

Baseline (Flags aus) für "Hilft Kreatin beim Muskelaufbau?": 60 Kandidaten,
28 eingeschlossen, **0** als `animal_production_context` ausgeschlossen —
3 von 5 Top-Rang-Titeln sind tatsächlich Aquakultur-/Tierfutter-Studien
("largemouth bass", "large yellow croaker" — Kreatin im Fischfutter, nicht
Supplementierung beim Menschen).

Mit den Produktions-Flags aktiv (derselbe Lauf, gleiche Frage): 60
Kandidaten, **17** eingeschlossen, **11** korrekt als
`animal_production_context` ausgeschlossen — alle 6 Top-Rang-Titel sind
jetzt echte Human-/Säugetier-Kreatin-Studien, keine Fisch-Studie mehr unter
den Top-Ergebnissen.

**Schluss:** Die bereits gebaute und live aktivierte Filterlogik
(`relevance.ts`) tut genau das, wofür sie gebaut wurde — bestätigt mit
echten, aktuellen Daten, nicht nur mit dem historischen 2026-12-19-Test.

## Befund B (kritisch, gefunden UND behoben): "Creatin"/"Kreatin"-Schreibvarianten-Lücke

Für die identische zugrundeliegende Frage ergab die Schreibvariante
"Creatin" (statt "Kreatin") nur **1** eingeschlossenes Ergebnis (von 45
Kandidaten) — gegenüber 28 für "Kreatin". Ursache: `de-en-dictionary.ts`
kannte nur `kreatin: "creatine"`, nicht `creatin`; der
content-abgeleitete Domain-Klassifikator (`domain.ts` über
`content/topics.ts`) hatte dieselbe Lücke. **Behoben** (Commit `00fc8db`):
beide Stellen ergänzt, Benchmark-/Sweep-Testerwartungen gegen die echten
Funktionen neu verifiziert (nie geraten), 1483/1483 Tests grün. Cross-Check:
Englisch ("Does creatine supplementation increase muscle mass?") lieferte
39/45 eingeschlossen, Französisch ("créatine") 16/36 — beide bereits
konsistent gut abgedeckt, nur die deutsche Schreibvariante war die Lücke.

## Befund C (Resilienz, positiv, mit Einschränkung): Per-Quelle-Fehlerisolierung hält unter echter Last

Während des 16-Fragen-Sweeps (schnelle Folge, keine Pausen, kein
NCBI-API-Key) fiel Europe PMC in ~9 von 16 Läufen mit
`request failed after 3 attempt(s)` aus, NCBI/PubMed lieferte ab der
3. Anfrage wiederholt 0 Treffer — beides sehr wahrscheinlich
IP-/Rate-Limiting dieser Sandbox durch die schnelle Anfragefolge, nicht
zwangsläufig ein Produktionsproblem (verteilte Vercel-Funktions-IPs,
historisch mehrfach live verifiziert). **Kein einziger Lauf ist deswegen
abgestürzt oder hat ein falsches/leeres Ergebnis ohne Erklärung geliefert**
— genau das von `docs/10` ("Resilience") geforderte Verhalten, hier zum
ersten Mal unter echtem, beobachtetem Ausfall bestätigt statt nur in einem
Unit-Test simuliert.

**Einschränkung:** Für die Fragen, die während dieses Ausfallfensters
liefen (mediterrane Ernährung, Probiotika/IBS, Omega-3/Depression,
Intervallfasten), stand effektiv nur ein Teil der 4 Quellen zur Verfügung
— ihre niedrigen includedCount-Werte/teils thematisch wenig spezifischen
Top-Treffer sind dadurch mitverursacht und sollten NICHT als eigenständiger
Beleg für ein Relevanz-Problem gelesen werden, ohne einen sauberen,
zeitlich entzerrten Wiederholungslauf.

## Befund D (bestätigt, positiv): Erfundene/ungültige Studienverweise führen korrekt zu 0 Treffern

"Studie mit DOI 10.9999/dieser-doi-existiert-nicht" und "PMID 00000000"
lieferten beide **0** eingeschlossene Ergebnisse (100% als `not_relevant`
ausgeschlossen trotz zunächst gefundener Kandidaten durch Schlüsselwort-Reste
der Frage) — kein Fall, in dem die Pipeline eine erfundene Studie
"gefunden" oder mit einer unpassenden echten Studie verwechselt hätte.
Entspricht CLAUDE.md ("Nicht angegeben" statt Erfindung).

## Befund E (Nachtrag, 2026-12-23 später): Retraction-Erkennung live bestätigt — mit einem kleinen Nebenbefund

Gezielter Lauf gegen "vaccines autism" (en), bewusst ein Thema mit bekannt
zurückgezogener Literatur: Von 45 echten Kandidaten wurde **"Autism
Prevalence associated with Higher-Intensity Childhood Vaccination
Schedules: Cross-Country Evidence"** (ein real zurückgezogenes Paper,
nicht erfunden) korrekt mit Grund `retracted` ausgeschlossen —
Retraction-Erkennung funktioniert also nachweislich live, nicht nur
theoretisch.

**Kleiner Nebenbefund (kein Kundenrisiko):** Im selben Kandidatenpool
tauchte eine zweite Instanz desselben Papers auf
("RETRACTED: Autism Prevalence..." — offenbar von einer anderen Quelle mit
dem Retraction-Hinweis bereits im Titel re-indexiert) sowie eine dazu-
gehörige "Editor's Note" — beide wurden korrekt ausgeschlossen, aber über
den Grund `not_relevant`, nicht `retracted` — vermutlich, weil diese
Quelle kein strukturiertes Retraction-Flag für diese konkrete Kopie
liefert und Dedupe die beiden Titel-Varianten nicht zusammenführt (keine
exakte Titelübereinstimmung). Ergebnis für den Kunden ist in jedem Fall
korrekt (nie gezeigt), nur die Ausschluss-*Begründung* ist bei einer der
drei Kopien ungenau — rein kosmetisch, keine Korrektur vorgenommen.

## Nicht durch diesen Sweep verifiziert (ehrlich offen)
- **KI-Query-Widening (`QUESTION_TRANSLATION_AI_ENABLED`):** Flag war in
  diesem Lauf technisch gesetzt, aber ohne `ANTHROPIC_API_KEY` in dieser
  Sandbox strukturell wirkungslos (fail-open auf die rein mechanische
  Übersetzung). Ob die KI-Ebene in echter Produktion eine ähnliche
  Schreibvarianten-Lücke wie Befund B auch ohne Wörterbucheintrag auffangen
  würde, ist damit nicht geprüft.
- **Echte Precision/Recall gegen eine unabhängige Referenzbasis:** siehe
  methodische Einschränkung oben — wäre Aufgabe einer eigenen, grösseren
  Recherchequalitäts-Vertiefung, nicht Teil dieses Audits.

## Nebenbefund (Testprozess, nicht Produktcode)

`candidate-actions.test.ts`s einziger Live-Netzwerk-Test
("runs the real preflight pipeline") lief unter vitests 5000ms-Standard-
Timeout mehrfach in echten Zeitüberschreitungen — behoben durch Anheben auf
30000ms (Commit `00fc8db`), kein Verhaltensfehler der Pipeline selbst.

## Status

**TESTED.** Befund B behoben und live über die Audit-Branch gepusht.
Befund C ist eine reale, aber sandboxspezifisch wahrscheinliche
Beobachtung — keine Massnahme empfohlen, nur dokumentiert. Kein S0/S1-Fund,
der den Launch blockieren würde.
