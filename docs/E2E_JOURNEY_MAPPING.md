# TEKMESIS – E2E-Journey-Mapping (Testblock 4, Final Launch Audit)

Status: Abgeschlossen für automatisierte Abdeckung. Mappt die bestehende
E2E-Suite (`e2e/*.spec.ts`, 6 Dateien, 89 Tests, alle grün) auf die 20 im
Audit-Auftrag (Abschnitt 7.1) genannten Customer-Journey-Szenarien.

## Methodik

Alle 89 Testnamen aus `e2e/admin.spec.ts`, `e2e/home.spec.ts`,
`e2e/search.spec.ts`, `e2e/security-headers.spec.ts`, `e2e/site.spec.ts`,
`e2e/voice-input-real-permissions.spec.ts` durchsucht und jedem der 20
Szenarien zugeordnet. Playwright läuft laut `playwright.config.ts` bewusst
gegen unerreichbare externe Quellen-APIs (keine Live-Kosten/Flakiness) —
das begrenzt automatisch, was hier überhaupt sinnvoll end-to-end testbar ist.

## Ergebnis

| # | Szenario | Abdeckung | Beleg |
|---|---|---|---|
| 1 | Erstbesucher mit klarer Frage | **Abgedeckt** | "submitting the own-question form on the home page reaches /search with a classification" |
| 2 | Erstbesucher mit unpräziser Frage | **Teilweise** | "a question with no keyword matches falls back to the full topic list" — Fallback getestet, aber keine dedizierte "Präzisierungsdialog"-Journey |
| 3 | Auswahl aus Themenbaum | **Abgedeckt** | "selecting two domains carries both through as separate domain params", Topics-Seiten-Navigation in site.spec.ts |
| 4 | Auswahl einer empfohlenen Frage | **Abgedeckt** | "clicking an example-question chip prefills the own-question form", "templated question form assembles a question from two keyword fields..." |
| 5 | Suche nach umgangssprachlichem Begriff | **Lücke** | Kein dedizierter E2E-Test für Umgangssprache/Synonym-Routing — wird stattdessen unit-seitig durch `query-translation.test.ts` und den heute erweiterten Benchmark (cross_lingual_synonyms) abgedeckt, nicht end-to-end |
| 6 | Eingabe bestehender Studie (DOI) | **Abgedeckt** | "the homepage offers a DOI lookup...", "an unparseable DOI shows an honest 'invalid DOI' notice...", "a well-formed DOI against a deliberately unreachable Crossref... shows an honest failure" |
| 7 | Frage ohne genügende Evidenz | **Lücke (E2E), abgedeckt (Unit)** | `eligibility.test.ts` prüft die Logik; keine E2E-Journey, die eine echte Suche bis zum "nicht genug Evidenz"-Zustand durchspielt (würde echte Quellen-API-Antworten brauchen) |
| 8 | Frage mit widersprüchlicher Evidenz | **Lücke (E2E), abgedeckt (Unit)** | Gleiche Einschränkung wie #7 |
| 9 | Kostenloser Teaser | **Teilweise** | "exceeding the daily free-search limit shows the rate-limit notice" testet die Grenze, nicht explizit die Teaser-Darstellung selbst bei normalem Verlauf |
| 10 | Übergang zur Bezahlung | **Lücke** | Kein E2E-Test für den Checkout-Start (Stripe-Session-Erzeugung) |
| 11 | Erfolgreicher Testkauf | **Lücke** | `/checkout/success` nur als statische Seite getestet ("renders its heading"), nicht der volle Zahlungsablauf |
| 12 | Abgebrochener Checkout | **Lücke** | `/checkout/cancel` ebenso nur statisch getestet |
| 13 | Zahlungsfehler | **Lücke** | Kein E2E-Test |
| 14 | Verzögerte Reportgenerierung | **Lücke** | `ReportProcessingPoller`-Komponente existiert im Code, aber kein E2E-Test für diesen Zustand |
| 15 | Vollständig ausgelieferter Report | **Lücke (E2E für echten Kauf), abgedeckt (Public Preview)** | `/example-report` vollständig getestet ("renders all 9 premium report sections with real, DOI-backed sources"), aber `/report/[token]` (echter gekaufter Report) nicht in E2E |
| 16 | Follow-up zum Report (Report-Chat) | **Lücke (E2E), abgedeckt (Unit)** | `report-chat-route-handler.test.ts` existiert, keine E2E-Journey |
| 17 | Quellenlink öffnen | **Teilweise** | Quellen werden im example-report-Test mitgeprüft ("real, DOI-backed sources"), aber kein expliziter Klick-und-Ziel-Test |
| 18 | Export/PDF | **Kein Feature** | Keine PDF-Export-Funktion im Produkt vorhanden (kein jsPDF/html2pdf/react-pdf im Code) — kein Testgap, sondern Funktionsumfang: TEKMESIS ist aktuell rein web-basiert |
| 19 | Report später erneut öffnen | **Lücke** | Kein E2E-Test für wiederholten Zugriff auf denselben Report-Token |
| 20 | Erneuter Besuch/zweite Frage | **Lücke** | `RecentSearchesPanel`-Komponente existiert (localStorage-basiert), kein dedizierter E2E-Test |

## Einordnung

**9 von 20 Szenarien** sind heute durch automatisierte E2E-Tests abgedeckt
oder teilweise abgedeckt (#1, #2, #3, #4, #6, #9, #15 teilweise, #17
teilweise — plus #18 als "kein Feature", nicht als Lücke zu werten).

**Die klar erkennbare Lücke liegt im hinteren Teil der Journey** (#10–#14,
#16, #19, #20): alles, was nach dem kostenlosen Teaser passiert — Bezahlung,
Report-Zustellung, Wiederzugriff, Folgeinteraktion — hat keine automatisierte
End-to-End-Abdeckung. Das ist nachvollziehbar (Playwright läuft bewusst ohne
echte Stripe-Testmodus-Session und ohne echte Quellen-API-Antworten), aber
es bedeutet: **genau der kommerziell kritischste Teil der Journey (Kauf →
Zustellung) ist aktuell nur durch Unit-Tests und manuelle Prüfung
abgedeckt, nie automatisiert end-to-end durchgespielt.**

## Empfehlung

Für einen vollständigen E2E-Beweis der Szenarien #10–#16, #19, #20 bräuchte
es:
1. Stripe-Testmodus-Zugangsdaten in der Playwright-Testumgebung (aktuell
   nicht konfiguriert, gehört zur Testumgebung aus dem G0-Plan).
2. Mindestens einen präparierten "garantiert erfolgreichen" Test-Report-
   Datensatz (ähnlich `example-report-preview.ts`), um `/report/[token]`
   ohne echte Recherche/KI-Kosten zu testen.

Beides wäre ein sinnvoller nächster Schritt, ist aber ein grösserer,
separater Aufwand (neue Testinfrastruktur) und wird hier nicht ungefragt
begonnen — Testblock 6 (Payment) des Audits deckt den praktischen Teil davon
stattdessen über gezielte manuelle/Unit-Prüfung ab.
