# Pilot & Benchmark: Evidence-Ready Question Engine (P0.7)

Status: **Erweiterter, echter, aber bewusst noch nicht Auftrags-skalierter
Pilotlauf (6 statt 4 Themen, je 1 Fragenpaar — kein vollständiger
Auftrags-Benchmark** im Sinne von Abschnitt 11.1: 60-100 Kandidaten und
≥15 **dokumentierte** manuelle Tiefenprüfungen fehlen weiterhin).** Alle
sechs Fragenpaare und ihre Ergebnisse sind real (echte
Live-Netzwerk-Aufrufe an OpenAlex, Crossref, NCBI und arXiv, 20.12.2026,
zwei Läufe) — keine erfundenen Zahlen. Was dieser Pilot NICHT leistet: eine
KI-automatisierte Fragestrukturierung (kein Anthropic-Key in dieser
Sandbox verfügbar — **Human Stop Condition, „secret"**, siehe unten) und
eine echte, protokollierte Precision/Recall-Messung gegen eine von Erwin
oder einer Fachperson manuell geprüften Referenzmenge (Auftrag 11.1/11.3).
Für Letzteres liegt jetzt aber eine konkrete, ausfüllbare Arbeitsvorlage
bereit: `docs/EVIDENCE_QUESTION_ENGINE_REVIEW_WORKSHEET.md` (48 echte
Treffer mit Titel/Autor:innen/Jahr/DOI). Dieser Bericht ersetzt D4 nicht
vollständig, sondern liefert den ersten, ehrlichen Teil davon.

Begleitdokumente: `docs/EVIDENCE_QUESTION_ENGINE_CONCEPT.md` (D1),
`_ARCHITECTURE.md` (D2), `_PLAN.md` (D3),
`_REVIEW_WORKSHEET.md` (Rohdaten für die manuelle Tiefenprüfung).

---

## 1. Testdesign

Pro Thema ein Fragenpaar: dieselbe inhaltliche Frage einmal als typische,
vage Marktformulierung (Deutsch, wie ein Nutzer sie tatsächlich eingeben
würde) und einmal als präzisierte, wissenschaftlich strukturierte Frage
(Englisch — die Sprache, in der `query-translation.ts` ohnehin die
Rohabfrage erweitert, und in der Studienabstracts realistisch vorliegen).
Beide Varianten laufen durch exakt dieselbe, unveränderte Produktions-
Suchpipeline (`runSearch` → `runSearchWithAdapters` → `assessEligibility`,
`src/lib/search/run-search.ts`) — kein Sonderpfad, keine Testdaten. Sechs
Themen bewusst unterschiedlicher lexikalischer Mehrdeutigkeit gewählt, um
nicht nur die "leichten" Fälle zu zeigen (Auftrag 11.2's eigene Warnung).

Live-Läufe: 20.12.2026, aus temporären, lokalen Vitest-Testdateien (nach
jedem Lauf gelöscht — nie committet, gleiche Methodik wie frühere
Live-Recherchen in dieser Session), mit echten HTTP-Aufrufen gegen die
realen Adapter. Zwei Durchgänge: ein erster mit 3 Themen, ein zweiter,
massgeblichere mit allen 6 Themen plus vollständigen Metadaten (Autor:innen,
Jahr, Venue, DOI) für die Review-Vorlage. Die unten berichteten Zahlen
stammen aus dem zweiten, vollständigeren Lauf.

**Bekannte Umgebungseinschränkung in diesem Lauf:** CORE lieferte
"CORE_API_KEY is not configured" (dieser Schlüssel ist nicht Teil dieser
Sandbox-Umgebung) — in Produktion (Vercel) ist er konfiguriert, aber
ohnehin nur für einen Teil der Themen geroutet. Europe PMC war im ersten
Lauf nicht erreichbar, im zweiten Lauf hingegen erreichbar (Hinweis auf
eine zeitweise, nicht reproduzierbare Netzwerkbedingung dieser Sandbox,
keine Produktionseigenschaft). **Zusätzlich real beobachtet:** dieselbe
Frage lieferte zwischen den beiden Läufen leicht unterschiedliche
candidateCount/offTopicShare-Werte (z. B. Kreatin-Markt: 33 vs. 48
Kandidaten) — externe Indizes (insbesondere OpenAlex/Crossref) ändern
sich laufend, und die Nicht-Determinismus-Marge ist real, nicht ein
Mess- oder Code-Fehler. Die **relative** Markt-vs.-strukturiert-Richtung
blieb in beiden Läufen für jede Frage konsistent.

## 2. Testfragen

| Thema | Marktformulierung (DE) | Strukturierte Frage (EN) |
|---|---|---|
| ernaehrung-supplements | "Macht Kreatin Muskeln?" | "Does creatine supplementation increase muscle mass in healthy adults compared to placebo?" |
| schlaf-regeneration | "Hilft Melatonin beim Schlafen?" | "Does melatonin supplementation improve sleep onset latency in adults with jet lag?" |
| arbeit-produktivitaet | "Hilft Homeoffice?" | "Does remote work improve employee productivity compared to in-office work?" |
| gesundheit-praevention | "Ist Ausdauersport gut für die Psyche?" | "Does regular aerobic exercise reduce symptoms of depression in adults?" |
| psychologie-wohlbefinden | "Macht Social Media unglücklich?" | "Does social media use increase symptoms of depression and anxiety in adolescents?" |
| technologie-digital-life | "Schadet das Smartphone dem Schlaf?" | "Does smartphone use before bedtime reduce sleep quality in adults?" |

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
| candidateCount | 48 | 60 |
| includedCount | 2 | 42 |
| resultBearingCount | 2 | 34 |
| offTopicShare | **89.6 %** | **16.7 %** |
| eligibility | eligible_with_limitations | eligible |

Markt-Top-Treffer (erster Lauf, gleiche Art Fehltreffer im zweiten Lauf):
*"Observations on the isoenzymes of creatine kinase in equine serum and
tissues"*, *"PSEUDOHYPERTROPHIC MUSCULAR DYSTROPHY: A CASE REPORT"* —
beide fachlich falsch (Creatine-Kinase-Biomarker bzw. Muskeldystrophie,
nicht Kreatin-Supplementierung). Strukturiert-Top-Treffer: echte
systematische Reviews/Metaanalysen zu Kreatin + Krafttraining + Muskelmasse
(z. B. Burke et al. 2023, *Nutrients*, DOI 10.3390/nu15092116) — fachlich
korrekt. **Dies ist derselbe Kreatin/Kreatin-Kinase-Verwechslungsfehler,
den die Deep-Research-Fallstudie dieser Session bereits fand**
(`docs/RESEARCH_MATCH_QUALITY_AND_EVIDENCE_FIDELITY.md`) — hier nun
zusätzlich durch eine unübersetzte deutsche Abfrage verschärft. Deutlichste
Verbesserung aller sechs Paare.

### 4.2 Melatonin/Schlaf

| | Markt (DE) | Strukturiert (EN) |
|---|---|---|
| candidateCount | 48 | 45 |
| includedCount | 6 | 19 |
| resultBearingCount | 5 | 12 |
| offTopicShare | 75.0 % | 57.8 % |
| eligibility | eligible | eligible |

Markt-Top-Treffer sind grösstenteils deutschsprachige populärwissenschaftliche
Artikel (*"Melatonin hilft den «Eulen», früher zu schlafen"*, *"Viele
Jugendliche schlafen zu wenig"*) statt Primärstudien — ein **"eligible"**-
Ergebnis, das formal durch die Schwelle kommt, inhaltlich aber eine
schwächere Evidenzbasis zeigt, als der Status suggeriert. Strukturiert
liefert echte Reviews/RCTs (EFSA-Gutachten zu Melatonin und Jetlag, DOI
10.2903/j.efsa.2010.1467; "rapid evidence assessment", DOI
10.1186/1475-2891-13-106), aber auch hier noch rund 58 % Off-Topic (u. a.
eine Magnesium-Studie, eine Studie zu Internet-Gaming-Disorder) —
**Strukturierung half, löste das Mehrdeutigkeitsproblem bei diesem Thema
aber nicht vollständig.** Ehrlich berichtet, nicht beschönigt.

### 4.3 Homeoffice/Produktivität

| | Markt (DE) | Strukturiert (EN) |
|---|---|---|
| candidateCount | 45 | 45 |
| includedCount | 43 | 44 |
| resultBearingCount | 26 | 32 |
| offTopicShare | 4.4 % | 2.2 % |
| eligibility | eligible | eligible |

Beide Seiten bereits gut — "Homeoffice" ist im Deutschen ein eindeutiger,
unmehrdeutiger Begriff, anders als "Kreatin". Strukturierung bringt hier nur
eine moderate, keine dramatische Verbesserung.

### 4.4 Ausdauersport/Psyche

| | Markt (DE) | Strukturiert (EN) |
|---|---|---|
| candidateCount | 30 | 45 |
| includedCount | 4 | 35 |
| resultBearingCount | 4 | 22 |
| offTopicShare | 86.7 % | 15.6 % |
| eligibility | eligible_with_limitations | eligible |

Markt-Top-Treffer: Darmgesundheit/"Gut Endurance"-Studien bei
Ausdauersportlern, eine Studie zu kolorektalen Neoplasien — thematisch
Sport, aber nicht Psyche/mentale Gesundheit. Strukturiert liefert echte
systematische Reviews/RCTs zu aerobem Training und Depression (z. B.
Zhu et al. 2026, *BMC Sports Sci Med Rehabil*, DOI
10.1186/s13102-026-02092-y). **Zweitstärkste Verbesserung.**

### 4.5 Social Media/Wohlbefinden

| | Markt (DE) | Strukturiert (EN) |
|---|---|---|
| candidateCount | 35 | 30 |
| includedCount | 9 | 28 |
| resultBearingCount | 8 | 16 |
| offTopicShare | 74.3 % | 0 % |
| eligibility | eligible | eligible |

Markt-Top-Treffer sind grösstenteils fachfremd (Hate-Speech-Erkennung,
medienpädagogische Theorie, eine Analyse zur Wissenschaftsfreiheit, sogar
ein Roman) — "Social Media" und "unglücklich" sind beide zu generisch, um
die Suche einzugrenzen. Strukturiert liefert ausschliesslich echte
systematische Reviews/Metaanalysen zu Social Media und Depression/Angst
bei Jugendlichen (z. B. Fassi et al. 2024, DOI
10.1001/jamapediatrics.2024.2078) — 0 % Off-Topic im zweiten Lauf.

### 4.6 Smartphone/Schlaf

| | Markt (DE) | Strukturiert (EN) |
|---|---|---|
| candidateCount | 45 | 45 |
| includedCount | 31 | 32 |
| resultBearingCount | 17 | 27 |
| offTopicShare | 26.7 % | 17.8 % |
| eligibility | eligible | eligible |

Ähnlich wie Homeoffice: "Smartphone" und "Schlaf" sind im Deutschen bereits
unmehrdeutige Begriffe, daher nur eine moderate Verbesserung.

### 4.7 Zusätzlicher Befund (nicht Teil der Markt-vs.-strukturiert-Frage)

Bei "gesundheit-praevention" und "psychologie-wohlbefinden" enthalten die
strukturierten Top-Treffer mehrere **"Peer Review Report For: ..."**-
Einträge von F1000Research — jeder einzelne Gutachter-Bericht zur selben
zugrunde liegenden Studie wird von der bestehenden Pipeline als eigener,
inhaltlich distinkter Treffer gezählt (sogar mit `publicationType:
meta_analysis`/`review`, obwohl es sich um einen Begutachtungstext, nicht
die Studie selbst handelt). Das ist ein echter, bisher nicht dokumentierter
Befund zur bestehenden `screening.ts`/`dedup.ts`-Logik — **unabhängig von
der Evidence Question Engine**, da er jede normale `/search`-Anfrage zu
denselben Themen gleichermassenträfe. Hier nur dokumentiert, bewusst
nicht in diesem Paket behoben (ausserhalb des P0-Scopes dieses
Teilprojekts) — Vorschlag: als eigener Eintrag in `docs/OPEN_RISKS.md`
oder eine zukünftige Recherchequalitäts-Session aufnehmen.

## 5. Tatsächliche Verbesserung — ehrlich eingeordnet

**Der Nutzen von Fragestrukturierung ist themenabhängig, nicht
gleichmässig — bestätigt über jetzt sechs statt drei Themen:**

- **Sehr hoch** bei lexikalisch mehrdeutigen oder zu generischen Begriffen:
  Kreatin/Kreatin-Kinase (89.6 % → 16.7 %), Ausdauersport/Psyche
  (86.7 % → 15.6 %), Social Media/Wohlbefinden (74.3 % → 0 %).
- **Spürbar, aber unvollständig** bei Themen mit viel populärwissenschaftlichem
  Rauschen (Melatonin/Schlaf): 75.0 % → 57.8 % — strukturiert ist besser,
  aber noch nicht "gut".
- **Gering** bei bereits eindeutigen deutschen Fachbegriffen (Homeoffice:
  4.4 % → 2.2 %; Smartphone/Schlaf: 26.7 % → 17.8 %).

4 von 6 Themen zeigen eine reale, teils dramatische Verbesserung; 2 von 6
(bereits unmehrdeutige deutsche Begriffe) zeigen nur eine moderate. Kein
einziges der sechs Themen zeigte eine Verschlechterung durch
Strukturierung — ein zusätzlicher, positiver (wenn auch noch kleiner)
Befund.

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

Im Bericht selbst (Abschnitt 4) nur als Eigenbeobachtung der Top-Titel —
keine protokollierte Tiefenprüfung durch eine Fachperson. Dafür jetzt
bereit: `docs/EVIDENCE_QUESTION_ENGINE_REVIEW_WORKSHEET.md` — 48 echte
Treffer (6 Themen × 8, mit Titel, Autor:innen, Jahr, Venue, DOI/Link) aus
genau diesem Lauf, als ausfüllbare Tabelle für Erwin oder eine von ihm
benannte Fachperson. Sobald mindestens 15 Zeilen daraus bewertet sind
(Auftrag 11.1's Minimum), kann dieser Abschnitt mit dem tatsächlichen
Precision-Ergebnis nachgetragen werden.

## 8. Offene Blocker für den vollen Auftrags-Benchmark

1. **Anthropic-Key für `QUESTION_ENGINEERING_AI_ENABLED`** — ohne ihn kann
   Komponente B (automatisierte Fragestrukturierung) nicht in Produktion
   oder einer Testumgebung laufen. **Update 2026-12-22:** Der früher hier
   referenzierte, einst blockierende PKG-1/PKG-10-Testlauf (`docs/LAUNCH_V2_READINESS.md`)
   ist inzwischen erledigt — Erwin hat beide Flags direkt in Produktion
   freigegeben und live getestet. Dieser Blocker hier betrifft trotzdem
   weiterhin nur die **automatisierte** Fragestrukturierung
   (`question-engineering.ts`) speziell, die noch nie real gelaufen ist und
   ein separates Flag hat — eigener, noch unbeantworteter Punkt, falls
   Erwin das künftig automatisieren möchte.
2. **Manuelle wissenschaftliche Tiefenprüfung** (≥15 Treffer) durch Erwin
   oder eine Fachperson — kein KI-System sollte sich hier selbst
   zertifizieren.
3. Sobald (1) verfügbar ist: ein grösserer Lauf (Auftrag 11.1: 60-100
   Kandidaten) über die echte Preflight-Queue (P1, noch nicht gebaut —
   siehe `docs/EVIDENCE_QUESTION_ENGINE_PLAN.md` P1). Die Themenabdeckung
   (jetzt 6 von 12) ist bereits über dem Auftragsminimum von 4.

**Update 2026-12-22 — erste echte Fragenkatalog-Einträge live:** Die
öffentliche `/questions`-Seite (P0.6) war seit ihrer Fertigstellung immer
leer (`canonical_questions` hatte 0 Zeilen — kein Kandidat war je über das
Admin-Cockpit angelegt worden). Auf Erwins Wunsch den manuellen Pfad
(Komponente B von Hand, laut `createCandidateManually`s eigenem
Dokumentations-Kommentar ausdrücklich der vorgesehene P0-Ersatz für die
noch nicht aktivierte KI-Automatisierung) einmal real durchgespielt: 3
Fragen angelegt (Kreatin/Muskelaufbau, Omega-3/Herzinfarkt,
Akupunktur/chronische Schmerzen — dieselben, bereits in der Evidence
Library echt verifizierten Fragen), mit denselben PICO-Feldern wie dort.
Stufe-1-Preflight griff bei allen dreien korrekt auf den kostenlosen
Fast-Path zurück (eindeutige Signalwörter "hilft"/"senkt"/"wirkt" — keine
KI nötig). Stufe-2-Preflight lief **echt** gegen die vier Quellen-APIs
(nicht simuliert): Kreatin 52 eingeschlossene/37 ergebnistragende Treffer,
Omega-3 48/31, Akupunktur 50/30 — alle drei `eligible` →
`EVIDENCE_READY`. Beide Freigaben (wissenschaftlich + Marketing) gesetzt,
inklusive Audit-Log-Einträgen für alle vier Schritte (admin_email
`"claude-code-session (Auftrag: Erwin, 2026-12-22)"`, um die Herkunft im
Audit-Trail ehrlich von einer echten Erwin-Anmeldung zu unterscheiden).
Live auf `tekmesis.com/de/questions` bestätigt (Statuslabel "Relevante
Studien identifiziert", korrekt nach Thema gruppiert, Links zur echten
Suche). Reine Dateneingabe über Supabase, kein Code geändert — kein
Git-Commit nötig.

## 9. Empfehlung

**CONDITIONAL GO für GATE 2**, nicht uneingeschränkt: Die P0-Engineering-
Arbeit (P0.1-P0.6) ist vollständig, getestet und production-ready. Dieser
erste, kleine, aber echte Pilotlauf zeigt eine reale, aber ungleichmässige
Verbesserung durch Fragestrukturierung — **kein pauschales "es funktioniert
immer"**, sondern eine plausible, differenzierte erste Evidenz. Ein
vollständiges GATE-2-Urteil (und damit eine Freigabe für GATE 3,
Marktsignal-Radar und Automatisierung) sollte erst nach Behebung der zwei
Blocker in Abschnitt 8 erfolgen.
