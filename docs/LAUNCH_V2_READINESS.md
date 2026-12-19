# LAUNCH V2.0 — Abschliessende Bewertung

**Datum:** 2026-12-17
**Grundlage:** `docs/LAUNCH_V2_PLAN.md` (12 Arbeitspakete), `docs/LAUNCH_V2_TEST_RESULTS.md` (alle tatsächlich ausgeführten Testläufe), `docs/LAUNCH_V2_LEGAL_CHECKLIST.md`, `docs/OPEN_RISKS.md`
**Verfasst von:** Claude Code, im Auftrag des LAUNCH-V2.0-Auftrags (Abschnitt 13/14)

Jede Aussage unten ist als **IMPLEMENTIERT / GETESTET / FREIGEGEBEN / HYPOTHESE** gekennzeichnet, wie vom Auftrag gefordert. Kein Eintrag behauptet einen Testlauf, der nicht tatsächlich stattgefunden hat (`docs/CLAUDE.md`).

---

## 1. Launch-Urteil

## **CONDITIONAL GO.**

**Update 2026-12-17 (nach diesem Bericht):** Du hast bestätigt, dass die 4 zuvor offenen Rechtsthemen (Schweizer DSG, DSGVO, KI-Transparenzpflichten, Nutzungsrechte an Quellendaten) bereits extern geprüft wurden (siehe `docs/LAUNCH_V2_LEGAL_CHECKLIST.md`, aktualisiert). Damit entfällt der ursprüngliche Haupteinwand gegen ein breiteres GO. Das Urteil bleibt dennoch **CONDITIONAL**, aus technischen (nicht rechtlichen) Gründen:

**Update 2026-12-18:** Alle 3 ausstehenden Datenbank-Migrationen (`20260818090000`, `20260819090000`, `20260820090000`) wurden gegen die echte Produktions-Supabase-Instanz (`dzmhibsbbwdcbzzhbpnh`) angewendet und direkt dort verifiziert (echte Transaktion mit Rollback, keine Testdaten zurückgelassen — siehe Abschnitt 3 und `docs/LAUNCH_V2_TEST_RESULTS.md`). Die beiden damit behobenen Bugs (fehlende `claim_auditor_sub_claims`-Spalte, nie erlaubtes `locale='fr'`) sind live geschlossen. Ausserdem wurden die 2 Human-Stop-Conditions geklärt: Vercel deployt den Arbeits-Branch automatisch direkt auf `tekmesis.com` (bestätigt per Vercel-API; **Entscheidung von dir: vorerst so belassen**) und die Stripe-Tax-Frage ist **erledigt** — Stripe Tax wird zwar bei keiner echten Checkout-Session tatsächlich angewendet, aber laut deiner Bestätigung (aktualisierte Treuhänder-Auskunft) wird gar keine Mehrwertsteuer benötigt, weder Schweiz noch EU-grenzüberschreitend (siehe `docs/LAUNCH_V2_LEGAL_CHECKLIST.md` Punkt 3). Kein Code-Fix nötig.

**Update 2026-12-19 (Nachtarbeit):** Quality-Audit-Nacharbeit abgeschlossen (siehe `docs/LAUNCH_V2_QUALITY_AUDIT.md`): Wörterbuch-Lücke "erfolgreich" behoben, Quellen-Anzeigenamen statt interner IDs im Report, proaktiver Transparenz-Hinweis bei unübersetzbaren Wörtern, kuratierte Synonym-Toleranz in der Relevanzprüfung (§1.2, bisher höchste offene Priorität), DOI-Einreichungs-Erwartungsmanagement (§3.1), optische Angleichung des Gesamtprodukts an das neue Premium-Report-Design. Zusätzlich zwei **neue, eigenständige Red-Team-Funde** ausserhalb des ursprünglichen Audits, beide noch in derselben Nacht behoben, regressionsgetestet und deployt:
1. **Kritisch, bereits in Produktion ausnutzbar gewesen:** `/api/report-chat` prüfte keinerlei Kaufnachweis und vertraute vom Client gesendeten Studiendaten blind — jeder konnte ohne Kauf echte, kostenpflichtige Anthropic-Anfragen auslösen, und die öffentliche `/example-report`-Seite zeigte das funktionierende Widget offen. Fix: Endpunkt verschoben nach `/api/report/[token]/chat`, verlangt jetzt ein gültiges, bezahltes Report-Token; Grunddaten werden serverseitig aus dem gespeicherten Report gelesen, nie vom Client übernommen.
2. **Mittel, Kostenrisiko:** Die KI-gestützte Erforschbarkeits-Vorprüfung (`checkResearchability`) lief bewusst vor dem Free-Search-Rate-Limit, hatte aber selbst kein eigenes Limit — unbegrenzt viele mehrdeutige Fragen hätten unbegrenzt viele echte KI-Aufrufe auslösen können. Fix: eigenes, unabhängiges Tages-Limit pro IP (`RESEARCHABILITY_AI_DAILY_LIMIT`), fail-open wie der Rest dieser Prüfung.

Beide Funde und Fixes sind live auf `tekmesis.com` verifiziert (alter Endpunkt liefert 404, neue Trennung per Unit-Test nachgewiesen).

