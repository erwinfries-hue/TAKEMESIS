# TEKMESIS – Plan für externe Erstnutzertests

Status: **PENDING HUMAN TEST** — vorbereitet, nicht durchgeführt. Der Audit-Auftrag
("TEKMESIS – FINAL 360° LAUNCH READINESS AUDIT", Abschnitt 7.3) verbietet
ausdrücklich, reale Nutzerrückmeldungen durch simulierte KI-Personas zu ersetzen.
Claude kann diesen Test nicht selbst durchführen; Erwin organisiert die
Durchführung mit mindestens 5 echten, mit TEKMESIS bisher nicht vertrauten
Personen.

## 1. Ziel

Herausfinden, ob ein unbekannter Erstbesucher:

- das Produkt versteht (was es ist, was es NICHT ist — kein normaler KI-Chat),
- seine eigene Frage erfolgreich stellen und zu einem Kaufentscheid kommt,
- den Report nach Kauf als wertvoll empfindet,
- auf dem Weg dorthin auf unnötige Hürden stösst.

Explorative Erkenntnisse, keine statistisch belastbare Stichprobe (n=5).

## 2. Empfohlenes Format

- Remote, moderiert (Video-Call, Bildschirm geteilt durch die Testperson),
  ca. 25–35 Minuten pro Person.
- "Think-aloud"-Methode: Testperson beschreibt laufend, was sie sieht/denkt.
- Keine Hilfestellung während der Aufgaben, ausser bei einem echten Blocker.
- Sprache: Deutsch (3 Personen), zusätzlich je 1 Person Englisch und
  Französisch, falls verfügbar — sonst alle 5 auf Deutsch, dann bleibt die
  Mehrsprachigkeitsprüfung bei Testblock 5 (automatisiert) allein.

## 3. Rekrutierungsprofil

- Kennt TEKMESIS/AXIA4 noch nicht.
- Deckt die Zielgruppe "Alltagsfragen mit wissenschaftlichem Anspruch" ab,
  nicht nur Gesundheitsthemen (TEKMESIS ist laut CLAUDE.md eine "broad
  evidence platform, not health-only") — z.B. Mischung aus:
  - 1–2 Personen mit Gesundheits-/Ernährungsinteresse,
  - 1 Person mit Interesse an Produktivität/Lernen,
  - 1 Person mit allgemeinem Konsum-/Kaufentscheidungs-Interesse,
  - 1 technisch wenig affine Person (Realitätscheck für Bedienbarkeit).
- Mindestens 1 Person auf Mobilgerät testen lassen (nicht nur Desktop).

## 4. Datenschutz-Hinweis für die Durchführung

Entsprechend den Projektregeln (CLAUDE.md: "no raw queries in analytics",
"warning not to enter names or private health data"): Testpersonen vorab
bitten, **keine echten privaten Gesundheitsdaten oder Namen Dritter**
einzugeben — stattdessen eine der vorbereiteten Beispielfragen unten
verwenden oder eine erfundene, aber plausible eigene Frage.

## 5. Aufgabenskript (pro Testperson, ca. 6 Schritte)

Jede Testperson durchläuft **einen** vollständigen Pfad (nicht alle 20
E2E-Szenarien einzeln — das wäre für eine Einzelperson zu lang), ausgewählt
so, dass die 5 Personen zusammen die kritischen Pfade aus Testblock 4
(Abschnitt 7.1) abdecken:

| Testperson | Einstieg | Fragepfad | Zahlung |
|---|---|---|---|
| 1 | tekmesis.com, keine Vorgabe | eigene freie Frage | erfolgreicher Testkauf |
| 2 | tekmesis.com | unpräzise Frage → Präzisierung | Checkout abbrechen, dann zurückkehren |
| 3 | tekmesis.com | Auswahl aus Themenbaum | Frage ohne ausreichende Evidenz (kostenloser Teaser, kein Kauf) |
| 4 | tekmesis.com, Mobilgerät | empfohlene Katalogfrage | erfolgreicher Testkauf, danach Report erneut öffnen |
| 5 | direkt /evidence (Public Evidence Library) | Aussage-Check (Claim Auditor) | — |

Schritte je Testperson:

1. "Stell dir vor, du landest zum ersten Mal auf dieser Seite, weil dich XY
   beschäftigt. Was macht diese Seite? Was würdest du als Erstes tun?"
2. Eigene/vorgegebene Frage eingeben (siehe Tabelle).
3. Kostenlosen Teaser ansehen — "Was verstehst du jetzt über die
   Evidenzlage? Würdest du für mehr bezahlen?"
4. Checkout-Schritt gemäss Zuteilung.
5. Bei erfolgtem Kauf: Report lesen — "Zeig mir die Stelle, die dir am
   wichtigsten ist. Verstehst du die Einschränkungen (Confidence/Evidence
   Passport)?"
6. Abschlussfragen (siehe unten).

## 6. Abschlussfragebogen (nach der Aufgabe, mündlich oder schriftlich)

**Produktverständnis**
- In eigenen Worten: Was macht TEKMESIS?
- Was unterscheidet das von ChatGPT/einer normalen KI-Suche?

**Aufgabenbewältigung**
- Konntest du deine Frage stellen, ohne steckenzubleiben? Wo gab es Reibung?
- War zu jedem Zeitpunkt klar, was als Nächstes zu tun ist?

**Wahrgenommener Reportwert**
- Was war im Report neu/überraschend für dich?
- Hättest du dieser Antwort auch ohne Quellenangaben vertraut?

**Kaufbereitschaft**
- Wäre CHF 9.90 für dich ein fairer Preis gewesen? Warum/warum nicht?
- Was hätte dich vom Kauf abgehalten?

**Vertrauensprobleme**
- Gab es einen Moment, in dem du der Seite weniger vertraut hast?
- Wirkte etwas unglaubwürdig, übertrieben oder wie eine leere Floskel?

**Offen**
- Was würdest du als Erstes ändern?

## 7. Offene Entscheidung: Zahlungsabwicklung bei echten Testkäufen

Zwei Möglichkeiten, je nach Erwins Präferenz (nicht von Claude entschieden,
da Stripe-Konfiguration laut CLAUDE.md ein "Human stop condition" ist):

- **A) Echte Testkäufe auf der Live-Site, anschliessend manuelle Rückerstattung**
  durch Erwin (max. 5 × CHF 9.90 = CHF 49.50 Exposure) — realistischste
  Erfahrung, aber echtes Geld involviert.
- **B) Separate Preview-Umgebung mit Stripe-Testmodus** — kein echtes Geld,
  aber zusätzlicher Aufwand, eine funktionierende Preview-Instanz mit allen
  nötigen Env-Variablen aufzusetzen; ausserdem testet das nicht exakt dieselbe
  Umgebung wie ein echter Kunde.

Empfehlung: **A**, da die Kosten gering und begrenzt sind und es die einzige
Variante ist, die den echten Kaufprozess 1:1 prüft.

## 8. Auswertung

Alle 5 Protokolle in eine gemeinsame Tabelle überführen (Erfolg/Abbruch je
Schritt, Zitate, auffällige Verzögerungen) und in
`docs/UX_CONVERSION_AUDIT.md` (D4) einfliessen lassen, sobald die Tests
stattgefunden haben. Bis dahin bleibt der Status dort **PENDING HUMAN TEST**.
