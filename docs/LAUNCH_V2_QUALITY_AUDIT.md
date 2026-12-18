# LAUNCH V2.0 — Umfassendes Qualitäts-Audit

**Datum:** 2026-12-18
**Auftrag:** Erwin, im laufenden LAUNCH-V2.0-Projekt: "umfassende Qualitätsaudits machen, Reviews fahren und prüfen, wie die Qualität des Reports, die Benutzerführung, die Frageeingabe […] optimiert werden kann, dass möglichst auch Evidenz geschaffen werden kann." Ergänzt um Erwins expliziten Zusatzhinweis: ob eine bessere Steuerung/Rückfrage bei der Frageeingabe ("wenn die Frage schlecht gestellt ist, findet man auch keine wissenschaftliche Evidenz") zu mehr Evidenz führen könnte, und ob die auf `/de/methodology` versprochene "Frage präzisieren"-Stufe das tatsächlich leistet.
**Art:** Reiner Code-Review/Audit, keine Implementierung. Statische Analyse — kein Zugriff auf echte KI-Läufe oder Live-Traffic (das läuft parallel in der isolierten PKG-1/PKG-10-Sandbox-Session). Keine der hier genannten Beobachtungen schlägt vor, die Evidence-Integrity-Schwellenwerte aus `CLAUDE.md` abzusenken — alle Vorschläge zielen darauf, echte, bereits vorhandene Evidenz nicht mehr fälschlich durchs Raster fallen zu lassen.

---

## Executive Summary — 5 wichtigste Erkenntnisse