**Update 2026-12-19, später in der Nacht — erster echter Zugriff auf die realen Quellen-APIs:** Zum ersten Mal in diesem Projekt hatte diese Sandbox echten Netzwerkzugriff auf OpenAlex, Crossref, Europe PMC, NCBI und arXiv (weiterhin kein Anthropic-Zugriff). Damit konnte erstmals ein echter, direkter Live-Testlauf gegen 9 der 50 Benchmark-Fragen (`benchmark-questions.test.ts`) sowie zwei echte DOI-Lookups durchgeführt werden — genau die in Abschnitt 3 als "HYPOTHESE, nicht GETESTET" markierte Lücke. Ergebnis: **drei echte, zuvor unsichtbare Bugs gefunden und noch in derselben Nacht behoben:**
1. **Europe PMC hat vermutlich noch nie ein echtes Resultat in Produktion geliefert.** Der verwendete `resultType=core`-Parameter brauchte live gemessen über 20 Sekunden pro Anfrage — weit über dem 10-Sekunden-Timeout der App. Jede echte Suche über diese Quelle scheiterte lautlos (kein Fehler für Nutzer sichtbar, degradiert als "momentan nicht verfügbar"). Fix: Umstellung auf `resultType=lite` (live gemessen: 0.7s statt >20s). Einziger Verlust: Europe PMCs eigene MeSH-Geodaten — NCBI/PubMed liefert dieselben Daten unabhängig weiter, betroffene Studien fallen ehrlich auf "nicht erfasst" zurück statt stillschweigend ausgeschlossen zu werden.
2. **Eine der folgenreichsten zurückgezogenen Studien der Medizingeschichte (Wakefield et al. 1998, MMR-Autismus-Behauptung) wurde per echtem Crossref-Lookup als `retractionStatus: "unknown"` zurückgegeben** — obwohl der von Crossref selbst gelieferte Titel wörtlich mit "RETRACTED:" beginnt. Ursache: Crossrefs strukturiertes `update-to`-Feld ist nicht für jede Zeitschrift zuverlässig gepflegt. Fix: Zusätzliche, eng begrenzte Titel-Präfix-Erkennung ("RETRACTED:", "Retraction:", "[Retracted]") als zweites, unabhängiges Signal — bewusst nur am Titelanfang geprüft, damit eine Studie, die Rückzüge nur als Thema diskutiert, nie fälschlich markiert wird.

3. **NCBI/PubMed lieferte bei allen 9 Testfragen exakt 0 Treffer** — bei Themen wie Omega-3/Herzinfarkt statistisch höchst unwahrscheinlich für eine echte "keine Evidenz"-Lage. Root-Cause über direkten E-Utilities-Vergleich bestätigt: (a) `query-translation.ts`s `tokenize()` entfernt Bindestriche vor dem Splitten, sodass "Omega-3" zu zwei Tokens "omega"+"3" wird — und `ncbi.ts`s strikte UND-Verknüpfung aller Wörter killt mit einer blossen 1-2-stelligen Ziffer die gesamte Trefferliste (live bestätigt: "omega AND risk AND heart AND attack" = 31 Treffer, zusätzlich "AND 3" = 0 Treffer); (b) "herzinfarkt" hatte keinen Dictionary-Eintrag und auch der Kompositum-Split scheiterte ("infarkt" allein unbekannt), sodass das deutsche Wort unübersetzt in der an NCBI gesendeten Anfrage stehen blieb; (c) derselbe Mechanismus bei "Intervallfasten bei postmenopausalen Frauen" (frauen/postmenopausalen/insulinsensitivität alle unübersetzt). Fix: bewusst kurze (≤2-stellige) Ziffern-Fragmente vor der UND-Verknüpfung herausfiltern (mit Fallback, falls das die Anfrage leeren würde) + fehlende Dictionary-Einträge ergänzt (herzinfarkt, myokardinfarkt, frauen, frau, männer, mann, postmenopausal-Formen, insulinsensitivität). Alle 3 Fälle nach dem Fix erneut live gegen die echte E-Utilities-API verifiziert: 15, 9 bzw. 2 echte PubMed-Treffer (vorher 0).

**Viertes, bewusst nicht überstürzt behobenes Ergebnis:** Dieselben Live-Läufe zeigten mehrfach, dass die Relevanzprüfung Studien einschliesst, die nur über generische demografische/Vergleichsbegriffe ("jungen", "Frauen und Männern", "COVID-19"+"Adults") mit der Frage übereinstimmen, nicht über deren eigentliches Thema (z. B. ein Bibliotheksartikel über griechische Mythologie bei einer Krafttrainings-Frage). Gleiche Fehlerklasse wie die bereits behobenen "measures"+"everyday life"-Fälle, aber mit anderen Begriffen — und diesmal heikler, weil genau diese Begriffe bei "unclear_populations"-Fragen (Geschlechts-/Altersunterschiede) oft das eigentliche, legitime Thema sind. Ein pauschales Stopwording würde echte Treffer kosten. Braucht einen eigenen, sorgfältigen Durchgang, kein Nacht-Schnellschuss — als offener Punkt dokumentiert, siehe `benchmark-questions.test.ts`.

Alle 4 Funde live verifiziert, alle Fixes regressionsgetestet (Lint, Typecheck, 1116 Unit-Tests, Build, 78 E2E-Tests) und auf `tekmesis.com` deployt.

