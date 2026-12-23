# TEKMESIS – Payment & Report-Zustellung (Testblock 6, Final Launch Audit)

Status: Code-Review abgeschlossen. **Kein Live-Stripe-Zugriff aus dieser
Sandbox möglich** (keine STRIPE_SECRET_KEY/SUPABASE_SERVICE_ROLE_KEY hier
konfiguriert) — Verifikation erfolgt durch genaue Prüfung des echten
Produktionscodes (`src/lib/stripe/webhook.ts`, `src/lib/checkout/
start-checkout.ts`, `src/lib/reports/generate-report-content.ts`,
`src/lib/payments/*`) und der zugehörigen Datenbankmigrationen, nicht durch
ausgeführte Live-Zahlungen. Das ist ehrlich als Einschränkung zu nennen,
nicht als "getestet" zu verkaufen.

## Ergebnis je Szenario

| # | Szenario | Befund |
|---|---|---|
| 1 | Erfolgreicher Kauf | Klarer Statuspfad `preview_ready → checkout_started → paid → processing → ready`, jeder Schritt über `transitionReportStatus` (eigene Zustandsmaschine, verhindert ungültige Übergänge). **Code-verifiziert, nicht live getestet.** |
| 2 | Abgebrochener Kauf | `/checkout/cancel` zeigt eine klare Meldung; Report bleibt in `checkout_started`, kann erneut versucht werden (siehe #4). Kein verlorener Zustand. |
| 3 | Abgelehnte Zahlung | Stripe selbst meldet das auf der Checkout-Seite zurück, ohne `checkout.session.completed` auszulösen — TEKMESIS-Code sieht diesen Fall nie, Report bleibt korrekt in `checkout_started`. Kein eigener Code-Pfad nötig, Verhalten ist durch Stripes eigenes Modell korrekt. |
| 4 | Wiederholtes Anklicken des Kaufbuttons | `startCheckoutForReport` behandelt einen erneuten Klick aus `checkout_started` explizit als Wiederholung (kein ungültiger Zustandsübergang), erzeugt aber bei jedem Klick eine **neue** Stripe-Checkout-Session und einen **neuen** `Payment`-Datensatz. **Kleiner Befund (S3, kein Sicherheits-/Finanzrisiko):** mehrere abgebrochene Klicks hinterlassen mehrere `pending`-Payment-Zeilen für denselben Report — harmlos (keine Doppelbuchung, da der Webhook exakt per `stripeCheckoutSessionId` matched), aber Datenhygiene-technisch unschön. Keine Korrektur in diesem Durchlauf vorgenommen (nicht kritisch). |
| 5 | Doppelte Webhook-Zustellung | **Echte Idempotenz, nicht nur oberflächlich:** `stripe_webhook_events.id` ist in der DB-Migration als `primary key` definiert; `recordIfNew()` versucht einen INSERT und behandelt einen Postgres-`unique_violation`(23505)-Fehler explizit als "bereits verarbeitet". Eine zweite, zeitgleiche Zustellung desselben Event kann durch die Datenbank selbst nicht doppelt durchkommen — kein Race-Condition-Fenster wie bei einem reinen "erst lesen, dann schreiben"-Check. |
| 6 | Verspätete Webhook-Zustellung | Gleicher Mechanismus wie #5 — Verzögerung ändert nichts an der Korrektheit, nur ein zusätzlicher, unabhängiger Schutzmechanismus greift ausserdem: `fulfillCheckoutSession` prüft zusätzlich `report.status !== "checkout_started"` und bricht sonst früh ab (zweite, unabhängige Absicherung "Gürtel und Hosenträger", so im Code selbst kommentiert). |
| 7 | Reportgenerierungsfehler nach Zahlung | `generateReportContent` ist explizit so geschrieben, dass sie **nie wirft**: jeder Fehler führt zu Status `failed` + Fehlercode, sichtbar in `/admin` für manuellen Retry, plus eine "Generierung fehlgeschlagen"-E-Mail an den Kunden mit Support-Kontakt. Kein Report bleibt unsichtbar in einem kaputten Zwischenzustand hängen. |
| 8 | Wiederaufnahme eines unterbrochenen Vorgangs | Direkt durch #7 abgedeckt: `failed`-Status ist manuell im Admin-Cockpit erneut auslösbar (Retry). Zusätzlich: ein täglicher Sweep (`resend-confirmation-emails.ts`) fängt den Fall ab, dass ein Report zwar erfolgreich fertig wurde, die Bestätigungs-E-Mail aber wegen eines Absturzes direkt danach (z.B. `maxDuration`-Timeout) nie als versendet markiert wurde — verhindert sowohl verlorene als auch doppelt versendete Bestätigungen (prüft `confirmationEmailSentAt`). |
| 9 | Ungültiger Reportlink | Siehe Security-Testblock (`docs/SECURITY_COMMERCIAL_READINESS.md`, Szenario 1/2): 256-Bit-Zufallstoken, nur SHA-256-Hash gespeichert, generische Fehlermeldung bei ungültigem/unbekanntem Token, kein internes Detail sichtbar. |
| 10 | Zugriff auf fremden Report | Gleiche Grundlage wie #9 — Zugriff ist ausschliesslich über den exakten, unteilbaren Token möglich, keine sequenzielle/erratbare ID. |
| 11 | Refund-Test | `refundPayment()` ruft die echte Stripe-Refund-API auf (`stripeClient.refunds.create`), verweigert einen zweiten Refund auf dieselbe Zahlung (`payment.status === "refunded"` → Fehler), nur über Admin-Cockpit auslösbar. **Code-verifiziert, kein echter Testrefund ausgeführt** (hätte eine echte vorherige Testzahlung vorausgesetzt). |
| 12 | Erneutes Öffnen des gekauften Reports | `/report/[token]` ist ein reiner, wiederholbarer Lesezugriff (kein Zustandsübergang beim Ansehen) — beliebig oft im Rahmen der Aufbewahrungsfrist (`REPORT_RETENTION_MONTHS`, Standard 12 Monate) möglich. |

## Weitere, bereits vor diesem Audit behobene Befunde (zur Einordnung)

Im Code selbst dokumentiert, nicht neu gefunden, aber für die Bewertung der
Zahlungs-Zuverlässigkeit relevant:

- **Promo-Code-Preisfehler (live gefunden 2026-07-31, OPEN_RISKS.md #31):**
  Eine 100%-Rabatt-Testzahlung zeigte früher fälschlich CHF 9.90 statt CHF
  0.00 in `/admin/payments`. Behoben: der tatsächlich belastete Betrag wird
  jetzt aus der abgeschlossenen Stripe-Session (`session.amount_total`)
  gelesen, nicht aus dem beim Checkout-Start angenommenen Listenpreis.
- **Fehlende Payment-Zeile bei echten Charges (live gefunden 2026-07-31):**
  Zwei echte Stripe-Zahlungen erschienen früher nicht in `/admin/payments`,
  da der `Payment`-Datensatz erst nach dem Checkout-Start statt beim Start
  selbst angelegt wurde. Behoben: `Payment`-Zeile wird jetzt synchron mit
  der Checkout-Session-Erzeugung angelegt.

Beide zeigen: das Zahlungssystem wurde bereits einmal durch echte Nutzung
(nicht nur Code-Review) gehärtet — ein gutes Zeichen für die Reife dieses
Teils der Anwendung.

## Offene Punkte für einen vollständigen Live-Test

- Kein echter Testkauf in Stripe-Testmodus in diesem Durchlauf ausgeführt
  (siehe `docs/E2E_JOURNEY_MAPPING.md` — Testumgebung dafür nicht
  konfiguriert).
- Verhalten bei echtem Netzwerkfehler zwischen Stripe und Vercel (nicht nur
  simulierter Code-Fehler) nicht beobachtet.
- Admin-Cockpit-UI für Refund/Payment-Übersicht nicht visuell geprüft (braucht
  Live-Supabase + Admin-Login, in dieser Sandbox nicht verfügbar).
