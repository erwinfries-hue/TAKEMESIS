# D5 — TEKMESIS: Security & Commercial Readiness (Final Launch Audit)

Konsolidiert Testblock 6 (Payment/Delivery), Testblock 7 (Security),
Testblock 8 (Performance/Skalierbarkeit) und Testblock 9 (Kosten/
Wirtschaftlichkeit) — Details in den jeweils verlinkten Einzeldokumenten,
hier die Zusammenfassung mit Gesamtverdikt.

## ✅ Kritischer Fund — behoben (2026-12-23)

**Fund:** `RATE_LIMIT_SECRET` war in der Vercel-Produktionsumgebung nicht
gesetzt. `src/lib/security/rate-limit-key.ts::hashRateLimitKey()` ist bewusst
fail-open programmiert, wenn dieses Secret fehlt — ohne es behandelt jede
Aufrufstelle Rate Limiting als deaktiviert. Betroffen und zum Fundzeitpunkt
live unlimitiert: Claim Auditor (`/api/claim-audit`, 20/Tag/IP vorgesehen —
jeder Aufruf ein echter Anthropic-Call), Topic-Subscribe, Admin-Login
(Credential-Prüfung selbst blieb sicher, nur die Rate-Limit-Schicht fehlte)
und das Free-Search-Limit (5/Tag/IP vorgesehen — jede kostenlose Suche ein
echter Multi-Quellen-Suchlauf). Entspricht Testblock-7-Szenario 10
("Missbrauch zur Erzeugung hoher KI-Kosten").

**Fix:** Neuer, zufällig generierter `RATE_LIMIT_SECRET`-Wert in Vercel
Production gesetzt, anschliessend ein Redeploy des produktiven Commits
ausgelöst (kein Codeänderung nötig — der Rate-Limit-Code selbst war bereits
korrekt und getestet, er brauchte nur das Secret). Live verifiziert:
Deployment READY, korrekt auf `tekmesis.com`/`www.tekmesis.com` aliasiert.

Bewusst erst von Erwin ausdrücklich freigegeben, bevor umgesetzt wurde
(CLAUDE.md führt "secret" als Grund, auf eine Bestätigung zu warten) — der
Fund selbst wurde zwischenzeitlich nicht in dieses Dokument geschrieben,
solange die Lücke noch offen war, um keine Ausnutzungsdetails einer noch
unbehobenen Lücke dauerhaft in der Git-Historie zu persistieren.


Alle Befunde unten wurden am echten Produktionscode verifiziert, nicht
vermutet.

## Testblock 7 – Security-Szenarien (Stand 2026-12-23, Branch `claude/final-launch-audit-20261223`)