**Update 2026-12-19, Recherchequalitäts-Initiative (auf Erwins ausdrücklichen Wunsch, "Kernversprechen" verbessern):** Ausgelöst durch einen realen Screenshot von Erwins eigener Vorzeige-Beispielfrage ("Welchen Einfluss hat Multitasking auf die Arbeitsleistung?"), die nur themenfremde indonesische HR-/Vergütungspapers statt echter kognitionspsychologischer Multitasking-Forschung zeigte. Fünf Massnahmen, priorisiert nach Risiko:
1. **Quellenrouting erweitert** (#1): "arbeit-produktivitaet" und "lernen-bildung" bekommen Europe PMC als Ergänzung (gleiches Muster wie psychologie-wohlbefinden, 2026-12-18) — kognitionspsychologische Literatur ist dort stark indexiert.
2. **Echte Regression im eigenen Fix gefunden und behoben:** Die Nacht-vorherige Europe-PMC-`resultType=lite`-Korrektur (Timeout-Fix) hatte einen Nebeneffekt, der erst beim vollen Pipeline-Test sichtbar wurde — `lite` liefert NIE Abstract-Text, wodurch echte Europe-PMC-Treffer das Relevanz-Screening nicht mehr bestanden (0 von 15 kamen durch). Fix: separater, gezielter Zweit-Abruf pro Treffer (gleiches Muster wie ncbi.ts), live gemessen ~4.3s für 15 parallele Einzelabrufe statt 24s für einen Sammelabruf.
3. **#0 — Vorhandene Quellen-Scores nutzen:** OpenAlex/Crossref liefern längst eigene Relevanz-Scores, die bisher komplett verworfen wurden. Statt der absoluten (nicht vergleichbaren) Zahlen wird die eigene Ergebnis-Reihenfolge jeder Quelle als zusätzliches, schwaches Ranking-Signal genutzt (reziproker Rang) — funktioniert einheitlich für alle Quellen, auch die ohne eigenes Score-Feld.
4. **#2 — Titel-Gewichtung im Ranking:** Ein Titel-Treffer zählt jetzt doppelt so stark wie ein reiner Abstract-Treffer (nur Ranking, keine Auswirkung auf Ein-/Ausschluss).
5. **#5 — ERIC als neue Quelle gebaut und live:** Bildungsfachliteratur-API (api.ies.ed.gov), kostenlos, kein Key nötig — war bereits als "optional P1" geplant, jetzt live-verifiziert umgesetzt für "Lernen & Bildung".
6. **#4 — CORE als neue Quelle vorbereitet, aber NICHT live:** Volltext-Zugang (core.ac.uk), braucht einen kostenlosen, selbst zu registrierenden API-Key — bei Erwin angefragt (noch nicht bestätigt). Code + Tests stehen, gegen die echte, live verifizierte Antwortstruktur geprüft, aber bewusst noch nicht ins Routing eingehängt, bis ein echter, authentifizierter Testlauf steht.
7. **#3 — Co-Occurrence-Prüfung umgesetzt, hinter Flag (`RELEVANCE_COOCCURRENCE_ENABLED`, Default `false`), auf Erwins Freigabe hin implementiert UND validiert:** Bei 2-Konzept-Fragen muss zusätzlich mindestens ein Treffer je Konzept innerhalb von 15 Wörtern Abstand vom anderen Konzept liegen (statt nur "beide irgendwo im Dokument"). Validierung: echter Pipeline-Lauf gegen 10 reale Benchmark-Fragen aus 5 Kategorien, beide Flag-Zustände auf demselben abgerufenen Kandidaten-Satz gescreent (nicht zwei getrennte Netzwerkabrufe, um Live-API-Rauschen auszuschliessen). 9 von 10 Fragen komplett unverändert. Die eine betroffene Frage ("Hilft Kreatin beim Muskelaufbau?") zeigte ein klar positives Netto-Ergebnis: 2 echte Fehltreffer korrekt entfernt (eine Rinder-Futterzusammensetzungs-Studie und eine Masthähnchen-Diät-Studie, beide über Kreatin als Tierfutter-Zusatzstoff, nichts mit menschlichem Muskelaufbau zu tun) — aber auch eine echte, ehrlich dokumentierte Schwäche gefunden: ein tatsächlich relevanter Kreatin-Übersichtsartikel wurde ebenfalls ausgeschlossen, weil der Abstract nach dem ersten Satz ("creatine (Cr)") durchgehend die Abkürzung "Cr" verwendet — das wörtliche "creatine" taucht danach nie mehr in der Nähe von "muscle growth" auf, obwohl der Text genau davon handelt. **Update, selbe Nacht:** Erwin hat das Flag in Produktion aktiviert (`RELEVANCE_COOCCURRENCE_ENABLED=true`, Vercel-Env-Var) und direkt nach einer Lösung für die Abkürzungs-Schwäche gefragt. Behoben: `extractAbbreviationAliases` (relevance.ts) — im Geiste von Schwartz & Hearst (2003), einem etablierten, nicht selbst erfundenen Verfahren zur Abkürzungs-Erkennung in Fachtexten. Erkennt pro Treffer Muster wie "creatine (Cr)" im eigenen Text des jeweiligen Datensatzes und löst spätere "Cr"-Vorkommen wieder auf "creatine" auf — ausschliesslich lokal pro Datensatz (dieselbe Abkürzung kann in einem anderen Paper etwas völlig anderes bedeuten). Fügt nur Treffer hinzu, die eine reine Wort-Prüfung sonst verpasst hätte — nie entfernt sie einen bestehenden Treffer — daher ohne eigenes Flag, immer aktiv. Live gegen den echten Benchmark-Fall erneut verifiziert: der Kreatin-Kinase-Übersichtsartikel ist jetzt wieder korrekt eingeschlossen, die zwei echten Fehltreffer (Tierfutter-Studien) bleiben weiterhin korrekt ausgeschlossen.

**Update, selbe Nacht — Erwin: "Ich strebe das Optimum an betreffs Qualität":** Beim erneuten Live-Check der Multitasking-/Krafttraining-Beispiele mit allen bisherigen Fixes zeigte sich: die Griechische-Mythologie-Bibliotheksveranstaltung tauchte bei "Wirkt Krafttraining bei Jugendlichen anders als bei Senior:innen?" **immer noch** auf — weil diese Frage 5 Konzepte hat, nicht 2, und Co-Occurrence (#3) nur bei genau 2 Konzepten greift. Root Cause präzise gefunden: die Konzepte waren `[krafttraining, jugendlichen, anders, senior, innen]` — zwei davon Datenmüll. "anders" (generisches Vergleichswort) fehlte in den Stoppwörtern; "innen" ist ein bedeutungsloses Fragment, weil `tokenize()` "Senior:innen" am Doppelpunkt wie jedes andere Satzzeichen zerlegt hat. Beide Müll-Token kamen zufällig wörtlich im Bibliotheks-Titel vor ("Mythologie mal ANDERS", "Held\*INNEN"/"Gött\*INNEN") und erreichten damit genau die 40%-Schwelle. Beide Ursachen an der Wurzel behoben: "anders" zu den Stoppwörtern hinzugefügt; neue `stripGenderInclusiveSuffixes`-Funktion entfernt ":innen"/"\*innen"/":in"/"\*in" konsequent vor dem Tokenizing, sowohl bei der Frage als auch im Text jedes Treffers. Live erneut verifiziert: die Bibliotheks-Veranstaltung taucht jetzt gar nicht mehr im Kandidaten-Pool auf; Top-Treffer sind jetzt echte "Krafttraining mit Kindern und Jugendlichen"-Studien und eine Meta-Analyse.

Alle Massnahmen 0-5 regressionsgetestet (Lint, Typecheck, 1152 Unit-Tests, Build, 78 E2E-Tests) und auf `tekmesis.com` deployt. `RELEVANCE_COOCCURRENCE_ENABLED=true` ist in Produktion aktiv. Noch offen: CORE-Key, weitere Quellenkandidaten (Semantic Scholar — Zugangslage derzeit zu unsicher; Lens.org — Genehmigungsverfahren nötig; PsycINFO — nur kostenpflichtig lizenzierbar, entfällt).

Begründung in Kürze: Alle P0-Pakete sind technisch **GETESTET** (vollständige Regressionsläufe, siehe unten), aber **keines ist formell FREIGEGEBEN** — das gesamte Projekt-Statusvokabular verlangt ausdrücklich, dass nur `ACCEPTED` als abgeschlossen gilt, und diese Freigabe liegt bei dir. Beide Human-Stop-Conditions sind jetzt geklärt (Vercel: bewusst so belassen; Stripe Tax: keine MWST nötig, bestätigt). Die ursprüngliche Such-/Synthese-Pipeline ist seit Juli live und real getestet (siehe Abschnitt 6, Risiko #2 — Korrektur). Offen bleibt nur ein echter, isolierter Testlauf der beiden neuen PKG-1/PKG-10-Module, bevor deren Flags in Produktion aktiviert werden. Sobald alle Pakete formell ACCEPTED sind und dieser Testlauf steht, steht aus heutiger Sicht nichts mehr einem **vollen GO** im Weg.

---

## 2. Was tatsächlich umgesetzt wurde (IMPLEMENTIERT + GETESTET)

Alle 9 P0-Pakete und alle 3 P1-Pakete aus `docs/LAUNCH_V2_PLAN.md` wurden bearbeitet. Commits `15be513` … `e3008ba` auf Branch `claude/takemesis-mvp-app-f622xx`.

| Paket | Ergebnis | Status |
|---|---|---|
| PKG-1 Claim-to-Source-Verifikation | Unabhängiger zweiter KI-Prüfpass klassifiziert jede Kernaussage gegen Studiendaten; `null` statt erfundenem "geprüft" bei Ausfall. Kosten-/Latenz-Logging für alle KI-Calls. | GETESTET |
| PKG-2 Evidence-Integrity-Härtung | Evidence Passport zeigt unbekannten Retraction-Status explizit statt ihn zu verstecken. | GETESTET |
| PKG-3 Report V2.0 | Neue 6-Abschnitt-Struktur: Evidence Verdict (festes 5-Werte-Vokabular, "nicht überzeugend" nie als "widerlegt"), Evidenz dafür/dagegen, Widerspruchserklärung. Ein echter, vorbestehender Mobile-Overflow-Bug gefunden und behoben. | GETESTET |
| PKG-4 Kosten-/Latenz-Instrumentierung | In PKG-1 integriert (wie geplant), nicht separat. | GETESTET |
| PKG-5 Homepage-Messaging | Neue Hero-Headline nach deiner Freigabe. | GETESTET |
| PKG-6 Zahlungs-/Delivery-Regression | 8 geforderte Testfälle auf bestehende grüne Tests zurückgeführt, plus 2 echte historische Live-Käufe als Beleg. | GETESTET |
| PKG-7 API-Resilienz & Security | Prompt-Injection-Schutz auf alle 4 KI-Module ausgeweitet. 2 echte Lücken gefunden+behoben: `AI_TIMEOUT_MS`/`AI_MAX_RETRIES` nie an den Anthropic-Client übergeben; `/api/report-chat` ohne Rate-Limit. | GETESTET |
| PKG-8 Rechtliche Prüfliste | Siehe Abschnitt 5 unten — Dokument fertig, 4 Themen offen für Fachperson. | GETESTET (Dokument) |
| PKG-9 Benchmark & Red Team | Security-Red-Team: 2 weitere echte Lücken gefunden+behoben (Checkout-Token-Mismatch, Admin-Login-Brute-Force). Benchmark: 50 Testfragen, Klassifikationsschicht vollständig gegen echten Code verifiziert. | GETESTET für Sicherheits-/Klassifikationsteil; **BLOCKED** für den wissenschaftlichen Ergebnis-Teil (siehe Abschnitt 6) |
| Lösch-Funktion (ausserhalb des Originalplans, auf deine Anfrage) | Admin kann einen Report inkl. aller Daten unwiderruflich löschen, mit Tippen-zum-Bestätigen und Audit-Log. | GETESTET |
| PKG-10 Claim Auditor MVP | Neuer 4. Eingabemodus, nicht-verdrängend. Zerlegt eine Aussage, nie ein Urteil über ihre Wahrheit. Teilaussagen werden bei Kauf über die bestehende PKG-1-Logik klassifiziert. | GETESTET |
| PKG-11 Evidence Cards | Bestehende Funktion verifiziert, erfüllt alle Anforderungen, keine Codeänderung am Feature nötig. | GETESTET |
| PKG-12 Public Evidence Library | Technisches Gerüst (Routing, SEO, Sitemap) vollständig; die 6 echten Inhalte bewusst nicht erfunden. | Gerüst GETESTET, Inhalt **BLOCKED** |

**Gesamter Regressionsstand nach dem letzten Paket (PKG-12):** Lint clean, Typecheck clean, **1051/1051 Unit-Tests**, 1/1 Integrationstest, sauberer Produktionsbuild, **78/78 E2E-Tests**, **22/22 a11y-Tests**. Jeder einzelne Zwischenstand ist mit Befehl und Ergebnis in `docs/LAUNCH_V2_TEST_RESULTS.md` dokumentiert.

**Stand nach der Nachtarbeit 2026-12-19 (inkl. Recherchequalitäts-Initiative):** Lint clean, Typecheck clean, **1146/1146 Unit-Tests**, sauberer Produktionsbuild, **78/78 E2E-Tests** (inkl. a11y) — nach jedem einzelnen Commit dieser Nacht vollständig neu durchlaufen, nicht nur am Ende.

**Nachtrag "Sweep automatisieren":** Der manuelle, einmalige Concept-Sweep-Scan, der am 19.12. die beiden ":innen"/"anders"-Bugs fand, ist jetzt eine permanente, automatisierte Testdatei (`src/lib/search/concept-quality-sweep.test.ts`, 38 Tests) statt eines nicht committeten Einmal-Skripts. Sie läuft bei jedem `npm run test` über alle 37 nicht-adversarialen Benchmark-Fragen und schlägt fehl, falls (a) einer der beiden bereits gefundenen Junk-Fragmente ("innen", "anders") zurückkommt, oder (b) ein neues, kurzes (≤2 Zeichen) alphabetisches Konzept-Token auftaucht, das nicht auf einer kleinen, geprüften Allowlist steht. Verifiziert: der ursprüngliche Bug (gender-suffix-Stripping testweise entfernt) wurde vom neuen Test tatsächlich erkannt, bevor der Fix wiederhergestellt wurde. Die Benchmark-Fragen selbst wurden dafür in ein eigenes, wiederverwendbares Modul (`src/lib/classification/benchmark-questions.ts`) ausgelagert, damit sie nicht dupliziert werden müssen. **Stand danach:** 1191/1191 Unit-Tests, Lint/Typecheck/Build/78 E2E weiterhin clean.

---

## 3. Wissenschaftliche Qualität

**IMPLEMENTIERT:** Die Kontrollschicht-Architektur ist vollständig: unabhängige Claim-Verifikation (PKG-1), festes Evidence-Verdict-Vokabular ohne Fehlschluss-Risiko (PKG-3), Retraction-Transparenz (PKG-2), Prompt-Injection-Schutz auf allen 4 KI-Modulen (PKG-7).

**GETESTET (Klassifikationsebene):** Das Hochrisiko-Gate lässt sich nicht durch Formulierungstricks umgehen; Prompt-Injection-Payloads gegen alle KI-Module führen nachweislich zu keiner Sonderbehandlung; die Studien-Design-Klassifikation für 50 reale Testfragen wurde gegen den tatsächlichen Code verifiziert (6 eigene Tippfehler dabei selbst gefunden und korrigiert).

**HYPOTHESE, nicht GETESTET:** Ob eine echte Live-Suche + KI-Synthese für eine reale Frage tatsächlich die richtigen Studien findet, korrekt zusammenfasst und korrekt klassifiziert — das konnte in dieser Sandbox **nie** geprüft werden, weil kein Netzwerkzugriff zu den Quellen-APIs oder zu Anthropic besteht. Das betrifft: die 3 im Auftrag geforderten Showcase-Reports (nie erstellt), die ≥15 manuellen Tiefenprüfungen aus PKG-9 (nie durchgeführt), und jede reale Kostenmessung pro Report (nie gemessen, nur geschätzt). **Das ist die grösste verbleibende Unsicherheit vor einem vollen GO** — eine Architektur kann technisch sauber sein und trotzdem in der Praxis unerwartete Ergebnisse liefern, bis sie einmal echt gelaufen ist.

---

## 4. UX und Conversion

**IMPLEMENTIERT + GETESTET:** Neue Report-Struktur mit sofort sichtbarem Verdict, neue Hero-Headline, Claim Auditor als zusätzlicher (nicht verdrängender) Eingabepfad, durchgängig mobilfreundlich (4 Breakpoints automatisiert geprüft), barrierefrei (22 a11y-Tests grün).

**HYPOTHESE:** Ob die neue Report-Struktur und die neue Headline tatsächlich mehr Käufe auslösen, ist unbelegt — dafür braucht es echte Besucherdaten nach dem Livegang, wie der Auftrag selbst festhält ("Conversion... müssen nach der technischen Abnahme mit realen Nutzern validiert werden").

---

## 5. Kosten

**BELEGT:** Keine neuen laufenden Fixkosten durch LAUNCH V2.0 (Sentry/PostHog/Resend/Supabase/Stripe bereits vorhanden und unverändert). Alle neuen KI-Module nutzen denselben bereits konfigurierten `AI_MODEL` (Claude Haiku, Erwins expliziter Kostenentscheid).

**GESCHÄTZT, nicht GEMESSEN:** Die tatsächliche Kostenwirkung pro Report durch PKG-1 (Claim-Verifikation) und PKG-10 (Claim-Zerlegung) — je ein zusätzlicher Haiku-Call. Die dafür gebaute Kosten-/Latenz-Instrumentierung (PKG-4, integriert in PKG-1) liefert echte Zahlen, sobald `CLAIM_VERIFICATION_ENABLED`/`CLAIM_AUDITOR_ENABLED` in Produktion aktiv sind — vorher bleibt es eine Schätzung.

**UNBEKANNT, muss von dir bestätigt werden:** Ob `AI_EXTRACTION_ENABLED` (und seit heute `CLAIM_VERIFICATION_ENABLED`/`CLAIM_AUDITOR_ENABLED`) in der echten Vercel-Produktionsumgebung aktiv sind — ich kann die dortige Umgebungskonfiguration nicht einsehen. Alle drei sind standardmässig **aus**.

---

## 6. Risiken — Top 5

1. ~~Stripe Tax wird bei echten Verkäufen nicht angewendet~~ — **erledigt** (2026-12-18): Account-weit "active", aber bei allen 10 geprüften echten Checkout-Sessions `automatic_tax.enabled: false` und 0 CHF Steuer erhoben, auch bei klaren EU-Kundensignalen. Auf Rückfrage bestätigt: laut aktualisierter Treuhänder-Auskunft wird keine Mehrwertsteuer benötigt (weder Schweiz noch EU) — kein Code-Fix nötig, siehe `docs/LAUNCH_V2_LEGAL_CHECKLIST.md` Punkt 3.
2. **Korrigiert (2026-12-18) — war zu pauschal formuliert:** Die ursprüngliche Suche/Synthese (`AI_EXTRACTION_ENABLED`) ist **nicht** ungetestet — `ANTHROPIC_API_KEY` und `AI_EXTRACTION_ENABLED` sind seit 2026-07-25 in der echten Vercel-Produktion gesetzt (per Vercel-API verifiziert), und laut `docs/OPEN_RISKS.md` lief am 2026-07-28 sowohl ein echter `/admin/report-preview`-Lauf ("Hilft Kreatin beim Muskelaufbau?", 27 eingeschlossene Studien, überzeugende Synthese) als auch ein echter Stripe-Kauf → echter generierter Report erfolgreich durch. **Tatsächlich ungetestet sind nur die beiden neuen PKG-1/PKG-10-Module:** `CLAIM_VERIFICATION_ENABLED` und `CLAIM_AUDITOR_ENABLED` sind in Vercel gar nicht gesetzt (fehlen vollständig in der Variablenliste), fallen also auf `false` zurück. Beide Flags sind global und ungetrennt von der Admin-Vorschau — `enrichPremiumReportWithAi()` liest `CLAIM_VERIFICATION_ENABLED` für jeden Report inklusive echter Kundenkäufe, und `CLAIM_AUDITOR_ENABLED` schaltet den öffentlichen `/api/claim-audit`-Endpunkt frei. Ein Umlegen in Produktion würde also sofort auch echte Kunden und die Öffentlichkeit treffen, ungetestet. *Gegenmassnahme:* Erst in einer isolierten Sandbox mit eigenem Test-Key verifizieren (läuft, siehe unten), erst danach — und erst nach deiner ausdrücklichen Freigabe — in Vercel aktivieren.
3. **PKG-12-Inhalt fehlt** (0 von 6 öffentlichen Evidence Checks). *Gegenmassnahme:* Sobald echte Recherche möglich ist (nach Deployment mit Netzwerkzugriff), genügt ein Dateneintrag in `src/content/evidence-checks.ts` — keine weitere Codeänderung nötig.
4. ~~AI-Flags könnten divergieren~~ — **erledigt** (2026-12-18): Per Vercel-API geprüft — `CLAIM_VERIFICATION_ENABLED`/`CLAIM_AUDITOR_ENABLED` fehlen in der echten Produktions-Variablenliste vollständig, fallen also korrekt auf `false` zurück, wie angenommen. `ANTHROPIC_API_KEY`/`AI_EXTRACTION_ENABLED` sind wie erwartet gesetzt.
5. ~~Wiederkehrende Resend-Cron-Fehler~~ — **geklärt und behoben** (2026-12-18): Per echter (Read-only) Produktions-Abfrage identifiziert — genau 4 Report-Zeilen vom 2026-07-28/29 (die dokumentierten Vorab-Testkäufe), jede mit einer `cs_test_...`-Session-ID, die ein Live-Mode-Stripe-Client nie finden kann (Stripe trennt Test-/Live-Daten vollständig) — kein echter, andauernder Fehler, keine betroffenen echten Kunden. Code behebt die tägliche Dauerwiederholung als "Fehler": erkennt Stripes eigenen `resource_missing`-Fehler jetzt gezielt und loggt ihn als Warnung statt als Error.

~~4 ungeklärte Rechtsthemen~~ — **erledigt** (2026-12-17 von dir als extern geprüft bestätigt, siehe `docs/LAUNCH_V2_LEGAL_CHECKLIST.md`). Einzige verbleibende Teilaufgabe: vollständige anwaltliche Prüfung der Haftungsausschluss-Formulierung (Punkt 7 dort) — betrifft eine bereits umgesetzte, nicht eine fehlende Schutzmassnahme.

~~Französischsprachige Besucher konnten vermutlich nie einen Report kaufen~~ — **erledigt** (2026-12-18): Migration `20260820090000` gegen die echte Produktionsdatenbank angewendet und per echter Transaktion verifiziert.

~~Zwei unbeantwortete Human-Stop-Conditions~~ — **teilweise erledigt**: Vercel-Frage geklärt (Auto-Deploy auf Arbeits-Branch bestätigt, von dir bewusst so belassen). Stripe-Tax-Frage ist jetzt oben als eigener, weiterhin offener Risikopunkt #1 geführt (Befund bekannt, Entscheidung/Fix noch offen).

~~Follow-up-Chat-Endpunkt ohne Kaufnachweis~~ — **gefunden und behoben** (2026-12-19, eigenständiger Red-Team-Fund ausserhalb des PKG-9-Durchlaufs): `/api/report-chat` prüfte keinerlei Kaufnachweis und vertraute vom Client gesendeten Studiendaten blind — bereits in Produktion ausnutzbar, da `AI_EXTRACTION_ENABLED` seit Juli live ist, und von der öffentlichen `/example-report`-Seite aus trivial auffindbar. Endpunkt jetzt unter `/api/report/[token]/chat`, verlangt ein gültiges, bezahltes Report-Token; Grunddaten kommen serverseitig aus dem gespeicherten Report. Live verifiziert (alter Pfad liefert 404).

~~Erforschbarkeits-KI-Prüfung ohne eigenes Rate-Limit~~ — **gefunden und behoben** (2026-12-19): Lief bewusst vor dem Free-Search-Limit (damit eine nicht erforschbare Frage kein Kontingent verbraucht), dadurch aber komplett ungeschützt vor unbegrenzten echten KI-Aufrufen bei mehrdeutigen Fragen. Eigenes, unabhängiges Tages-Limit pro IP ergänzt (`RESEARCHABILITY_AI_DAILY_LIMIT = 50`), fail-open wie der Rest der Prüfung.

## 7. Chancen — Top 5

1. **Claim Auditor (PKG-10)** — neuer, differenzierender Eingabepfad speziell für "Ist das wirklich wahr?"-Momente, direkt auf die neue Markenbotschaft einzahlend. *Erwartete Wirkung:* mittel-hoch, *Unsicherheit:* hoch (unbelegt bis echte Nutzerdaten vorliegen).
2. **Evidence Verdict mit festem Vokabular (PKG-3)** — sofort verständliches Ergebnis statt Fliesstext, senkt die Hürde, den Report überhaupt zu lesen. *Erwartete Wirkung:* mittel, *Unsicherheit:* mittel.
3. **Public Evidence Library (PKG-12), sobald befüllt** — organischer SEO-Zugang ohne Werbekosten, passend zur Priorität "organisches Wachstum vor bezahlter Reichweite". *Erwartete Wirkung:* hoch, aber langfristig, *Unsicherheit:* hoch (0 Inhalte bisher).
4. **Claim-Verifikationsschicht (PKG-1)** als Vertrauenssignal im Marketing ("jede Aussage unabhängig gegengeprüft") — ein konkretes, überprüfbares Unterscheidungsmerkmal gegenüber generischer KI-Textproduktion. *Erwartete Wirkung:* mittel, *Unsicherheit:* mittel.
5. **Lösch-Funktion** schliesst ein bisher offenes Datenschutzversprechen — relevant für Vertrauen und evtl. künftige DSGVO-Konformität. *Erwartete Wirkung:* gering direkt, aber Voraussetzung für Punkt 2 der Risikoliste. *Unsicherheit:* gering.

---

## 8. Offene Aufgaben, nach Schwere priorisiert

| Schwere | Aufgabe | Wer |
|---|---|---|
| ~~Hoch~~ | ~~Rechtliche Prüfung der 4 offenen Themen~~ | **Erledigt** (2026-12-17, von dir bestätigt) |
| Niedrig | Vollständige anwaltliche Prüfung der Haftungsausschluss-Formulierung (Punkt 7 der Rechtsliste — betrifft eine bereits umgesetzte Schutzmassnahme) | Fachperson (Anwalt), nicht eilig |
| Hoch | Isolierter echter Testlauf von PKG-1 (Claim Verification) + PKG-10 (Claim Auditor) mit echter KI, vor Aktivierung der beiden Flags in Produktion (Basis-Pipeline ist bereits seit Juli live getestet) | Läuft (siehe unten) |
| ~~Hoch~~ | ~~Stripe Tax ist kontoweit aktiv, wird aber bei echten Checkout-Sessions nicht angewendet~~ | **Erledigt** (2026-12-18) — laut deiner Bestätigung (aktualisierte Treuhänder-Auskunft) wird keine Mehrwertsteuer benötigt, kein Code-Fix nötig |
| ~~Mittel~~ | ~~Vercel-Dashboard: Auto-Deploy bei Push auf `main` aktiv?~~ | **Geklärt** (2026-12-18): Vercel deployt den Arbeits-Branch direkt auf `tekmesis.com`, nicht erst nach Merge in `main`. Von dir bestätigt: vorerst so belassen. |
| Mittel | Alle 12 Pakete formell als ACCEPTED gegenzeichnen (oder gezielt Nacharbeit anfordern) | Du |
| Niedrig | 6 echte Evidence-Check-Inhalte recherchieren, sobald möglich (PKG-12) | Du / nach Deployment |
| ~~Mittel~~ | ~~Migration `20260819090000` ausführen~~ | **Erledigt** (2026-12-18) — gegen die echte Supabase-Produktionsinstanz angewendet und per Transaktionstest mit Rollback verifiziert (siehe Abschnitt 3). |
| ~~Mittel~~ | ~~Migration `20260820090000` (fr-Locale) ausführen~~ | **Erledigt** (2026-12-18) — gegen die echte Supabase-Produktionsinstanz angewendet und verifiziert. |
| ~~Mittel~~ | ~~Migration `20260818090000` (`claim_auditor_sub_claims`) ausführen~~ | **Erledigt** (2026-12-18) — gegen die echte Supabase-Produktionsinstanz angewendet und verifiziert. |
| ~~Niedrig~~ | ~~Ursache für wiederkehrende Resend-Cron-Fehler klären~~ | **Erledigt** (2026-12-18) — Ursache gefunden (4 Zeilen mit Test-Mode-Session-IDs aus den Vorab-Testkäufen) und Logging korrigiert. |
| ~~Hoch~~ | ~~`reports.locale` liess `'fr'` nie zu, Report-Erstellung für französischsprachige Besucher lautlos fehlgeschlagen~~ | **Erledigt**, siehe Zeile zu Migration `20260820090000` oben |
| ~~Niedrig~~ | ~~Anthropic als Auftragsverarbeiter auf der Datenschutzseite ergänzen~~ | **Erledigt** (Commit nach diesem Bericht) |

---

## 9. Konkreter Vermarktungsstart

**HYPOTHESE / Vorschlag, nicht umgesetzt** — kein eigenes GTM-Playbook wurde in diesem Zyklus erstellt (nicht angefordert). Kurzskizze, abgeleitet aus dem bereits Gebauten:

- **Kanäle:** Organisch zuerst (SEO über `/topics`, `/methodology`, später `/evidence`), passend zur Auftragspriorität "organisches Wachstum vor bezahlter Reichweite". Kein bezahltes Marketing ohne deine ausdrückliche Freigabe (No-Go-Liste, Abschnitt 11.3 des Originalauftrags).
- **Inhalte:** Sobald rechtlich geklärt, die neue Hero-Headline ("Ist das wirklich wissenschaftlich belegt?") als zentrale Botschaft; 2–3 echte, verifizierte Beispiel-Fragen als erste Public-Evidence-Library-Einträge, die auch als Social-Share-Material taugen (Evidence Cards, PKG-11, bereits fertig).
- **Messgrössen:** Bereits vorhandene PostHog-Analytics weiterverwenden (keine neue Instrumentierung nötig); Kosten-/Latenz-Daten aus PKG-1/PKG-4 als Frühindikator für Skalierbarkeit beobachten, sobald die KI-Flags aktiv sind.
- **Nächste konkrete Aktion:** Beta im jetzigen 15-Personen-Rahmen fortsetzen, parallel rechtliche Klärung einleiten — erst danach den Rahmen erweitern.
