# TEKMESIS – Performance & Skalierbarkeit (Testblock 8, Final Launch Audit)

## 11.1 Website-Performance

### Bereits in dieser Session behoben (vor diesem Testblock, load-time-Untersuchung)

Nicht hier neu gemessen, sondern Ergebnis bereits abgeschlossener Arbeit
dieser Session — hier nur referenziert, um Doppelarbeit zu vermeiden:

- **Vercel-Funktionsregion `iad1` (Virginia) → `fra1` (Frankfurt)**: die
  Supabase-Datenbank liegt in `eu-central-2` (Zürich); jede dynamische Seite
  zahlte vorher einen doppelten Transatlantik-Umweg. Live korrigiert und
  verifiziert (`vercel.json`).
- **Toter Code im Root-Layout entfernt** (nie gesetzter `x-nonce`-Header),
  keine funktionale Wirkung, aber Aufräumarbeit mit Sicherheits-Doku-Nutzen.
- **Bekannter, nicht behobener struktureller Befund**: Das Root-Layout
  (`src/app/layout.tsx`) ruft `getLocale()` auf, was `headers()`/`cookies()`
  unconditional liest — das zwingt **jede** Route der ganzen App in
  dynamisches Server-Rendering, auch Seiten ohne echten Grund dafür (z.B.
  `/de/about`). Ein echter Fix bräuchte eine Aufteilung des Root-Layouts in
  Route-Groups (separates, locale-bewusstes Root-Layout für `[locale]/*` vs.
  das bestehende Cookie-Fallback-Layout für `/search`, `/checkout`,
  `/report/[token]`, `/admin`) — eine grössere Umstrukturierung, bewusst
  nicht ungefragt begonnen.

### Neu in diesem Testblock: Lab-Messung (Lighthouse, lokal)