1. **Bestätigter Kernbefund zu Erwins Zusatzfrage: Die auf `/de/methodology` versprochene "Frage präzisieren"-Stufe ("TEKMESIS schlägt eine recherchierbare Formulierung vor, die du bestätigst oder anpasst") existiert im echten Ablauf so nicht.** Die tatsächliche Komponente (`QuestionClarification`) lässt nur Thema und Studienfilter wählen — die Frage selbst wird unverändert als verstecktes Feld durchgereicht, nie dem Nutzer zur Ansicht oder Korrektur vorgelegt. Es gibt bereits einen dokumentierten echten Vorfall (ein Beta-Tester, drei Fragen in Folge ohne Report), der exakt auf diese Lücke zurückgeht.
2. **Beide im Juli 2026 dokumentierten kritischen Researchability-Bugs sind tatsächlich behoben** — im aktuellen Code verifiziert (nicht nur in der Doku behauptet): die STOPWORDS-Drift ist durch einen gemeinsamen Satz geschlossen, `herz`/`kreislauf`/`ausdauersport` stehen im Wörterbuch.
3. **Grösster verbleibender struktureller Hebel für "mehr Fragen bekommen einen Report": keine Synonym-Toleranz in der Relevanzprüfung.** Bei Fragen mit nur 1-2 Konzepten (sehr häufig) muss jedes Wort exakt im Abstract erscheinen — ein Treffer mit Synonym/Fachbegriffs-Variante fällt durch, direkt gegen den 5-Studien-Schwellenwert.
4. **Die Domain-Klassifikation (rein Begriffshäufigkeit gegen die eigene, kleine Beispielfragen-Sammlung) kann legitime Fragen falsch zuordnen** — mit direkter Evidenz-Konsequenz, da eine falsche Themenzuordnung oft eine kleinere Quellenauswahl bedeutet (2 statt 4 Quellen).
5. **Bereits von TEKMESIS selbst dokumentiert** (`docs/OPEN_RISKS.md` #5), **aber noch nicht angegangen:** 3 Themenbereiche nutzen strukturell nur 2 von 5 verfügbaren Quellen.

---

## 1. Frageeingabe & "Evidenz schaffen" (Researchability)

### 1.1 Verifiziert: die beiden Juli-2026-Bugs sind wirklich behoben

- **STOPWORDS-Drift** (`OPEN_RISKS.md` #2): `src/lib/search/query-translation.ts:27-34` — `STOPWORDS_DE` spreadet jetzt explizit `...RELEVANCE_STOPWORDS` aus `relevance.ts` hinein, mit Kommentar zum historischen Bug. Dasselbe für EN/FR (Zeilen 36-41, 50-71). Die beiden Dateien können nicht mehr auseinanderdriften.
- **Deutsche Komposita** (`OPEN_RISKS.md` #2/#6/#19): `src/lib/search/de-en-dictionary.ts:124-144` — `herz`, `kreislauf`, `herzkreislaufsystem`, `kreislaufsystem`, `ausdauersport`, `ausdauertraining` sind direkt im Wörterbuch. Zusätzlich gibt es seit diesem Fund einen generischen Mechanismus: `splitCompound()` (`query-translation.ts:141-164`) zerlegt ein unbekanntes Kompositum an jeder möglichen Stelle (inkl. deutscher Fugenelemente) und akzeptiert die Zerlegung nur, wenn *beide* Teile bereits unabhängig im Wörterbuch stehen — bewusst rein mechanisch, nie eine geratene Übersetzung eines Fragments (vermeidet die Art Fehler, die beim KI-Fallback für Französisch am 2026-07-29 live auftrat: "stabiler" → "stable" im falschen Sinn).

**Einschätzung:** Guter, durchdachter Fix mit echtem Sicherheitsnetz (mechanische statt semantische Zerlegung). Kein weiterer Handlungsbedarf hier.

### 1.2 Neu, höchster technischer Impact: keine Synonym-/Fachbegriffs-Toleranz in der Relevanzprüfung

`src/lib/search/relevance.ts:155-166` (`wordsMatch`) erkennt nur exakte Übereinstimmung plus triviale Pluralformen (-s, -es, -y→ies). `meetsRelevanceThreshold()` (Zeilen 195-214) verlangt für Fragen mit **1-2 Konzepten** (die häufigsten Alltagsfragen: "Hilft X gegen Y?") eine **100%-UND-Verknüpfung** — jedes Wort jedes Konzepts muss im Titel+Abstract der Studie vorkommen.

**Konkrete Konsequenz:** Eine real existierende, inhaltlich passende Studie, die z. B. "hypertrophy" statt "muscle growth", "cardiovascular" statt "heart", britische statt amerikanische Schreibweise, oder einen etablierten Fachterminus statt der wörtlichen Übersetzung verwendet, besteht die Prüfung nicht. Das wirkt direkt auf `resultBearingCount` gegen den harten Schwellenwert `ELIGIBLE_MIN_RESULT_BEARING_STUDIES = 5` (`eligibility.ts:58`).

**Kein Vorschlag, die Schwelle zu senken** — die Studie wird nicht gefunden, nicht als "zu schwach" bewertet. Eine begrenzte, kuratierte Synonym-Tabelle für häufige wissenschaftliche Fachbegriffs-Paare (gleiche Struktur wie das bestehende Wörterbuch, kein KI-Rate-Risiko) würde echte, bereits vorhandene Evidenz sichtbar machen.

### 1.3 Neu, hoher Impact: Domain-Klassifikation mit direkter Evidenz-Konsequenz

`src/lib/classification/domain.ts:77-91` (`buildIndex`) baut den Vokabelindex je Thema ausschliesslich aus dessen eigenem Namen, Beschreibung und den kuratierten Beispielfragen (`src/content/topics.ts`) — eine kleine, statische Textbasis. `classifyDomain()` gibt bei keiner Begriffsüberlappung ein leeres Array zurück (→ manueller Themen-Picker, zusätzliche Reibung), und bei schwacher Überlappung ggf. das falsche Thema.

**Warum das Evidenz kostet, nicht nur UX-Reibung ist:** `src/lib/source-adapters/registry.ts:25-39` routet pro Thema fest zu unterschiedlich grossen Quellen-Sets — `BIOMEDICAL_ROUTE` (4 Quellen) vs. `BROAD_ROUTE` (nur 2: OpenAlex, Crossref). Eine gesundheitsnahe Frage, die fälschlich einem `BROAD_ROUTE`-Thema zugeordnet wird, bekommt strukturell weniger Quellen durchsucht — unabhängig von der Qualität der Frage selbst. Bereits abstrakt als Risiko in `docs/OPEN_RISKS.md` #10 festgehalten; diese Prüfung bestätigt den Mechanismus konkret und zeigt die direkte Evidenz-Konsequenz.

### 1.4 Bereits bekannt, aber noch nicht angegangen: strukturell schwächere Quellenabdeckung in 3 Themen

`docs/OPEN_RISKS.md` #5: Konsum & Kaufentscheidungen, Umwelt/Nachhaltigkeit, Beziehungen & Kommunikation laufen über `BROAD_ROUTE` (`registry.ts:28`) — nur 2 von 5 Quellen. Verifiziert im aktuellen Code: unverändert seit der Dokumentation. Erwins Wunsch "möglichst auch Evidenz geschaffen werden kann" spricht dafür, das von "Beobachten während der Beta" zu einer aktiven Prüfung vorzuziehen — z. B. ob Europe PMC (deckt auch psychologische/sozialwissenschaftliche Public-Health-Literatur ab) für "Beziehungen & Kommunikation" sinnvoll ergänzt werden könnte.

### 1.5 Mittlerer Impact: "Nicht genug Evidenz" gibt echten Nutzern keine spezifische Diagnose

`src/app/search/page.tsx:328` führt bei `not_eligible` zu `NotEligibleNotice`. Der angezeigte Text ist für *jeden* Fehlschlag identisch (`de.json:530,532`): "Wir haben zu wenige vergleichbare, aussagekräftige Studien gefunden … Versuche, deine Frage konkreter oder anders zu formulieren." Das System berechnet aber bereits eine echte Diagnose — `searchResult.excludedByReason`/`candidateCount` (nur im Admin-Debug-Panel sichtbar, `src/app/admin/report-preview/page.tsx:188-195`) unterscheidet "23 gefunden, alle thematisch nicht passend" von "nur 2 Rohtreffer insgesamt". Diese Fälle bräuchten unterschiedliche nächste Schritte, bekommen aber denselben Satz. Die Daten existieren bereits; es fehlt nur die Verdrahtung plus 2-3 neue Textvarianten.

### 1.6 Fragepräzisierung als Hebel für mehr Evidenz (Erwins Zusatzfrage)

**Zentrale Frage:** Leistet die auf `/de/methodology` beworbene Stufe "Frage präzisieren" ("TEKMESIS schlägt eine recherchierbare Formulierung vor, die du bestätigst oder anpasst", `de.json:230-231`) tatsächlich das, was sie verspricht?

**Befund: Nein — echte Lücke zwischen Versprechen und Verhalten, verifiziert im Code.**

- `src/components/question-clarification.tsx` (die tatsächliche "Frage präzisieren"-Komponente nach Absenden einer Frage) enthält **keine** Umformulierung der Frage. Sie zeigt ausschliesslich: (a) eine Themen-Auswahl (Checkboxen, vorbelegt mit dem Top-Klassifikationstreffer) und (b) Studienfilter (Alter, Studientyp, Region). Die Originalfrage wird unverändert als verstecktes Feld durchgereicht (`<input type="hidden" name="q" value={question} />`, Zeile 74) — der Nutzer sieht sie nie in einer "recherchierbaren" Form, kann sie an dieser Stelle auch nicht anpassen.
- Die eigentliche technische Übersetzung (`buildSearchQuery()` in `query-translation.ts`, die Stoppwörter entfernt und Begriffe ins Englische übersetzt) läuft vollständig unsichtbar im Hintergrund, erst beim eigentlichen Suchlauf — nicht als Vorschlag, den der Nutzer bestätigen oder korrigieren könnte. Bestätigt durch Code-Suche: `buildSearchQuery`/die übersetzte Anfrage wird an keiner Stelle des normalen Nutzerflusses gerendert; selbst `interpretedQuestion` im finalen Report (`premium-report.ts:30`) bleibt für den Standard-Fragefluss immer `null` (`search/page.tsx:370`: nur für den Claim-Auditor-Fluss gesetzt).
- **Es existiert bereits ein echter, dokumentierter Vorfall genau dieser Art:** `docs/OPEN_RISKS.md` #33 (RESOLVED 2026-08-04) — ein echter Beta-Tester hatte drei Fragen in Folge ohne Report, zurückgeführt auf genau die Kombination aus Übersetzungslücken, strenger Relevanzschwelle bei kurzen Fragen, schwächerer Quellenabdeckung in bestimmten Themen und möglicher Fehlklassifikation. Die damalige Reaktion (siehe unten) war bewusst UI-seitig, nicht an der eigentlichen Präzisierungs-Lücke.

**Was bereits existiert (und wie weit es trägt):**
- `QuestionPhrasingTips` (`src/components/question-phrasing-tips.tsx`): 4 generische Tipps ("sei konkret", "formuliere als Wirkungsfrage", "nutze einfache statt Fachbegriffe", "Beispielfragen sind bereits geprüft") — aber **standardmässig eingeklappt** (`<details>`, nicht offen), unterhalb des Eingabefelds. Ein Nutzer, der gerade das "drei Fragen ohne Treffer"-Problem erlebt, muss selbst wissen, dass dort Hilfe versteckt ist. Bemerkenswert: Tipp 3 ("nutze einfache Begriffe statt Fachjargon") ist faktisch eine Nutzer-seitige Umgehung der in 1.2 gefundenen fehlenden Synonym-Toleranz, nicht deren Behebung.
- Eine Live-Vorschau während der Eingabe (`own-question-form.tsx:68-86`, `topDomainCandidates`) zeigt dem Nutzer in Echtzeit, welches Thema seine Frage vermutlich trifft — aber **nichts** zur eigentlichen Wortwahl oder Erfolgswahrscheinlichkeit der Formulierung selbst.
- `NotEligibleNotice` zeigt nach einem Fehlschlag bis zu 3 bereits geprüfte, funktionierende Beispielfragen desselben Themas (reaktiv, erst nach dem "verlorenen" Versuch).

**Einschätzung:** Die vorhandenen Bausteine (Tipps, Live-Themenvorschau, nachträgliche Beispielfragen) sind sinnvoll, aber alle *reaktiv oder beiläufig* — keiner davon ist die auf der Methodik-Seite beschriebene aktive, bestätigungspflichtige Präzisierungsstufe. Das ist keine reine Formsache: Eine echte "Zeig mir, wonach wir eigentlich suchen werden, und lass mich das vor dem Suchlauf anpassen"-Stufe würde Nutzer genau an der Stelle abholen, wo die in 1.2/1.3 gefundenen technischen Grenzen (fehlende Synonyme, mögliche Fehlklassifikation) sonst unsichtbar zuschlagen — und zwar *bevor* ein Suchlauf verbraucht wird, nicht erst danach.

**Konkrete, machbare Vorschläge (keine Verwässerung der Evidence-Schwelle):**
1. **Niedrigster Aufwand:** `QuestionPhrasingTips` standardmässig **aufgeklappt** zeigen statt eingeklappt, zumindest beim ersten Besuch (z. B. via `localStorage`-Flag) — macht vorhandene, bereits gute Hilfe sichtbar, statt sie zu verstecken.
2. **Niedrig-mittlerer Aufwand:** Die bereits berechnete übersetzte Suchanfrage (`buildSearchQuery`-Ergebnis) auf der `QuestionClarification`-Seite zusätzlich zur Themenauswahl als Klartext anzeigen ("Wir suchen nach: …"), rein informativ, ohne Bearbeitungspflicht — würde das Methodik-Versprechen zumindest in der Transparenz einlösen, ohne eine neue Bearbeitungs-UI zu brauchen.
3. **Mittlerer Aufwand, grösster Hebel:** Eine echte Vorab-Schätzung der Erfolgsaussicht VOR dem vollen Suchlauf — z. B. ein schneller, günstiger OpenAlex-Zähltreffer-Check mit der übersetzten Anfrage, der dem Nutzer auf der Präzisierungsseite anzeigt "ca. X mögliche Treffer gefunden" oder "sehr wenige Treffer — Formulierung anpassen?", bevor die volle, teurere Pipeline (inkl. KI-Calls) läuft. Das wäre die tatsächliche Umsetzung des Methodik-Versprechens und würde Nutzer aktiv zu einer erfolgreicheren Formulierung führen, statt sie erst nach einem vollständigen Fehlschlag zu informieren.

---

## 2. Report-Qualität

Die Datenstruktur (`src/lib/reports/premium-report.ts:28-63`, `PremiumReportData`) ist sauber: jedes Feld, das KI-Extraktion braucht, ist explizit nullable mit Kommentar "never fabricated", konsistent mit den Evidence-Integrity-Regeln. Die 6-Abschnitt-Struktur selbst wurde in einem früheren Review dieser Session bereits visuell geprüft (nicht erneut aufgeführt).

Eine tiefere inhaltliche Bewertung der tatsächlichen KI-Textqualität ist mit echten, variierenden Testfragen aussagekräftiger als mit synthetischen Beispielen — das deckt sich bewusst mit der parallel laufenden, isolierten PKG-1/PKG-10-Sandbox-Testsession und wird dort geprüft, nicht hier dupliziert.

**Eine strukturelle Beobachtung, unabhängig von KI-Qualität:** `PremiumStudyProfile` (`premium-report.ts:77-91`) trägt pro Studie 6 separate nullable Freitextfelder — bei Studien mit `dataCompleteness: "metadata_only"` (kein Abstract) bleiben diese zwangsläufig alle null. Korrektes Verhalten (keine Erfindung), aber: je höher der Anteil `metadata_only`-Studien, desto dünner wirkt der Report trotz formal erfüllter 5-Studien-Schwelle. Kein eigener Bug, aber abhängig von der Quellen-/Routing-Qualität aus Abschnitt 1.

---

## 3. Benutzerführung (User Journey)

### 3.1 Neu: "Hast du schon eine Studie?"-Einstieg verspricht mehr, als die Schwelle hält

`src/app/search/page.tsx:100-131`: Bei DOI-Eingabe wird die Studie per `lookupByDoi()` geholt und als `seedStudy` eingespeist. Der Eligibility-Check läuft danach aber identisch zum regulären Flow — derselbe harte Schwellenwert (≥5 ergebnistragende Studien insgesamt) gilt, ohne besondere Gewichtung der vom Nutzer bereitgestellten Studie. Ein Nutzer, der eine spezifische Studie einreicht, erwartet intuitiv zumindest eine Aussage dazu — bekommt aber ggf. "nicht genug Evidenz", wenn das weitere Suchergebnis insgesamt zu dünn ist. Kein Bug, aber ein Erwartungsmanagement-Thema.

### 3.2 Bestätigt mit Nuance: die 4 Eingabe-Tabs

Ein früheres Review notierte bereits die fehlende visuelle Hierarchie der 4 Tabs (`question-mode-selector.tsx`). Ergänzend: "question" ist bewusst der Default-Tab, und der Claim-Auditor-Tab war laut eigenem Kommentar explizit nicht verdrängend gemeint. Das mildert die Sorge etwas — ein Erstbesucher muss nichts auswählen, um den Hauptpfad zu nutzen.

### 3.3 Keine weiteren neuen Funde

Checkout-Flow und Fehlerzustände in `search/page.tsx` (ungültige DOI, Lookup fehlgeschlagen, Studie nicht gefunden, Suche fehlgeschlagen mit Retry-Link) sind durchgängig mit eigenen, spezifischen Fehlertexten abgedeckt.

---

## Priorisierte Tabelle

| Problem | Bereich | Impact | Aufwand | Beleg |
|---|---|---|---|---|
| "Frage präzisieren"-Versprechen auf der Methodik-Seite wird im echten Flow nicht eingelöst — keine Umformulierung/Übersetzungsvorschau vor dem Suchlauf | Frageeingabe/Evidenz | **Hoch** | Niedrig (Vorschlag 1-2) bis Mittel (Vorschlag 3) | `src/components/question-clarification.tsx`, `de.json:230-231`, `docs/OPEN_RISKS.md` #33 |
| Keine Synonym-/Fachbegriffs-Toleranz in der Relevanzprüfung | Frageeingabe/Evidenz | **Hoch** | Mittel (kuratierte Synonym-Tabelle) | `src/lib/search/relevance.ts:155-166,195-214` |
| Domain-Klassifikation kann falsch/gar nicht zuordnen → falsches, kleineres Quellen-Set | Frageeingabe/Evidenz | **Hoch** | Hoch (bereits als Zukunftsschritt in OPEN_RISKS.md #10 vorgesehen) | `src/lib/classification/domain.ts:77-127`, `registry.ts:25-39` |
| 3 Themen strukturell auf 2-Quellen-Route beschränkt (bereits bekannt) | Frageeingabe/Evidenz | Mittel-Hoch | Niedrig-Mittel | `docs/OPEN_RISKS.md` #5, `registry.ts:28` |
| `QuestionPhrasingTips` standardmässig eingeklappt — vorhandene Hilfe leicht übersehen | Frageeingabe/Evidenz | Niedrig-Mittel | **Sehr niedrig** | `src/components/question-phrasing-tips.tsx` |
| "Nicht genug Evidenz"-Meldung ist generisch, obwohl das System die Ursache bereits kennt | Benutzerführung/Evidenz | Mittel | **Niedrig** | `not-eligible-notice.tsx`, `report-preview/page.tsx:188-195` |
| DOI-Einstieg verspricht implizit mehr Gewicht für die eingereichte Studie, als die globale Schwelle hält | Benutzerführung | Niedrig-Mittel | Niedrig bis Hoch | `src/app/search/page.tsx:100-131,326` |
| `metadata_only`-Studien liefern zwangsläufig leere Profilfelder | Report-Qualität | Niedrig (Folgewirkung) | — | `premium-report.ts:77-91`, `ncbi.ts:65` |

---

## Nicht gefunden

Keine neuen Evidence-Integrity-Verstösse, keine neuen Sicherheitslücken, keine gebrochene Fehlerbehandlung im Checkout- oder Frageeingabe-Flow. Beide im Juli 2026 dokumentierten kritischen Researchability-Bugs sind im aktuellen Code nachweislich behoben, nicht nur dokumentiert.
