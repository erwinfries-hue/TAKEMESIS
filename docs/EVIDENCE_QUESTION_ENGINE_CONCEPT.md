# Konzept: Evidence-Ready Question Engine

Status: **GATE 0 freigegeben (Erwin, 2026-12-20): "Ja, bitte so freigeben."**
GATE 1 (P0-Pilot-Entwicklung im bestehenden Arbeitsbranch) läuft.
Auftraggeber: Erwin (AXIA4/TEKMESIS), 2026-12-20. Diese drei Dokumente (D1
Concept, D2 Architecture, D3 Plan) sind die in Auftrag genannten
"prüffähigen Konzepte" vor Implementierungsfreigabe. D4–D6 (Benchmark, GTM,
Final Acceptance) folgen erst nach dem P0-Pilot — sie brauchen echte
Pilotresultate, nicht Annahmen.

Companion-Dokumente: `docs/EVIDENCE_QUESTION_ENGINE_ARCHITECTURE.md` (D2),
`docs/EVIDENCE_QUESTION_ENGINE_PLAN.md` (D3).

---

## 1. Management Summary

TEKMESIS hat bereits fast alle Bausteine, die eine "Evidence-Ready Question
Engine" braucht — nur nicht zusammengeschaltet. Das Ist-Audit (Abschnitt 2)
fand fünf bereits produktionsnahe Komponenten, die exakt den im Auftrag
skizzierten Bausteinen entsprechen:

| Auftrag verlangt | Existiert bereits als |
|---|---|
| Lightweight Preflight (Stufe 1) | `checkResearchability` (KI-Gate, fail-open, Rate-Limit) |
| Deep Evidence Qualification (Stufe 2) | `runSearchWithAdapters` + `assessEligibility` + `checkExampleQuestionsForTopic` (admin-Tool, das genau das heute schon live tut) |
| Study Knowledge Base | `studies`-Tabelle + `SupabaseStudyCacheRepository` (DOI-keyed, AI-extrahierte PICO-Felder, bewusst nie Volltext) |
| Themen-Digest / Marktsignal-Infrastruktur | `topic_subscriptions` + `run-digest.ts` + Vercel-Cron (`vercel.json`) |
| Report Reliability / Claim-Prüfung | `claim-verification.ts` + `claim-decomposition.ts` (Claim Auditor) |
| KI-Gate-Pattern (Flag, Rate-Limit, fail-open, Prompt-Injection-Schutz) | 5× bereits so gebaut (`single-question-classification.ts` u. a.) — ein bewährtes, wiederholbares Muster |

**Empfehlung: GO, aber als Erweiterung bestehender Systeme, nicht als neues
Agenten-Framework.** Der grösste Teil der Komponenten A–F lässt sich auf
vorhandene Module aufsetzen. Der echte Neubau beschränkt sich im Kern auf:
eine neue Tabelle `canonical_questions` (das gemeinsame Datenmodell aus
Abschnitt 10 des Auftrags), zwei neue KI-Module nach bewährtem Muster
(Question Engineering, Market-Signal-Bewertung) und einen schlanken
Cockpit-Ausbau des bestehenden Admin-Bereichs.

**Wichtigste Korrektur gegenüber dem Auftrag selbst** (Red Team, Abschnitt
8): Komponente A1 "Marktnachfrage" nennt "anonymisierte häufige
Nutzerfragen" und "interne TEKMESIS-Suchanfragen" als Signalquelle. Das
widerspricht einer bestehenden, bewusst gebauten Schutzmassnahme:
`sanitizeMetadata` in `src/lib/analytics/events.ts` filtert Analytics-Events
hart durch eine Allowlist, die **keine Rohfrage** enthält — genau die
CLAUDE.md-Regel "no raw queries in analytics" strukturell erzwungen, nicht
nur dokumentiert. Dieses Konzept schlägt deshalb vor, A1 auf **aggregierte,
nicht-identifizierende Signale** zu beschränken (Topic-/Domain-Zähler, die
bereits erlaubt sind, plus echte externe Quellen wie Search Console/Trends)
statt Rohfragen zu mining — siehe Abschnitt 5 und 8.

