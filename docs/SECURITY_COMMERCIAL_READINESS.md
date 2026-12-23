# TEKMESIS – Security & Commercial Readiness (D5, laufend)

## 🔴 DRINGENDSTER FUND (bestätigt live in Produktion, noch nicht behoben)

**`RATE_LIMIT_SECRET` ist in der Vercel-Produktionsumgebung nicht gesetzt**
(per `filter_project_envs` auf `prj_K7kHUyfG0AJwPleu3iJpF7ZBhYlV` vollständig
geprüft — alle Env-Variablen aufgelistet, `RATE_LIMIT_SECRET` fehlt komplett).

`src/lib/security/rate-limit-key.ts::hashRateLimitKey()` gibt bei fehlendem
Secret bewusst `null` zurück, dokumentiert als Fail-Open-Verhalten ("same
graceful-degradation pattern as every other credential-gated feature"). Jede
Aufrufstelle behandelt `null` als "Rate Limiting deaktiviert":

- `/api/claim-audit` (Claim Auditor, 20/Tag/IP vorgesehen) — **aktuell
  unlimitiert**, jeder Aufruf löst einen echten Anthropic-Call aus.
- Topic-Subscribe — aktuell unlimitiert.
- Admin-Login — aktuell unlimitiert (zusätzliche Verteidigungsschicht fehlt,
  der HMAC-Secret-Check selbst bleibt aber intakt).
- Free-Search-Limit (`src/lib/security/check-free-search-limit.ts`, Default
  5/Tag/IP) — **verifiziert ebenfalls betroffen** (`if (!hashed) { return {
  allowed: true } }`, selbst als "fail open rather than break search"
  dokumentiert). Jede kostenlose Suche löst einen echten Multi-Quellen-Such-
  lauf aus (NCBI/Crossref/Europe PMC/OpenAlex) — aktuell ohne Tagesgrenze pro
  Besucher.

**Das ist Testblock-7-Szenario 10 ("Missbrauch zur Erzeugung hoher
KI-Kosten") — nicht theoretisch, sondern aktiv und live.**

**Fix (bereit, nur Freigabe fehlt):** `RATE_LIMIT_SECRET` als neuen,
zufälligen Secret-Wert in Vercel Production setzen, danach ein Redeploy des
aktuell laufenden Produktions-Commits auslösen (kein Codeänderung nötig, der
Code ist bereits korrekt und getestet — er braucht nur das Secret). Technisch
könnte ich das selbst ausführen (Vercel-Schreibzugriff vorhanden), habe es
aber bewusst **nicht** getan: CLAUDE.md listet "secret" ausdrücklich als
Grund, auf genau eine Bestätigung zu warten, und es wäre eine Produktions-
Änderung ausserhalb des für dieses Audit vereinbarten separaten Branches.
**Empfehlung: als Allererstes morgen freigeben**, unabhängig vom restlichen
Audit-Fortschritt — das Risiko ist unabhängig vom Score irgendeines Reports.


Status: **Arbeitsdokument, Testblock 7 teilweise abgeschlossen.** Wird im Laufe
des Final-Launch-Audits weiter ergänzt (Payment-Szenarien, Kostenmessung,
rechtliche Freigabeliste). Alle Befunde unten wurden am echten Produktionscode
verifiziert, nicht vermutet.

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

### Offener Punkt aus Szenario 10

`getRateLimiter()`/`hashRateLimitKey()` scheinen "fail open" zu sein, wenn
`RATE_LIMIT_SECRET` fehlt (mehrere Stellen zeigen `if (hashedKey) { ... }` —
ohne Secret vermutlich kein Hash, also keine Begrenzung). Muss in Produktion
per Vercel-Env-Check bestätigt werden, dass `RATE_LIMIT_SECRET` wirklich
gesetzt ist — sonst sind Claim Auditor und Topic-Subscribe faktisch
unlimitiert. Nicht aus dieser Sandbox heraus prüfbar (kein Supabase-/Vercel-
Env-Zugriff hier) — wird im Hauptsessions-Kontext (mit Vercel-MCP-Zugriff)
nachgeholt.

## Noch nicht geprüft (für den nächsten Durchlauf)

- Doppelte/verspätete Stripe-Webhook-Zustellung unter echter Last (Testblock 6).
- Vollständige Testmatrix der 10 benannten Security-Szenarien gegen eine
  laufende Instanz (bisher: Code-Review, keine Live-Penetrationstests).
- Retention/Löschprozesse technisch nachvollzogen (nur Config geprüft, nicht
  ausgeführt).
