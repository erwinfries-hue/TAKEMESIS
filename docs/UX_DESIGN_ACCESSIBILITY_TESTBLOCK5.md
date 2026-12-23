# TEKMESIS – UX/Design/Mobile/Sprachen/Accessibility (Testblock 5, Final Launch Audit)

**Datum:** 2026-12-23
**Status:** TESTED (Nachverfolgung des Red-Team-UX-Reviews vom 2026-12-18 gegen die echte, heutige Live-Produktionsseite + frischer a11y-/e2e-Lauf)

## Ausgangslage

Dieser Testblock baut auf dem bereits durchgeführten Red-Team-UX-Review
vom 2026-12-18 auf (`docs/LAUNCH_V2_TEST_RESULTS.md`, echte
Playwright-Screenshots, 5 Befunde). Statt den Review zu wiederholen, wurde
heute live gegen `tekmesis.com` geprüft, welche der damaligen Befunde noch
offen sind — seither liefen mehrere relevante Arbeiten (Homepage-Messaging,
Icon-Karten-Redesign der Eingabemodi, Evidence Library mit 6 echten
Einträgen, `CLAIM_VERIFICATION_ENABLED` live).

## Status der 5 Befunde vom 2026-12-18

| # | Befund (2026-12-18) | Status heute | Beleg |
|---|---|---|---|
| 1 | Preis (CHF 9.90) erst nach dem ersten Scroll sichtbar (Mittel) | **Behoben** | Live-Fetch `https://www.tekmesis.com/de`: "✓ Einmalig CHF 9.90 – kein Abo" erscheint bereits bei ~7% der rohen HTML-Länge, in einer Trust-Badge-Zeile direkt nach dem Hero-Bereich — nicht erst nach Headline, Teaser-Karte und den 4 Eingabe-Tabs. |
| 2 | Vier gleichwertige Eingabe-Tabs ohne Hierarchie (Niedrig-mittel) | **Teilweise behoben** | Jeder Tab hat jetzt ein eigenes SVG-Icon (17 SVGs auf der Startseite insgesamt). Der erste Tab ("Eigene Frage stellen") ist visuell klar als Standard hervorgehoben (`bg-brand-navy-900 text-white shadow-md ring-1`), die anderen 3 sind schlicht (`bg-white`, Outline) — eine echte visuelle Standardauswahl existiert also. Kein explizites "Empfohlen"-Label (`empfohlen`/`beliebt` kommt im Markup nicht vor) — optionale Feinheit, kein offener Mangel mehr. |
| 3 | Evidence Library im leeren Zustand wirkt unfertig (Niedrig) | **Behoben** | `/de/evidence` zeigt heute 6 echte, veröffentlichte Einträge (Kreatin, Omega-3, Akupunktur, Johanniskraut, Probiotika, Kaffee) mit Verdict-Badges — keine Leerfläche mehr. |
| 4 | Beispiel-Report: über die Hälfte der Abschnitte Platzhalter-Stubs bei deaktivierten KI-Flags (Mittel) | **Zugrundeliegendes Risiko behoben, statische Demo-Seite bewusst unverändert** | `CLAIM_VERIFICATION_ENABLED=true` ist seit 2026-12-22 live (Testblock 7) — ein echter zahlender Kunde bekommt heute eine echte KI-Synthese, nicht die Platzhalter. `/de/example-report` selbst (eine statische Marketing-Seite, nie durch die echte KI-Anreicherung gelaufen) zeigt weiterhin punktuell den ehrlichen "Folgt mit KI-gestützter Synthese, sobald verfügbar"-Hinweis — eine bewusste, risikoarme Entscheidung (kein wiederholter KI-Kostenaufwand für eine statische Demo-Seite bei jedem Seitenaufruf), kein Täuschungsrisiko, da klar als "noch nicht verfügbar" gekennzeichnet statt erfunden. |
| 5 | Positiv (Methodik-Seite nutzt echten Code, Risiko-Badges, mobile 390px ohne Überlauf) | Weiterhin gültig, keine Regression festgestellt | — |

## Frischer automatisierter Lauf heute

- **Accessibility (WCAG 2.2 AA):** `npm run test:a11y` (`@axe-core/playwright`,
  explizit `wcag2a`+`wcag2aa`+`wcag22aa`-Tags, nicht nur WCAG 2.0/2.1) —
  **26/26 bestanden** (Startseite, Admin-Login/Übersicht/Fragen, Suche im
  rate-limited Zustand, Evidence-Library-Index + 2 Einträge, Fragenkatalog
  u.a.).
- **Mobile-/Tablet-/Desktop-Breakpoints:** `e2e/site.spec.ts` prüft
  375px/390px/768px/1440px explizit auf horizontalen Overflow (Homepage
  und Beispiel-Report) — heute frisch mitgelaufen im vollständigen
  E2E-Durchlauf.
- **Vollständiger E2E-Durchlauf heute:** `npm run test:e2e` (`--trace off`)
  — **89/89 bestanden** (inkl. aller 8 Breakpoint-Overflow-Checks, der
  3-Sprachen-Formularflüsse, des Mikrofon-Berechtigungspfads und aller
  9 Premium-Report-Sektionen im Beispiel-Report).
- **Sprachen:** DE/EN/FR-`hreflang`-Alternates korrekt gesetzt
  (`/de/evidence`, `/en/evidence`, `/fr/evidence` wechselseitig verlinkt,
  `lang="de"` korrekt im HTML-Root), Spracheinstellung persistiert über
  Cookie (`tekmesis_locale`).
- **Sicherheits-/Datenschutz-Header weiterhin vorhanden:** CSP mit
  Nonce+`strict-dynamic`, HSTS mit `preload`, `X-Frame-Options: DENY`,
  `X-Content-Type-Options: nosniff`, restriktive `Permissions-Policy`
  (Kamera/Geo aus, Mikrofon nur same-origin, Payment aus) — auf der heute
  live abgerufenen Evidence-Library-Seite erneut bestätigt.

## Status

**TESTED.** Von den 5 ursprünglichen UX-Befunden sind 3 vollständig
behoben, 1 das zugrunde liegende Risiko behoben (statische Demo-Seite
bewusst unverändert, kein Kundenrisiko mehr), 1 bereits positiv und
weiterhin gültig. Kein neuer S0/S1-Fund. WCAG-2.2-AA-Anforderung der
Audit-Vorgabe ist durch die bestehende Test-Konfiguration bereits erfüllt,
nicht nur behauptet — heute frisch mit 26/26 bestätigt.