**Wichtige Einschränkung zuerst:** Es existieren **keine echten Feld-Daten**
(Core Web Vitals von echten Besuchern) — Vercel Web Analytics ist auf diesem
Projekt nicht aktiviert (`webAnalytics.enabledAt: null` laut Projekt-Konfig).
Alle Zahlen unten sind **Labormessungen gegen den lokalen Produktions-Build
auf localhost** (kein echtes Netzwerk, kein echter Vercel-Edge/Region-Pfad,
keine echte Supabase-/Anthropic-Latenz) — sie beweisen, dass die Anwendung
selbst keinen Render-seitigen Flaschenhals hat, sagen aber nichts über die
tatsächlich von echten Besuchern erlebte Ladezeit aus. Diese Trennung ist
dem Auftrag selbst wichtig ("Behaupte keine realen p75-Nutzerwerte, wenn nur
Labordaten vorliegen").

| Seite | Modus | Performance-Score | LCP | CLS | TBT |
|---|---|---|---|---|---|
| `/de` (Startseite) | Desktop | 100 | 0.3 s | ~0 | 80 ms |
| `/de` (Startseite) | Mobil (gedrosselt, Lighthouse-Standardprofil) | 99 | 0.9 s | 0.031 | 130 ms |
| `/de/example-report` | Desktop | 94 | 1.0 s | 0 (Median aus 3 Läufen — 1 Ausreisser bei 0.137 nicht reproduzierbar) | 30 ms |

Alle Werte liegen komfortabel innerhalb der Zielwerte (LCP ≤2.5s, CLS ≤0.1).
Der einmalige CLS-Ausreisser auf `/example-report` wurde durch 2 weitere
Läufe als Mess-Rauschen identifiziert, nicht als reproduzierbares Problem —
explizit erwähnt, um zu zeigen, dass auch ein einzelner Lab-Lauf täuschen
kann (genau der Grund, warum echte Felddaten besser wären).

**Empfehlung:** Vercel Web Analytics bzw. Speed Insights aktivieren, um vor
dem ersten Marketingtest echte Feld-p75-Werte zu bekommen — aktuell nicht
umgesetzt (kleine, aber wiederkehrende Kosten pro Projekt, daher nicht
ungefragt aktiviert).

## 11.2 Reportgenerierung-Performance

- **Timeout/Retry-Konfiguration:** `AI_TIMEOUT_MS` (Default 20000ms) und
  `AI_MAX_RETRIES` (Default 2) pro einzelnem Anthropic-Call.
  `maxDuration = 60` (Sekunden) auf allen KI-lastigen Routen (Stripe-Webhook,
  Report-Chat, Claim Audit, example-report, admin-report-preview).
- **Echter, bereits vom Team erkannter und mitigierter Zielkonflikt:** Ein
  Report durchläuft bei der Generierung bis zu 3 sequenzielle KI-Aufrufe
  (Extraktion, Synthese, Claim-Verification). Im theoretischen Worst Case
  (Timeout + 2 Retries bei einem einzelnen Call: bis zu ~60-90s allein für
  diesen einen Call) kann die Summe über alle 3 Calls das `maxDuration=60`-
  Limit der Route überschreiten — die Serverless-Funktion würde dann von der
  Plattform selbst beendet, **bevor** der eigene Code seinen "fängt jeden
  Fehler ab, setzt Status auf failed"-Pfad (`generate-report-content.ts`)
  überhaupt erreicht. Das Ergebnis wäre ein Report, der dauerhaft in
  `processing` hängen bleibt, ohne Fehler-E-Mail.
  **Dieser Fall ist bereits bekannt und im Admin-Cockpit mitigiert**
  (`src/lib/reports/stuck-report.ts`, `STUCK_REPORT_THRESHOLD_MINUTES = 30`):
  ein Report ohne Fortschritt seit über 30 Minuten wird im Admin-Dashboard
  mit ⚠️ markiert; für `processing` gibt es bewusst (noch) keinen
  automatischen Neustart ("kein gültiger Status-Übergang"), stattdessen
  manuelles "Blockieren" + Rückerstattungsprüfung als Sicherheitsnetz. Für
  eine 0-Kunden-Beta ein vertretbarer, von einem Menschen überwachter
  Kompromiss — kein Fix in diesem Durchlauf vorgenommen, da bereits bewusst
  so entschieden und dokumentiert.
- **Kosten/P95/Fehlerrate:** Keine aggregierten Produktionsdaten aus dieser
  Sandbox abrufbar (kein Supabase-Zugriff). Die 5 (nach Freigabe mehr)
  Tiefenprüfungen aus Testblock 2 liefern echte Einzelmessungen pro Report
  (echte Token-Nutzung/Latenz) — siehe separate Ergebnisse dort, sobald
  verfügbar.

## 11.3 Lasttests

**Keine echten parallelen Lasttests gegen Produktion oder echte externe
APIs in diesem Durchlauf durchgeführt** — der Auftrag selbst verbietet dies
ausdrücklich ohne Test-Doubles ("keine unkontrollierten Lasttests auf
produktiven Systemen", "Testdoubles für externe APIs, wo Lasttests sonst
unzulässige Kosten... auslösen würden"). Diese Sandbox hat weder eine
Staging-Umgebung mit Test-Doubles noch die Berechtigung, echte Last gegen
NCBI/Crossref/Anthropic zu erzeugen.

**Eingeordnet statt gemessen:** Das Hosting ist Vercel Hobby-Plan,
Serverless (keine dauerhaft laufenden Prozesse, horizontal pro Request
skalierend) — grundsätzlich für geringe bis moderate Parallelität ohne
eigene Kapazitätsplanung geeignet. Der limitierende Faktor bei echter
Parallelität wären eher die **Rate Limits der externen Quellen-APIs**
(NCBI, Crossref etc., bereits mit "polite pool"-Kontaktangaben konfiguriert)
und das **Anthropic-Konto-Rate-Limit**, nicht die eigene Infrastruktur.

**Empfehlung für einen echten Lasttest:** Erst sinnvoll durchführbar mit
einer echten Staging-Umgebung inkl. Test-Doubles für die externen APIs —
eigenständiger, grösserer Aufwand, hier nicht begonnen.