**P0-Pilot-Umfang (Vorschlag, enger als der Auftragsvorschlag):** 2 Themen
(nicht 4), 30–40 Kandidaten, 15 vertieft geprüfte Fragen, 8–10
Katalogfragen, Vergleichsbenchmark gegen die bestehenden 50
Benchmark-Fragen (`src/lib/classification/benchmark-questions.ts` —
existiert bereits, muss nicht neu erstellt werden). Begründung in Abschnitt
7.

---

## 2. Ist-Analyse (Audit-Ergebnis)

Geprüfte Bereiche und Befund:

**Themenstruktur.** `src/content/topics.ts` — 12 Kategorien, je DE/EN/FR,
mit `riskProfile` (`standard`/`elevated`) und `sourceRoute`
(Anzeige-Routing-Text). Stabile, versionierte Taxonomie; genau die
"Thema"-Ebene, die der Auftrag für die Katalog-Navigation verlangt (Komp.
D1). **Keine Unterthema-Ebene** existiert bisher — das ist die echte Lücke,
die `canonical_questions` füllen muss.

**Frageklassifikation.** `src/lib/classification/domain.ts`
(`classifyDomain`/`topDomainCandidates`, wörterbuchbasiert, kein KI-Call),
`src/lib/classification/high-risk.ts` (Hochrisiko-Gate, kategorieunabhängig),
`src/lib/classification/single-question-check.ts` (frisch gebaut,
20.12.2026 — erkennt gebündelte Mehrfachfragen), `src/lib/classification/
researchability.ts` (`checkResearchability` — **das ist bereits Stufe-1-
Preflight**: günstiger regelbasierter Fast-Path + KI-Fallback nur bei
echter Mehrdeutigkeit, fail-open, Tages-Rate-Limit pro IP).

**Quellenrouting.** `src/lib/source-adapters/registry.ts` — 7 Adapter
(OpenAlex, Crossref, Europe PMC, NCBI, arXiv, ERIC, CORE), Topic-zu-Route-
Mapping bereits fein granular (`BIOMEDICAL_ROUTE`, `BROAD_ROUTE`,
`TECHNOLOGY_ROUTE` usw.), inklusive dokumentierter Begründung für jede
Zuordnung. **Komponente A3 (neue Publikationen erkennen) kann denselben
Registry-Aufruf nutzen — kein neues Routing nötig.**

**Suchlogik, Relevanz, Eligibility.** `run-search.ts` →
`query-translation.ts` (DE/FR-Wörterbücher + optionaler KI-Ganzsatz-Fallback,
seit 20.12. auch für DE aktiv) → `relevance.ts` (Konzeptgruppen-Matching,
Tier-Produktions-Filter, Zitationssignal) → `screening.ts` → `ranking.ts` →
`eligibility.ts` (`assessEligibility`, `EligibilityStatus`:
`eligible`/`eligible_with_limitations`/`not_eligible`). **Das ist
Komponente C1 fast vollständig — die bestehende Suchpipeline selbst ist die
"wissenschaftliche Vorrecherche", nicht eine zusätzliche.**

**Bereits existierendes Deep-Preflight-Tool.** `src/app/admin/
example-questions/page.tsx` + `checkExampleQuestionsForTopic` — ruft heute
schon live die echte Such- und Eignungsprüfung für eine Beispielfrage auf
und zeigt das Ergebnis (`eligible`/`eligible_with_limitations`/`not_eligible`)
im Admin-Bereich. **Das ist im Kern bereits Stufe 2 (Deep Evidence
Qualification), nur ohne Persistenz und ohne Kandidatenpool davor.**

