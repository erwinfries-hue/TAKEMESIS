# Pilot & Benchmark: Evidence-Ready Question Engine (P0.7)

Status: **Erster, echter, aber bewusst kleiner Pilotlauf — kein
vollständiger Auftrags-Benchmark (Abschnitt 11.1: 4 Themen, 60-100
Kandidaten, ≥15 manuelle Tiefenprüfungen).** Diese drei Fragenpaare und
ihre Ergebnisse sind real (echte Live-Netzwerk-Aufrufe an OpenAlex,
Crossref und NCBI, 20.12.2026) — keine erfundenen Zahlen. Was dieser Pilot
NICHT leistet: eine KI-automatisierte Fragestrukturierung (kein
Anthropic-Key in dieser Sandbox verfügbar — **Human Stop Condition,
„secret"**, siehe unten) und eine echte Precision/Recall-Messung gegen eine
von Erwin oder einer Fachperson manuell geprüften Referenzmenge (Auftrag
11.1/11.3). Dieser Bericht ersetzt D4 nicht vollständig, sondern liefert
den ersten, ehrlichen Teil davon.

Begleitdokumente: `docs/EVIDENCE_QUESTION_ENGINE_CONCEPT.md` (D1),
`_ARCHITECTURE.md` (D2), `_PLAN.md` (D3).

---

## 1. Testdesign

Pro Thema ein Fragenpaar: dieselbe inhaltliche Frage einmal als typische,
vage Marktformulierung (Deutsch, wie ein Nutzer sie tatsächlich eingeben
würde) und einmal als präzisierte, wissenschaftlich strukturierte Frage
(Englisch — die Sprache, in der `query-translation.ts` ohnehin die
Rohabfrage erweitert, und in der Studienabstracts realistisch vorliegen).
Beide Varianten laufen durch exakt dieselbe, unveränderte Produktions-
Suchpipeline (`runSearch` → `runSearchWithAdapters` → `assessEligibility`,
`src/lib/search/run-search.ts`) — kein Sonderpfad, keine Testdaten. Drei
Themen bewusst unterschiedlicher lexikalischer Mehrdeutigkeit gewählt, um
nicht nur die "leichten" Fälle zu zeigen (Auftrag 11.2's eigene Warnung).

Live-Lauf: 20.12.2026, aus einer temporären, lokalen Vitest-Testdatei
(`src/lib/questions/tmp-pilot-live.test.ts`, nach dem Lauf gelöscht — nie
committet, gleiche Methodik wie frühere Live-Recherchen in dieser
Session), mit echten HTTP-Aufrufen gegen die realen Adapter.

**Bekannte Umgebungseinschränkung in diesem Lauf:** Europe PMC war von
dieser Sandbox aus nicht erreichbar ("request failed after 3 attempt(s)"
bei allen 6 Suchen) — ein Netzwerk-/Sandbox-Limit dieser Session, keine
echte Produktionseigenschaft. CORE lieferte "CORE_API_KEY is not
configured" (dieser Schlüssel ist nicht Teil dieser Sandbox-Umgebung). In
Produktion (Vercel) sind beide Quellen konfiguriert und erreichbar — die
hier gemessenen Zahlen sind also eher ein Partial- als ein
Vollständigkeits-Befund, aber die **relative** Markt-vs.-strukturiert-
Differenz pro Frage bleibt aussagekräftig, da beide Seiten eines Paares
unter denselben Einschränkungen liefen.

## 2. Testfragen

| Thema | Marktformulierung (DE) | Strukturierte Frage (EN) |
|---|---|---|
| ernaehrung-supplements | "Macht Kreatin Muskeln?" | "Does creatine supplementation increase muscle mass in healthy adults compared to placebo?" |
| schlaf-regeneration | "Hilft Melatonin beim Schlafen?" | "Does melatonin supplementation improve sleep onset latency in adults with jet lag?" |
| arbeit-produktivitaet | "Hilft Homeoffice?" | "Does remote work improve employee productivity compared to in-office work?" |

## 3. Wissenschaftliche Qualitätskriterien (gemessen)

Direkt aus `SearchRunResult`/`EligibilityAssessment` ableitbar, ohne
manuelle Prüfung nötig:

- **candidateCount** — Rohtreffer vor Screening/Dedup.
- **includedCount** / **resultBearingCount** — nach Eligibility-Prüfung.
- **offTopicShare** — Anteil aller Kandidaten, die als `not_relevant` oder
  `animal_production_context` ausgeschlossen wurden (`pilot-benchmark.ts`,
  neu gebaut in diesem Paket).
- **eligibility** — `eligible` / `eligible_with_limitations` / `not_eligible`.

**Nicht gemessen in diesem Pilot** (Auftrag 11.3, braucht menschliche
Fachprüfung): Recall relevanter Studien gegen eine geprüfte Referenzmenge,
Precision im engeren Sinn (Anteil der *eingeschlossenen* Treffer, die
tatsächlich fachlich korrekt sind — näherungsweise über die unten gezeigten
Titel-Stichproben eingeschätzt, aber das ist eine Eigenbeobachtung, kein
Ersatz für die im Auftrag 11.1 geforderten ≥15 manuellen
Tiefenprüfungen).

## 4. Ergebnisse

### 4.1 Kreatin/Muskelaufbau

| | Markt (DE) | Strukturiert (EN) |
|---|---|---|
| candidateCount | 33 | 45 |
| includedCount | 2 | 36 |
| resultBearingCount | 2 | 28 |
| offTopicShare | **93.9 %** | **4.4 %** |
| eligibility | eligible_with_limitations | eligible |

Markt-Top-Treffer: *"Observations on the isoenzymes of creatine kinase in
equine serum and tissues"*, *"PSEUDOHYPERTROPHIC MUSCULAR DYSTROPHY: A CASE
REPORT"* — beide fachlich falsch (Creatine-Kinase-Biomarker bzw.
Muskeldystrophie, nicht Kreatin-Supplementierung). Strukturiert-Top-Treffer:
systematische Reviews/Metaanalysen zu Kreatin + Krafttraining + Muskelmasse
— fachlich korrekt. **Dies ist derselbe Kreatin/Kreatin-Kinase-
Verwechslungsfehler, den die Deep-Research-Fallstudie dieser Session bereits
fand** (`docs/RESEARCH_MATCH_QUALITY_AND_EVIDENCE_FIDELITY.md`) — hier nun
zusätzlich durch eine unübersetzte deutsche Abfrage verschärft. Deutlichste
Verbesserung aller drei Paare.

### 4.2 Melatonin/Schlaf

| | Markt (DE) | Strukturiert (EN) |
|---|---|---|
| candidateCount | 33 | 30 |
| includedCount | 6 | 15 |
| resultBearingCount | 5 | 8 |
| offTopicShare | 75.8 % | 50.0 % |
| eligibility | eligible | eligible |

Markt-Top-Treffer sind grösstenteils deutschsprachige populärwissenschaftliche
Artikel (*"Melatonin hilft den «Eulen», früher zu schlafen"*, *"Viele
Jugendliche schlafen zu wenig"*) statt Primärstudien — ein **"eligible"**-
Ergebnis, das formal durch die Schwelle kommt, inhaltlich aber eine
schwächere Evidenzbasis zeigt, als der Status suggeriert. Strukturiert
liefert echte Reviews/RCTs (EFSA-Gutachten zu Melatonin und Jetlag, "rapid
evidence assessment"), aber auch hier noch 50 % Off-Topic (u. a. eine
Magnesium-Studie, eine Atopische-Dermatitis-Studie) — **Strukturierung
half, löste das Mehrdeutigkeitsproblem bei diesem Thema aber nicht
vollständig.** Ehrlich berichtet, nicht beschönigt.

### 4.3 Homeoffice/Produktivität

| | Markt (DE) | Strukturiert (EN) |
|---|---|---|
| candidateCount | 30 | 30 |
| includedCount | 28 | 30 |
| resultBearingCount | 13 | 20 |
| offTopicShare | 6.7 % | 0 % |
| eligibility | eligible | eligible |

Beide Seiten bereits gut — "Homeoffice" ist im Deutschen ein eindeutiger,
unmehrdeutiger Begriff, anders als "Kreatin". Strukturierung bringt hier nur
eine moderate, keine dramatische Verbesserung.

## 5. Tatsächliche Verbesserung — ehrlich eingeordnet

**Der Nutzen von Fragestrukturierung ist themenabhängig, nicht
gleichmässig:**

- **Sehr hoch** bei lexikalisch mehrdeutigen Fachbegriffen (Kreatin ↔
  Kreatin-Kinase): offTopicShare 93.9 % → 4.4 %.
- **Spürbar, aber unvollständig** bei Themen mit viel populärwissenschaftlichem
  Rauschen (Melatonin/Schlaf): 75.8 % → 50.0 % — strukturiert ist besser,
  aber noch nicht "gut".
- **Gering** bei bereits eindeutigen deutschen Fachbegriffen (Homeoffice):
  6.7 % → 0 %.

Das deckt sich mit der Kernempfehlung aus
`docs/RESEARCH_MATCH_QUALITY_AND_EVIDENCE_FIDELITY.md` (konzeptbasierte statt
wortwörtliche Übersetzung, Cross-Encoder-Reranking als stärkster einzelner
Hebel) — die Evidence-Ready Question Engine allein ist **kein Ersatz** für
diese Recherchequalitäts-Arbeit, sondern eine komplementäre Massnahme:
sie hilft am meisten dort, wo die zugrunde liegende Mehrdeutigkeit gross
ist, und am wenigsten dort, wo sie es ohnehin nicht ist.

## 6. Kosten

Alle drei Quellen in diesem Lauf (OpenAlex, Crossref, NCBI/PubMed) sind
schlüssellos bzw. nur mit einer E-Mail-Adresse nutzbar — **Stufe-2-Preflight
ist für den Grossteil der Themen praktisch kostenlos** (reine
Rechenzeit/API-Calls, kein Pay-per-Call), wie in D1 §1 angenommen. Einzige
Ausnahme: CORE (30-Tage-Trial-Schlüssel, siehe
`docs/LAUNCH_V2_READINESS.md`) — hier in diesem Lauf nicht verfügbar, in
Produktion aber nur für ausgewählte Themen geroutet (`registry.ts`), also
ohnehin nicht bei jedem Preflight-Lauf involviert.

Kosten für Komponente B (KI-Fragestrukturierung) konnten in diesem Pilot
**nicht gemessen werden** — kein Anthropic-Key in dieser Sandbox (Human
Stop Condition "secret", `docs/CLAUDE.md`). Die drei "strukturierten"
Fragen in diesem Pilot wurden von Hand (nicht KI-gestützt) formuliert,
genau nach dem Muster der Auftrags-eigenen Beispiele in Abschnitt 6.B3 —
explizit als Methodik-Lücke markiert, nicht verschwiegen.

## 7. Manuelle Stichprobenprüfung

In diesem Pilot nur als Nebenprodukt der Top-Titel-Durchsicht oben
(Abschnitt 4) — keine systematische, dokumentierte Tiefenprüfung von ≥15
Treffern durch eine Fachperson, wie Auftrag 11.1 für den vollen Pilot
verlangt. Empfehlung: sobald echte `canonical_questions`-Kandidaten über
die Pipeline laufen (braucht den Anthropic-Key, siehe unten), sollte Erwin
oder eine von ihm benannte Fachperson mindestens 15 Treffer stichprobenartig
gegenprüfen, bevor GATE 2 als bestanden gilt.

## 8. Offene Blocker für den vollen Auftrags-Benchmark

1. **Anthropic-Key für `QUESTION_ENGINEERING_AI_ENABLED`** — ohne ihn kann
   Komponente B (automatisierte Fragestrukturierung) nicht in Produktion
   oder einer Testumgebung laufen; derselbe Blocker wie beim längst
   offenen PKG-1/PKG-10-Testlauf (siehe `docs/LAUNCH_V2_READINESS.md`
   Abschnitt 8, "Hoch"-Priorität).
2. **Manuelle wissenschaftliche Tiefenprüfung** (≥15 Treffer) durch Erwin
   oder eine Fachperson — kein KI-System sollte sich hier selbst
   zertifizieren.
3. Sobald (1) verfügbar ist: ein grösserer Lauf (Auftrag 11.1: 60-100
   Kandidaten, 4 Themen) über die echte Preflight-Queue (P1, noch nicht
   gebaut — siehe `docs/EVIDENCE_QUESTION_ENGINE_PLAN.md` P1).

## 9. Empfehlung

**CONDITIONAL GO für GATE 2**, nicht uneingeschränkt: Die P0-Engineering-
Arbeit (P0.1-P0.6) ist vollständig, getestet und production-ready. Dieser
erste, kleine, aber echte Pilotlauf zeigt eine reale, aber ungleichmässige
Verbesserung durch Fragestrukturierung — **kein pauschales "es funktioniert
immer"**, sondern eine plausible, differenzierte erste Evidenz. Ein
vollständiges GATE-2-Urteil (und damit eine Freigabe für GATE 3,
Marktsignal-Radar und Automatisierung) sollte erst nach Behebung der zwei
Blocker in Abschnitt 8 erfolgen.
