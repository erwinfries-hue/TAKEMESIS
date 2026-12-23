# TEKMESIS – Marketing-/Conversion-Readiness (Testblock 10, Final Launch Audit)

**Datum:** 2026-12-23
**Status:** TESTED (Code-Review + reale Marktdaten aus `tekmesis-agenten/firma/firma.yaml`, kein neuer Marketingtest selbst durchgeführt)

## Positionierung & Vertrauenssignale

Bereits in Testblock 5 geprüft und grösstenteils positiv bestätigt: Preis
(CHF 9.90, "kein Abo") früh sichtbar, "No Evidence No Sale"-Versprechen,
Risiko-Badges auf `/topics`, echte Methodik-Demo mit Produktionscode,
Evidence Library jetzt mit 6 echten, verlinkbaren Einträgen (SEO-relevant).
Keine neuen Funde hier — siehe `docs/UX_DESIGN_ACCESSIBILITY_TESTBLOCK5.md`.

## SEO/Distribution — Status

- `sitemap.ts` erzeugt dynamisch die statischen Routen **plus** einen
  Eintrag pro veröffentlichtem Evidence-Library-Check — wächst also
  automatisch mit jedem neuen Eintrag, kein manueller Pflegeaufwand.
- `hreflang`-Alternates (de/en/fr/x-default) korrekt gesetzt (in Testblock 5
  live verifiziert).
- `robots.txt` vorhanden (`src/app/robots.ts`).

## Kritischer Befund: Kein echtes Besucher-/Funnel-Tracking in Produktion

`analytics_events` (Supabase, die interne Quelle der Wahrheit laut
Code-Kommentar in `analytics-repository.ts`) zeichnet **ausschliesslich**
das Event `domain_classified` auf — keine echten Seitenaufrufe, keine
Checkout-Start-/Abbruch-/Erfolgsraten, keinen vollständigen Funnel
("Besucher → Frage gestellt → Teaser gesehen → Checkout gestartet →
bezahlt"). `tekmesis-agenten/firma/firma.yaml` bestätigt das unabhängig:
*"analytics_events zählt nur 'domain_classified' – keine echten
Seitenaufrufe/Besucher"*.

PostHog ist im Code bereits vorbereitet (`src/lib/analytics/posthog.ts`,
EU-Hosting, sicherer No-Op-Fallback ohne Konfiguration — "decision #14"),
genauso Vercel Web Analytics (`NEXT_PUBLIC_ANALYTICS_*`-Variablen existieren
bereits in Vercel Produktion). **Ob diese tatsächlich mit einem echten
PostHog-Konto/Dashboard aktiv sind, ist aus dieser Sandbox nicht
feststellbar** (Variablenwerte sind als "sensitive" maskiert) — laut
`firma.yaml`s eigener, neuerer Notiz noch kein Dashboard-Klick erfolgt.

**Einschätzung:** Das ist der grösste Marketing-Readiness-Mangel — ohne
echtes Funnel-Tracking lässt sich aus einem bezahlten Marketingtest kaum
lernen, *wo* Besucher abspringen, selbst wenn der Test insgesamt wenige
oder keine Käufe bringt. Empfehlung: vor dem ersten echten bezahlten Test
mindestens Vercel Web Analytics aktivieren (laut `firma.yaml` nur ein
fehlender Dashboard-Klick + Paketinstallation, kein neues Konto nötig) —
eine Kontoaktivierung ist ein **Human-Stop-Condition** (Account-Berechtigung,
`docs/CLAUDE.md`), hier nicht selbst durchgeführt.

## Realer Markttest-Stand (ehrlich, aus Stripe-Daten)

Laut `firma.yaml` (von Erwin selbst bestätigt): **13 erfolgreiche
Stripe-Checkout-Sessions insgesamt, alle aus Juni/Juli 2026, seither (Aug–
Dez 2026, 5 Monate) exakt 0.** Davon 8 über einen 100%-Rabattcode
(TESTKAUF-2026), die übrigen 5 zum vollen Preis (3 bezahlt, 2 erstattet) —
**alle 13 waren Erwins eigene Tests, kein einziger externer zahlender
Kunde bisher.** Ein LinkedIn-Transparenzpost (19.12.2026) hat bisher nur
Erwins eigenen Testklick erhalten, keinen bestätigten Fremdbesuch.

**Das ist kein neuer Fund dieses Audits**, sondern der bereits in
`firma.yaml` dokumentierte, ehrliche Ist-Zustand — hier bewusst in den
Launch-Readiness-Kontext gestellt: TEKMESIS hat trotz ~5 Monaten
Live-Betrieb noch **keine einzige echte Marktvalidierung** (kein
bestätigter fremder Kauf).

## Governance für den ersten echten Marketingtest — bereits sicher aufgesetzt

- Vermarktungs-Agent (`tekmesis-agenten`) läuft seit 22.12.2026 in **Phase
  1**: bereitet Entwürfe vor, **veröffentlicht nie selbst**, gibt kein Geld
  aus — jede Veröffentlichung braucht Erwins manuelle Freigabe. Vorher
  (bis 22.12.) war die Rolle komplett gesperrt ("Phase 0").
- Budget-Deckel: max. CHF 50/Monat gesamt (`firma.yaml`), bewusst weit
  unter einer höheren Vorlagen-Obergrenze.
- Ziel-CAC aus Testblock 9: CHF 3–5 empfohlen (Deckungsbeitrag ≈ CHF 9.20,
  theoretisches Breakeven CHF 9.20) — passt zum CHF-50-Budget nur bei sehr
  wenigen bezahlten Klicks; organische/kostenlose Kanäle bleiben die
  realistischere erste Wahl.
- Kanäle: noch nicht final festgelegt (`kanaele: []`), max. 2, gratis
  bevorzugt. Themen-Foren/Communities (z. B. Reddit) wurden am 23.12.2026
  von Erwin grundsätzlich freigegeben (`firma/kanaele.md`).

## Status

**TESTED.** Ein konkreter, umsetzbarer Befund mit echter Priorität:
**fehlendes Funnel-Tracking vor dem ersten bezahlten Marketingtest**
(Human-Stop-Condition: PostHog-/Vercel-Analytics-Kontoaktivierung).
Alles Übrige (Positionierung, SEO-Grundlagen, Governance des
Vermarktungs-Agenten, Budget-Rahmen) ist bereits solide aufgesetzt. Der
reale 0-Fremdkäufe-Stand ist der entscheidende Kontext für jede
GO/NO-GO-Entscheidung zum ersten echten Markttest, nicht Teil des
technischen Scopes dieses Audits.