**Study Knowledge Base.** `docs/CONCEPT_STUDY_KNOWLEDGE_BASE.md` (bereits
genehmigt und als Phase A implementiert, 27.07.2026) — `studies`-Tabelle,
DOI-keyed, nur Metadaten + eigene KI-extrahierte Felder (nie Rohabstract),
`SupabaseStudyCacheRepository`, read-through Cache in
`report-enrichment.ts`. **Genau die "Evidenz"-Spalten aus Abschnitt 10 des
Auftrags — wiederverwendbar, nicht neu zu bauen.**

**Claim-Prüfung / Report Reliability.** `src/lib/ai/claim-decomposition.ts`
(zerlegt eine Behauptung in prüfbare Teilaussagen) + `claim-verification.ts`
(`verifyClaims`, strukturierte Zod-Schema-Antwort, Klassifikationen pro
Teilaussage) — der "Claim Auditor". **Deckt die Dimension "Report
Reliability" aus Abschnitt 6.C3 des Auftrags bereits ab, exakt für den Fall,
den der Auftrag mit "verifizierter Report wird aktualisiert" meint.**

**Automatisierung/Scheduling.** `vercel.json` — drei produktive Crons
(`expire-reports` täglich, `resend-confirmation-emails` täglich,
`topic-digest` wöchentlich). `src/lib/topics/run-digest.ts` +
`digest-content.ts` + `topic_subscriptions`-Tabelle: ein Opt-in-E-Mail-
Digest, der **nur** aus der `studies`-Cache baut, nie erfundenen Inhalt
("topics with nothing new since sinceIso are silently omitted, never padded
with a 'nothing found' filler"). **Das ist die bestehende Automatisierungs-
und Scheduling-Infrastruktur — Komponente A5/E1 bauen darauf auf, nicht auf
einem neuen Agenten-Framework.**

**Lern-/Cache-Präzedenzfall.** `learned_search_terms`-Tabelle — ein KI-
Übersetzungs-Ergebnis wird einmal berechnet und für alle künftigen
Vorkommen desselben Begriffs wiederverwendet (Upsert auf
`(locale, term)`). **Exakt das Muster, das `canonical_questions` für
Dubletten-Erkennung (Komp. B5) braucht.**

**Rate-Limiting/Kostenkontrolle.** `src/lib/security/{limits.ts,
get-rate-limiter.ts, rate-limiter.ts, supabase-rate-limiter.ts}` — jedes
KI-Gate im Projekt hat eine eigene Tageslimite-Konstante, IP-gehasht,
fail-open bei Erschöpfung. **Direkt übertragbares Muster für
Agenten-Kostenbudgets (Komp. A5/E7) — nur auf Job- statt IP-Ebene.**

**Prompt-Injection-Schutz.** `src/lib/ai/untrusted-content.ts`
(`ANTI_PROMPT_INJECTION_CLAUSE`, `wrapUntrustedText`) — in jedem der 6
bestehenden KI-Module verwendet. **Muss für Komponente A2 (externe
Medientexte) und A3 (fremde Publikationsmetadaten) identisch verwendet
werden — diese Inhalte sind genauso "untrusted external content" wie eine
Nutzerfrage.**

**Analytics/Datenschutz.** `src/lib/analytics/events.ts` —
`sanitizeMetadata` erzwingt eine feste Allowlist nicht-identifizierender
Schlüssel (u. a. `topicSlug`, `domainSlug`, `eligibilityStatus`,
`candidateCount`). **Keine Rohfrage, kein Freitext.** Das ist die zentrale
Einschränkung für Komponente A1/E3 (siehe Abschnitt 5/8).

**Admin-Governance-Muster.** `requireAdminSession` + bestehende
Admin-Seiten (`/admin/example-questions`, `/admin/feedback`,
`/admin/payments`, `/admin/report-preview`) — ein durchgängiges,
eingeführtes Muster für interne Freigabe-Oberflächen. **Komponente D6
(Admin-/Freigabeoberfläche) erweitert dieses Muster, baut kein neues CMS.**

**Fehlende Bausteine (echte Lücken, nicht vorhanden):**
- Keine Unterthema-/kanonische-Frage-Ebene über den 12 Topics.
- Kein proaktiver "neue Publikation zu Thema X gefunden"-Agent — die
  `studies`-Cache wächst heute rein reaktiv aus echten Nutzersuchen, nie
  aus einem eigenständigen Scan.
- Keine Marktsignal-Erfassung (Trends/Search Console/News) überhaupt.
- Kein Status-/Versionsmodell für "diese Frage wurde wissenschaftlich
  vorgeprüft".
- Kein Marketing-Opportunity-Ranking.

---

## 3. Funktionskonzept (Komponenten A–F, konkretisiert)

### A — Market & Research Signal Radar (eingeschränkt, siehe Red Team)

- **A1 Marktnachfrage:** Nur zulässige aggregierte/externe Quellen: Google
  Search Console (TEKMESIS-eigene Property, zeigt ohnehin nur Sichtbarkeit
  der eigenen Seiten — Auftrag selbst weist korrekt darauf hin), Google
  Trends (Richtwert, keine absoluten Volumina — ebenfalls korrekt im
  Auftrag benannt), **plus** bereits vorhandene, nicht-rohe
  TEKMESIS-Aggregate: `topic_selected`/`example_question_selected`/
  `domain_classified`-Zähler pro `topicSlug`/`domainSlug` aus der
  bestehenden Analytics-Pipeline (schon anonymisiert, schon allowlisted).
  **Explizit nicht**: Mining roher Suchanfragen oder Freitext-Feedback —
  das verletzt `CLAUDE.md` ("no raw queries in analytics") und die
  strukturelle Schutzmassnahme in `sanitizeMetadata`.
- **A2 Medien:** Lizenzierte/erlaubte News-RSS, als reines Signal, nie als
  Evidenznachweis — Inhalt wird wie jede externe Nutzereingabe mit
  `wrapUntrustedText` behandelt, bevor er in einen KI-Aufruf geht.
- **A3 Neue Publikationen:** Wiederverwendung der bestehenden
  `allAdapters`-Registry je Topic-Route; läuft als neuer, aber
  infrastrukturell identischer Vercel-Cron (wie `topic-digest`), schreibt
  Treffer in die bestehende `studies`-Tabelle (kein neues Schema für
  Rohmetadaten nötig) und markiert betroffene `canonical_questions` als
  `REVIEW_REQUIRED`.
- **A4 Priorisierung:** Reine Sortierfunktion über den Kandidatenpool, kein
  KI-Call nötig für die Grundversion (Regel-Score aus Aktualität +
  Themenabdeckung + Marktindikator). Beeinflusst nachweislich **nur** die
  Bearbeitungsreihenfolge, nie den Preflight-Ausgang (technisch getrennte
  Felder, siehe D2 Datenmodell).
- **A5 Automatisierung:** Reuse von `vercel.json`-Crons +
  Tagesbudget-Konstanten nach dem Muster von `src/lib/security/limits.ts`.

### B — Scientific Question Engineering

- Neues KI-Modul `question-engineering.ts`, exakt nach dem 5× bewährten
  Muster (Zod-Tool-Schema, `ANTI_PROMPT_INJECTION_CLAUSE` +
  `wrapUntrustedText`, eigenes `*_ENABLED`-Flag, eigenes Tages-Rate-Limit,
  fail-open — bei Fehler bleibt die Marktfrage unverändert im Pool statt
  verloren zu gehen).
- Fragetyp-Erkennung wählt das Modell (PICO nur für Interventionsfragen,
  sonst Exposure/Outcome o. Ä.) — **kein** mechanisches PICO für jede
  Frage, wie der Auftrag selbst fordert.
- Dublettenerkennung nutzt zunächst `classifyDomain`/vorhandene
  Wörterbücher als günstigen Vorfilter (gleiche Domain + hohe
  Term-Überlappung ⇒ Kandidat für Review), KI-Vergleich nur für den
  verbleibenden Rest — gleiches Kostenprinzip wie `checkResearchability`.
- Mehrsprachigkeit: kanonische Frage ist sprachunabhängig (3
  Textvarianten DE/EN/FR wie bei `TopicCopy`); Suchseite nutzt weiterhin
  `query-translation.ts` für die Query-Erweiterung, unverändert.

### C — Evidence Preflight & Qualification

- **Stufe 1 = `checkResearchability` direkt wiederverwendet**, nicht neu
  gebaut.
- **Stufe 2 = Erweiterung von `checkExampleQuestionsForTopic`**: derselbe
  Aufruf von `runSearchWithAdapters` + `assessEligibility`, zusätzlich
  persistiert nach `canonical_questions` statt nur angezeigt.
- Die vier Dimensionen (Question Quality, Evidence Readiness, Report
  Reliability, Market Opportunity) werden als **vier getrennte Spalten**
  geführt, nie zu einem Score verrechnet (siehe D2 Datenmodell) — exakt
  die Vorgabe aus Auftrag C3.
- Report Reliability wird **ausschliesslich** über den bestehenden Claim
  Auditor (`verifyClaims`) bestimmt, nicht neu erfunden.
- Status-Maschine exakt wie in Auftrag C5 vorgegeben
  (`CANDIDATE → QUESTION_STRUCTURED → PREFLIGHTED → EVIDENCE_READY →
  REPORT_VERIFIED`, plus `REVIEW_REQUIRED`/`SUSPENDED`), siehe D2.
- **Modell A vs. B (Auftrag C7):** Empfehlung — Modell A (Prequalified
  Question, Report wird bei Bestellung frisch erzeugt) als Standard für
  alle Katalogfragen; Modell B (Verified Report Asset) **nur** für die im
  P0-Pilot nachweislich gefragtesten 3–5 Fragen, weil ein vorgehaltener
  Report laufende Revalidierungskosten erzeugt (siehe D2/E2) und das
  bestehende MVP-Prinzip "No subscription in MVP" nicht automatisch auf
  "automatisch wiederkehrende Revalidierung" ausgedehnt werden sollte,
  ohne das explizit zu entscheiden (siehe Red Team, Abschnitt 8).

### D — Question Catalogue & UX

- Neue Route `/[locale]/questions` (Name offen) mit Themen-Browser
  (Topic → Unterthema/kanonische Frage), aufbauend auf `topics.ts` plus der
  neuen `canonical_questions`-Tabelle.
- Question Cards zeigen **nur tatsächlich erreichten Status** — nie
  "wissenschaftlich bestätigt", wenn nur `PREFLIGHTED` erreicht ist (gleiche
  Ehrlichkeitsregel wie die Evidence-Verdict-Labels im Report).
- Auswahl einer Frage mit Änderung der Population/Outcome löst denselben
  Weg wie heute aus: freie Fragestellung an die bestehende Suchpipeline
  (`/search?q=...`) — die Vorqualifikation ist dann nur noch ein Hinweis,
  kein Gate.
- Bestehende Eingabewege (freie Eingabe, geführte Formulierung, DOI-
  Vergleich) bleiben unverändert erhalten — der Katalog ist ein
  **zusätzlicher**, nie der einzige Einstieg.
- Admin-Cockpit: Ausbau von `/admin/example-questions` zu einer vollen
  Kandidaten-Review-Oberfläche (Status, Vier-Dimensionen-Anzeige,
  Freigabe-Buttons) statt neuem CMS.

### E — Continuous Quality Improvement Agent

- E1/E2 laufen über denselben Cron-/Rate-Limit-Mechanismus wie A3/A5.
- E3 Lernsignale: **ausschliesslich** über die bestehende
  `sanitizeMetadata`-Allowlist — also z. B. "welche `topicSlug`s werden oft
  gewählt" (bereits möglich), **nicht** "welcher Freitext wurde eingegeben"
  (bereits strukturell verhindert). Wo der Auftrag Freitext-Lernsignale
  verlangt ("welche Fragen Nutzer nachträglich verändern"), braucht es eine
  **explizite neue Einwilligung** und ein neues, bewusst eng begrenztes
  Metadatenfeld — kein stillschweigendes Erweitern der bestehenden
  Allowlist (siehe Red Team).
- E5/E6: Freigabepflichtige Aktionen sind identisch mit den bestehenden
  Erwin-Freigabe-Gates für neue KI-Flags (siehe `docs/
  LAUNCH_V2_READINESS.md` — jedes neue `*_ENABLED`-Flag wird erst nach
  Erwins expliziter Prüfung in Production aktiviert). Dasselbe Muster gilt
  für `QUESTION_CATALOGUE_ENABLED`, `MARKET_RADAR_ENABLED` usw.

### F — Marketing Opportunity Engine

- Getrennte Freigabe (Scientific Approval vs. Marketing Approval) wird als
  zwei getrennte Boolean-/Status-Felder in `canonical_questions` geführt
  (nie vermischt, siehe D2).
- Outputs (SEO-Text, Evidence-Kurzseite, Social-Post) als **Entwürfe**, die
  ein neues KI-Modul erzeugt — reuse desselben Gate-Patterns. Keine
  automatische Veröffentlichung, kein automatisches Werbebudget (No-Go,
  Abschnitt 14 des Auftrags, unverändert übernommen).
- Die bestehende Evidence Library (`src/content/evidence-checks.ts`, 6
  echte Einträge) ist der naheliegende erste Veröffentlichungskanal für
  `REPORT_VERIFIED`-Fragen — kein neuer Seitentyp nötig, nur ein
  Erzeugungsprozess für neue Einträge statt der heutigen Handarbeit.

---

## 4. Zielarchitektur (Kurzfassung — Details in D2)

```
Market & Research Signal Radar (A)         Scientific Question Engineering (B)
   neue Cron-Jobs, bestehende Adapter    →     neues KI-Modul, bestehendes Pattern
            ↓                                              ↓
                     canonical_questions (neue Tabelle)
                 Status: CANDIDATE → ... → REPORT_VERIFIED
            ↓                                              ↓
Evidence Preflight & Qualification (C)      Question Catalogue & UX (D)
  Stufe 1 = checkResearchability (reuse)      neue Route, bestehende Admin-UI
  Stufe 2 = runSearch+Eligibility (reuse)
  Report Reliability = Claim Auditor (reuse)
            ↓                                              ↓
Continuous Quality Improvement (E)          Marketing Opportunity Engine (F)
  reuse Cron/Rate-Limit/Analytics-Pattern     reuse Evidence Library, getrennte
                                               Scientific-/Marketing-Freigabe
```

Kein neues Agenten-Framework, keine zweite Suchpipeline, keine zweite
Datenbank — ein zusätzliches Datenmodell (`canonical_questions`, siehe D2
§2) über den bestehenden Komponenten.

---

## 5. Wissenschaftliche Methodik

Unverändert gegenüber dem bestehenden TEKMESIS-Prinzip: Population/
Intervention/Comparator/Outcome wo passend, sonst Exposure/Outcome oder
andere geeignete Modelle (Auftrag B2) — vom neuen `question-engineering.ts`
pro Frage **ausgewählt**, nicht pauschal PICO erzwungen. Die vier
Qualitätsdimensionen (B/C3) sind strikt getrennte Datenfelder, niemals ein
Gesamtscore. Evidence Preflight ersetzt nie eine echte Reportgenerierung —
`PREFLIGHTED`/`EVIDENCE_READY` sind ausdrücklich **keine**
Qualitätsgarantie für einen späteren tatsächlichen Report (Auftrag C6/C3).

## 6. Markt- und Forschungsradar — Umsetzbarkeit

Realistisch nutzbar ab P0: Search Console (API vorhanden, Google-Konto
nötig — **Human Stop Condition**, siehe Abschnitt 9), interne
Topic-/Domain-Aggregate (sofort verfügbar, keine neue Infrastruktur), neue
Publikationen über bestehende Adapter (sofort verfügbar). **Nicht** für P0
empfohlen: Google Trends (nur Richtwert, kein belastbares KPI, siehe
Auftrag A1 selbst), News-RSS (zusätzlicher Lizenz-/Kosten-Check nötig,
siehe Human Stop Condition "source licensing/terms decision").

## 7. UX-Konzept

Themenbrowser über die bestehenden 12 Topics, Unterthema-Ebene neu.
Question Cards zeigen echten Status, nie mehr Sicherheit als erreicht.
Bestehende Eingabewege bleiben die Standard-Journey; der Katalog ist ein
zusätzlicher, schneller Einstieg für Nutzer ohne eigene Fragestellung —
keine Pflicht, ihn zu benutzen.

## 8. Risiken (Red Team — Abschnitt 8 im Detail)

Siehe Abschnitt 8 unten für die vollständige Fünf-Perspektiven-Prüfung.
Die wichtigsten, bereits ins Konzept eingearbeiteten Korrekturen:

1. A1 auf zulässige Aggregate beschränkt (Datenschutz-Red-Team).
2. Vier Dimensionen bewusst getrennt gehalten (Scientific Red Team).
3. P0-Pilot verkleinert, Modell B auf wenige Fragen begrenzt (Commercial/
   Technical Red Team).
4. E3-Lernsignale ohne neue Einwilligung nur auf bestehende Allowlist
   beschränkt (AI-Governance/Datenschutz Red Team).
5. Katalog als Zusatz-, nie Pflicht-Einstieg (UX Red Team).

## 9. Human Stop Conditions für dieses Projekt

Nach `docs/CLAUDE.md` unverändert gültig, hier konkret:

- Google Search Console: Konto-/Property-Zugriff (**account permission**).
- Jede News-RSS-Quelle: Nutzungsbedingungen prüfen, bevor Inhalte
  automatisiert verarbeitet werden (**source licensing/terms decision**).
- Jede neue kostenpflichtige Infrastruktur oder API (**Stripe-/
  Budget-Entscheidung**, falls relevant).
- Jede Erweiterung der Analytics-Allowlist um ein neues Freitext- oder
  Verhaltenssignal (**legal/tax approval** entfällt hier, aber
  Datenschutz-Entscheidung von Erwin nötig, analog).

## 10. Nutzen (erwartet, nicht garantiert)

Realistisch erwartbar aus dem P0-Pilot: weniger Zeit zwischen "Nutzer hat
vages Themeninteresse" und "konkrete, recherchierbare Frage" (Ziel B),
messbar über die bestehenden Benchmark-Fragen als Referenzmenge (Ziel A),
ein erster, ehrlich gekennzeichneter Fragenkatalog als zusätzlicher
Einstieg (Ziel B/C). **Keine** Zusage zu Conversion-Steigerung vor dem
Pilot — das wäre genau die Art unbelegter Behauptung, die `CLAUDE.md`
verbietet.

## 11. Empfehlung

**GO für GATE 1 (P0-Pilot)**, mit den in Abschnitt 1 und 8 genannten
Korrekturen gegenüber dem ursprünglichen Auftragsumfang. Nächster Schritt:
Erwins Freigabe dieses Konzepts (GATE 0) — siehe D3 für den konkreten
P0-Arbeitsplan.

---

## 12. Red-Team-Prüfung (fünf Perspektiven)

### Scientific Red Team

**Frage:** Verbessert das Konzept die Trefferqualität oder nur die
Trefferzahl? **Befund:** Der Kern der Verbesserung (Stufe 1+2 Preflight)
ist identisch mit der bestehenden Pipeline — es wird nichts an der
eigentlichen Such-/Relevanzlogik verändert, nur **vorher** geprüft statt
erst beim zahlenden Kauf. Das verbessert die *Trefferquote bereits
publizierter Katalogfragen*, nicht die allgemeine Suchqualität jeder freien
Frage — eine wichtige Unterscheidung, die in D1 §3-C explizit gemacht
wurde (Preflight ist kein Ersatz für laufende Recherchequalitäts-Arbeit an
`relevance.ts`/`screening.ts`). **Risiko vorselektierter, einseitiger
Fragen:** real — ein Katalog, der nur "gut erforschte" Fragen zeigt, lenkt
Nutzer weg von echten, aber schwach belegten Fragen, die TEKMESIS
eigentlich ehrlich beantworten soll (No-Evidence-No-Sale ist kein
No-Evidence-No-Show). **Korrektur:** Question Cards müssen auch
`SUSPENDED`/schwach belegte Themen transparent zeigen dürfen (als "noch
nicht ausreichend belegt", nicht einfach ausblenden) — in D2 Datenmodell
ergänzt.

### Technical Red Team

**Frage:** Effizient mit bestehender Architektur umsetzbar? **Befund: Ja,
deutlich mehr als im Auftrag angenommen** — siehe Ist-Analyse (Abschnitt 2).
Das grösste technische Risiko ist nicht Neubau, sondern **Verwechslung**:
Komponente A3 (neue Publikationen scannen) könnte versehentlich zu häufig
dieselben Topic-Routen abfragen und damit das CORE-API-Kontingent
(30-Tage-Trial, siehe `docs/LAUNCH_V2_READINESS.md`) oder NCBI-Rate-Limits
belasten, die bereits von echten Nutzersuchen beansprucht werden.
**Korrektur:** A3 bekommt ein eigenes, niedrigeres Tagesbudget pro Adapter,
getrennt von den nutzerseitigen Limits (D2 §6).

### UX Red Team

**Frage:** Wird die Fragenauswahl wirklich einfacher, oder entsteht ein
unübersichtlicher Katalog? **Befund:** Bei 15–20 Fragen (P0) kein Problem;
bei den im Auftrag genannten "500–1000 Marktfragen" (Abschnitt 1,
Übergeordnetes Ziel, und der frühere "Marktanalyse"-Gedanke aus einer
früheren Session) real. **Korrektur:** Katalog-Wachstum wird explizit an
Qualitätsnachweis gekoppelt (GATE 2 vor jeder Mengenausweitung), nicht an
eine Zielzahl — genau wie Abschnitt 18 des Auftrags selbst fordert ("nicht
die Anzahl Fragen ist die wichtigste Erfolgskennzahl").

### Commercial Red Team

**Frage:** Erhöht das zahlende Kunden, und ist laufende Vorrecherche bei
CHF 9.90/Report wirtschaftlich tragfähig? **Befund:** Stufe-1-Preflight ist
praktisch kostenlos (reuse `checkResearchability`, das heute schon bei
jeder freien Suche läuft). Stufe-2-Preflight kostet echte API-Calls pro
Kandidat **ohne garantierten Kauf** — bei 30–40 P0-Kandidaten vertretbar,
bei "500–1000 Fragen" nicht ohne Weiteres. Modell B (Verified Report Asset)
erzeugt zusätzlich laufende Revalidierungskosten pro vorgehaltenem Report.
**Korrektur:** Modell B im P0 auf maximal 3–5 Fragen begrenzt (bereits in
§3-C eingearbeitet), Kostenmessung pro Kandidat ist explizites P0-KPI (D3).

### AI Governance Red Team

**Frage:** Ist die autonome Verbesserung kontrollierbar? **Befund:** Das
bewährte Gate-Pattern (Flag aus → Erwin prüft → Flag an) deckt einzelne
KI-Aufrufe gut ab. **Lücke:** Der Auftrag (E5/E6) erlaubt dem Agenten
"Dubletten clustern" und "Aktualisierungsbedarf erkennen" vollautomatisch —
aber ohne eine harte Obergrenze, wie viele `canonical_questions`-Einträge
pro Tag automatisch neu angelegt werden dürfen, könnte ein einzelner
fehlerhafter Lauf (z. B. ein kaputter Dedup-Vergleich) den Kandidatenpool
in kurzer Zeit mit Duplikaten fluten. **Korrektur:** Tageslimite für
automatisch neu angelegte Kandidaten (D2 §6), zusätzlich zu den bereits
vorgesehenen Freigabepflichten.