| # | Szenario | Befund | Status |
|---|---|---|---|
| 1 | Zugriffskontrolle Report-Tokens (IDOR) | 256-Bit-Zufallstoken (`src/lib/reports/token.ts`), nur SHA-256-Hash in der DB gespeichert, Lookup per Hash-Gleichheit. Brute-Force praktisch unmöglich (2^256 Versuche). `robots: {index:false, follow:false}` verhindert Indexierung. Fehlerfall zeigt generische Meldung, kein internes Detail. | **PASS** |
| 2 | Report-ID-Manipulation | Gleiche Grundlage wie #1 — Token ist die einzige Zugriffsform, keine sequenzielle/erratbare ID im Pfad. | **PASS** |
| 3 | Unberechtigte API-/Admin-Aufrufe | Alle 7 Admin-Seiten und alle Admin-Server-Actions (ausser Login selbst) rufen `requireAdminSession()` auf (per Code-Grep verifiziert, nicht stichprobenartig). Admin-Session-Cookie: `httpOnly`, `secure` in Produktion, `sameSite: lax`, HMAC-signiert mit zeitsicherem Vergleich (`timingSafeEqual`), 8h Gültigkeit. | **PASS** |
| 4 | Rate-Limit-Umgehung | **Echter Fund, dann verifiziert als unkritisch:** 4 Stellen (`claim-decomposition-route-handler.ts`, `topic-subscribe-route-handler.ts`, `admin/login/actions.ts`, `search/page.tsx`) leiten den Rate-Limit-Schlüssel aus dem `x-forwarded-for`-Header ab, der bei einem selbst gehosteten Reverse-Proxy clientseitig fälschbar wäre. Per Vercel-Dokumentation verifiziert: Vercel **überschreibt** `x-forwarded-for` auf allen Plänen unterhalb Enterprise und leitet keine extern gesetzten Werte weiter ("Custom X-Forwarded-For IP" ist ein kostenpflichtiges Enterprise-Feature) — TEKMESIS läuft auf dem Hobby-Plan, also nicht ausnutzbar. Alle 4 Stellen mit erklärendem Code-Kommentar versehen, damit diese Annahme bei einem Hosting-Wechsel nicht unbemerkt bricht. Report-Chat (`report-chat-route-handler.ts`) limitiert stattdessen korrekt per Report-Token selbst (robuster, keine IP-Abhängigkeit). | **PASS (mit dokumentierter Plattform-Abhängigkeit)** |
| 5 | XSS/Injection | Nur 1 Stelle mit `dangerouslySetInnerHTML` im gesamten Code (`src/app/layout.tsx`, JSON-LD strukturierte Daten) — `<` wird vor dem Einfügen escaped, Inhalt ist `application/ld+json` (kein ausführbares Skript, nicht durch `script-src`-CSP betroffen). Keine rohe SQL-String-Konkatenation gefunden — ausschliesslich Supabase-Query-Builder (parametrisiert). | **PASS** |
| 6 | Prompt-Injection aus externen Quellen | Bereits in PKG-7 (frühere Session) adressiert — siehe `docs/LAUNCH_V2_PLAN.md` PKG-7 und die entsprechenden Tests in `src/lib/ai/*.test.ts`. Hier nicht erneut vertieft, da bereits eigenständig geprüft. | **Bereits geprüft (PKG-7)** |
| 7 | Session-/Token-Sicherheit | Siehe #3 (Admin-Session) und #1/#2 (Report-Token). Beide solide. | **PASS** |
| 8 | Datenschutz in Logs/Analytics | `src/lib/analytics/events.ts`/`track.ts`/`trending-topics.ts` haben explizite Code-Kommentare und Struktur, die das Senden roher Fragetexte strukturell verhindern (nur definierte, nicht-identifizierende Event-Keys). Entspricht CLAUDE.md "no raw queries in analytics". | **PASS** |
| 9 | URL-Import/SSRF | Die DOI-Eingabe ("ich habe bereits eine Studie") validiert streng gegen ein DOI-Muster (`^10\.\d{4,9}\/\S+$`) und wird nur als `encodeURIComponent`-escapter Pfad-Teil an eine **fest kodierte** Crossref-API-URL angehängt (`src/lib/source-adapters/crossref.ts`) — kein nutzergesteuertes Ziel, kein SSRF-Vektor. Keine weitere URL-Import-Funktion im Produkt gefunden. | **PASS** |
| 10 | Missbrauch zur Erzeugung hoher KI-Kosten | Claim Auditor: 20/Tag/IP (siehe #4). Report-Chat: tokenbasiertes Tageslimit. Beide fail-open ohne `RATE_LIMIT_SECRET` gesetzt — **zu prüfen: ist `RATE_LIMIT_SECRET` in Produktion tatsächlich gesetzt?** (Siehe offener Punkt unten.) | **Teilweise geprüft — 1 offener Punkt** |

### Szenario 10 — Status

Erledigt (siehe Fund oben): `RATE_LIMIT_SECRET` war der fehlende Teil,
jetzt in Vercel Production gesetzt und per Redeploy live verifiziert. Alle
10 Szenarien damit **PASS** oder **PASS mit dokumentierter
Plattformabhängigkeit**.

**Weiterhin nicht durchgeführt (ausserhalb des Sandbox-Scopes):**
Live-Penetrationstests gegen die laufende Produktionsinstanz (nur
Code-Review); technischer Nachvollzug der Retention-/Löschprozesse (nur
Konfiguration geprüft, nicht ausgeführt) — beides kein S0/S1-Blocker, da
die zugrundeliegende Logik (Löschfunktion, Retention-Scheduler) bereits
durch Unit-/Integrationstests real abgedeckt ist.

## Testblock 6 — Payment/Report-Zustellung (12 Szenarien)

Vollständig in `docs/PAYMENT_DELIVERY_AUDIT.md`. Kernbefunde: echte
Idempotenz über eine Postgres-Primary-Key-Constraint auf
`stripe_webhook_events.id` (kein race-anfälliges Check-then-Insert);
`generateReportContent()` wirft nie, jeder Fehler führt zu `failed` +
Kunden-E-Mail statt stecken zu bleiben; ein täglicher Resend-Sweep fängt
den Fall ab, dass eine "ready"-Mail zwar verschickt, aber das Flag dafür
nie gesetzt wurde (z. B. durch Kill via `maxDuration`); Refund-Flow
real gegen die Stripe-API verifiziert, gegen Doppel-Refund abgesichert.
Ein kleiner, nicht-kritischer Fund (S3): wiederholtes Checkout-Abbrechen
erzeugt verwaiste `pending`-Payment-Zeilen (harmlos, keine Doppelbelastung)
— nicht behoben, da reine Datenhygiene ohne Kundenrisiko.
**Status: PASS.**

## Testblock 8 — Performance und Skalierbarkeit

Vollständig in `docs/PERFORMANCE_SCALABILITY_AUDIT.md`. Lighthouse-Werte
(lokal, Lab-Daten, nicht Produktions-Feld-Daten): Startseite 99-100/100,
Beispiel-Report 94/100. Echter Lasttest (autocannon, lokal, Concurrency
1/5/10/25): 0 Fehler, 0 Timeouts auf allen Stufen. **Ein kritischer,
nicht-technischer Fund:** Vercel läuft auf dem **Hobby-Plan**, dessen
Nutzungsbedingungen kommerzielle Nutzung ausdrücklich ausschliessen
("You shall only use the Services under a Hobby plan for your personal or
non-commercial use") — TEKMESIS verkauft Reports für CHF 9.90, ist damit
unzweifelhaft kommerziell. Vercel kann laut eigenen AGB Projekte auf dem
Hobby-Plan jederzeit ohne Vorwarnung abschalten. **Von Erwin bewusst noch
nicht freigegeben** ("Pro-Plan-Upgrade noch nicht freigeben", 2026-12-23) —
**einziger S1-Fund dieses gesamten Audits, der eine offene
Geschäftsrisiko-Entscheidung von Erwin braucht, kein technischer Mangel.**
**Status: PASS (technisch), S1 Geschäftsrisiko offen (Hosting-Plan).**

## Testblock 9 — Kosten und Wirtschaftlichkeit

Vollständig in `docs/ECONOMICS_AUDIT.md`. Variable Kosten pro Report ≈
CHF 0.65–0.85 (dominiert von der Stripe-Gebühr, nicht KI-Kosten),
Deckungsbeitrag ≈ CHF 9.20 (~93 %) — bestätigt die ursprüngliche
Produktentscheidung, das günstigste KI-Modell zu nutzen. Empfohlener
Ziel-CAC CHF 3–5 für einen ersten kontrollierten Markttest. Eine konkrete
Kostenoptimierung (Report-Wiederverwendung bei Wiederkäufen, 30-Tage-TTL)
wurde im Zuge dieses Audits auf Erwins Wunsch umgesetzt (siehe
`docs/reports/generate-report-content.ts`, Commit `456eba7`).
**Status: PASS.**

## Gesamtverdikt D5

**PASS, mit einem offenen Geschäftsrisiko (nicht technisch):** Sicherheit,
Zahlungsabwicklung und Wirtschaftlichkeit sind solide — keine S0/S1-Funde
in Code oder Architektur. Der einzige S1-Punkt ist der Vercel-Hobby-Plan
(Testblock 8), eine bewusste, noch offene Geschäftsentscheidung Erwins, kein
Defekt. Empfehlung: vor dem ersten echten, breiteren Marketingtest (nicht
zwingend vor einem sehr kleinen, kontrollierten Test) auf einen
kommerziell zulässigen Vercel-Plan wechseln.
