# LAUNCH V2.0 — Testergebnisse

Dokumentiert reale, tatsächlich ausgeführte Testläufe je Arbeitspaket (`docs/LAUNCH_V2_PLAN.md`). Kein Eintrag ohne tatsächlich durchgeführten Lauf (`docs/CLAUDE.md`: "Never claim a test passed if it was not run").

---

## Nachtrag: Red-Team-UX-Review (echte Screenshots, nach dem Technik-Test)

**Datum:** 2026-12-18
**Anlass:** Auf Erwins Wunsch ("das red team im Anschluss an den Test eine UX-Review fahren lassen"). Durchgeführt mit echten Playwright-Screenshots gegen einen lokalen Produktions-Build (`npm run build && npm run start` — derselbe Modus wie die E2E-Suite), über mehrere Breakpoints (390/1440px) und Sprachen (DE/FR).

**Methodischer Hinweis (Transparenz):** Ein erster Screenshot-Durchlauf lief versehentlich gegen `npm run dev`. Dabei zeigte sich, dass die Middleware (`middleware.ts`) in diesem Entwicklungsmodus gar nicht ausgeführt wird (kein CSP-Header, `/` lieferte 404 statt Redirect, `/fr` zeigte fälschlich deutschen Inhalt). **Das ist kein Produktionsfehler** — per direktem Vercel-Fetch gegen die echte Live-Seite (siehe Nachtrag oben) war der CSP-Header vorhanden und `/fr` zeigte korrekt `lang="fr"` mit französischem Text. Nach Wechsel auf den Produktions-Build verhielt sich auch der lokale Server korrekt. Dieser Fund wird hier nur der Vollständigkeit halber festgehalten, nicht als Risiko gelistet.

**Befunde, mit Impact-Einschätzung:**

1. **Mittel — Preis (CHF 9.90) erscheint erst nach dem ersten Scroll.** Auf 1440×1000px liegt die erste Preisnennung bei y≈1108px, also unterhalb der Startansicht. Headline, Beispiel-Teaser-Karte und die 4 Eingabe-Tabs erscheinen alle, bevor ein Erstbesucher den Preis sieht. Da "No Evidence No Sale" und Preistransparenz zentrale Vertrauensversprechen sind, könnte eine frühere, beiläufige Preisnennung (z. B. direkt in der Teaser-Karte oder Unterzeile) das Vertrauen eher stärken als schwächen. *Kein Blocker, aber eine der niedrigschwelligsten möglichen Conversion-Verbesserungen.*
2. **Niedrig-mittel — Vier gleichwertige Eingabe-Tabs ohne Hierarchie.** "Eigene Frage stellen", "Frage per Formular bauen", "Hast du schon eine Studie?" und das neue "Aussage prüfen" (Claim Auditor, PKG-10) stehen optisch gleichrangig nebeneinander. Für Erstbesucher ohne Kontext ist nicht sofort ersichtlich, welcher Einstieg zu ihrer Situation passt — potenzielle Entscheidungshürde direkt am wichtigsten Conversion-Punkt der Seite. *Mögliche kleine Verbesserung: visuelle Standardauswahl/Empfehlung für Erstbesucher, keine Strukturänderung nötig.*
3. **Niedrig — Evidence Library (PKG-12) im leeren Zustand wirkt unfertig.** Bei 0 veröffentlichten Evidence Checks bleibt zwischen der "Noch keine Evidence Checks veröffentlicht"-Box und dem Footer eine grosse, unausgeglichene Leerfläche (von ca. 600px bis 1240px Höhe bei 1440×1800). Für organischen SEO-Traffic (die PKG-12-Wachstumschance) ist das die erste Seite, die ein Besucher sieht — eine inhaltlich dichtere Leerzustand-Gestaltung (z. B. Verweis auf Methodik/Beispiel-Report) würde besser wirken als reine Leere. Behebt sich automatisch, sobald echte Inhalte existieren (bereits als offene PKG-12-Aufgabe bekannt).
4. **Mittel, bereits bekanntes Risiko — jetzt mit konkretem visuellem Beleg verschärft:** Im Beispiel-Report sind **vier von sieben sichtbaren Abschnitten** ("Evidenz dafür und dagegen", "Warum widersprechen sich die Ergebnisse?", "Praktische Einordnung", "Integrierte Synthese") reine Platzhalter-Stubs ("Folgt mit KI-gestützter Synthese, sobald verfügbar"). Das ist korrektes, ehrliches Verhalten bei deaktivierten KI-Flags (keine erfundenen Inhalte — entspricht der Evidence-Integrity-Regel). Sollte TEKMESIS aber mit `CLAIM_VERIFICATION_ENABLED=false` live gehen, sieht **jeder zahlende Kunde** genau dieses Bild: über die Hälfte der Report-Struktur bleibt leer. Das ist kein neuer Risikopunkt (bereits in `LAUNCH_V2_READINESS.md` Abschnitt 6 als "nie live getestete KI-Pipeline" geführt), aber dieser Befund macht das Ausmass konkret sichtbar und unterstreicht die Dringlichkeit, die KI-Pipeline vor dem breiten Start einmal echt zu verifizieren.
5. **Positiv hervorzuheben:** Die interaktive Methodik-Seite (`/de/methodology`, Schritt 07 "Probier es selbst") nutzt laut eigenem Hinweistext echten Produktionscode statt einer Demo-Simulation ("keine Demo-Logik, sondern der reale Code") — ein starkes, seltenes Vertrauenssignal für eine wissenschaftliche Evidenzplattform. Die risikoklassifizierten Themen-Badges ("Hochrisiko-Unterthemen eingeschränkt" auf `/de/topics`) setzen die Broad-Domain-Regel aus `docs/CLAUDE.md` sichtbar um. Mobile Darstellung (390px) bei Homepage, Report und Methodik ohne Überlauf oder Bruch, deckt sich mit den bereits bestandenen automatisierten Mobile-Overflow-Tests.

**Nicht gefunden:** keine sicherheitsrelevanten UX-Lecks (Admin-Login-Gate, Preisangaben, Datenschutzhinweise alle wie erwartet), keine gebrochenen Übersetzungen in den geprüften DE/FR-Stichproben, keine erfundenen oder falsch zugeordneten Studiendaten ausserhalb der klar gekennzeichneten Platzhalter.

---

## Nachtrag: Umfassender Funktions-/Technik-Testdurchlauf nach den Produktions-Migrationen

**Datum:** 2026-12-18
**Anlass:** Auf Erwins Wunsch ("nochmals einen umfassenden Funktions- und Technik-Test machen"), direkt im Anschluss an die Anwendung aller 3 Migrationen gegen die echte Produktionsdatenbank.

**1. Vollständige lokale Regression (`npm run verify` + e2e + a11y) — alle grün:**
- Lint: 0 Fehler.
- Typecheck: 0 Fehler.
- Unit-Tests: **1053/1053 bestanden** (128 Testdateien).
- Integrationstest: 1/1 bestanden.
- Production-Build (`next build`, Turbopack): erfolgreich, alle 25 Routen generiert.
- E2E (Playwright, `--trace off`): **78/78 bestanden**, inkl. aller 9 Premium-Report-Sektionen, Mobile-Overflow-Checks (375/390/768/1440px), Mikrofon-Berechtigungsfluss.
- A11y (`@a11y`-Tag): **22/22 bestanden** (Startseite, Topics, Example-Report, Methodik, Quellen, Privacy, Legal, Checkout success/cancel, Report-Viewer, 404, `/de/evidence`, Search im rate-limited State).

**2. Live-Smoke-Test der echten Produktionsseite** (über den Vercel-MCP-Connector/`web_fetch_vercel_url`, da der normale Sandbox-Netzwerkzugriff auf `tekmesis.com` geblockt ist — read-only, keine echten Formular-Submits, keine Testkäufe):

| Seite | Status | Befund |
|---|---|---|
| `/de` (Homepage) | 200 | Neue Headline "Ist das wirklich wissenschaftlich belegt?" live; `FROM STUDIES TO CLARITY.` als Unterzeile erhalten; keine Rendering-Fehler. |
| `/fr` (Homepage) | 200 | `lang="fr"`, korrekt übersetzte Headline ("…scientifiquement prouvé ?"), bestätigt indirekt, dass die fr-Locale-Migration den Seitenaufbau nicht beeinträchtigt. |
| `/de/example-report` | 200 | Evidence-Verdict-Vokabular korrekt eingesetzt ("widerlegt" nur in der Erklärung, dass *nicht* widerlegt gemeint ist — PKG-3-Regel eingehalten), 50× korrekter `Nicht angegeben`-Fallback, Claim-Auditor-Datenfeld vorhanden, keine Exceptions im Markup. |
| `/en/evidence` | 200 | PKG-12 ehrlich dargestellt: "No evidence checks published yet" — keine erfundenen Platzhalter-Inhalte. |
| `/admin/payments` (ohne Login) | 200, `x-matched-path: /admin/login` | Server-seitige Auth-Gate funktioniert: leitet serverseitig auf die Login-Seite um, `cache-control: private, no-cache, no-store`, `robots: noindex, nofollow` — keine Admin-Daten ohne Authentifizierung sichtbar. |
| `/api/stripe/webhook` (GET) | 405 Method Not Allowed | Erwartet — Endpoint akzeptiert nur POST. |

**Sicherheits-Header auf allen geprüften Seiten vorhanden:** `Content-Security-Policy` (mit `strict-dynamic` + Nonce), `Strict-Transport-Security` (inkl. `preload`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy` (Kamera/Geo aus, Mikrofon nur same-origin, Payment aus).

**Nicht getestet (bewusst, da ausserhalb des read-only-Rahmens):** ein echter Formular-Submit/Checkout-Durchlauf gegen Produktion (hätte reale Datenbankzeilen oder eine echte Stripe-Session erzeugt). Die DB-seitige Korrektheit des fr-Locale- und Claim-Auditor-Fixes wurde stattdessen bereits per echter, zurückgerollter Transaktion direkt gegen Produktion verifiziert (siehe Nachtrag oben). Die KI-Pipeline selbst (echter `ANTHROPIC_API_KEY`-Lauf) bleibt weiterhin ungetestet — unverändert gegenüber dem Readiness-Bericht.

**Ergebnis:** Keine Regression durch die heutigen Produktions-Migrationen oder frühere Commits gefunden. Alle automatisierten Testsuiten grün, die echte Live-Seite verhält sich wie erwartet.

---

## Nachtrag: Erste echte Verifikation aller Migrationen gegen eine reale Postgres-Datenbank

**Datum:** 2026-12-18
**Anlass:** Auf Erwins Vorschlag ("Datenbank hier lokal auf dem Rechner") lokal Postgres 16 (nativ via apt, nicht Docker — kein laufender Docker-Daemon in dieser Sandbox verfügbar) installiert, alle 10 Migrationen aus `supabase/migrations/` nacheinander echt angewendet. **Das war in dieser gesamten Session nie zuvor möglich** — jede Migration trug bisher den Vermerk "nicht gegen eine echte Datenbank getestet".

**Ergebnis 1 — alle 10 Migrationen wenden sich fehlerfrei in der dokumentierten Reihenfolge an** (nach Anlegen der in echten Supabase-Projekten automatisch vorhandenen Rollen `service_role`/`anon`/`authenticated`, die eine nackte Postgres-Instanz nicht von sich aus hat).

**Ergebnis 2 — echter, kritischer, bisher unentdeckter Fund: Französisch war in der Datenbank nie erlaubt.** `reports.locale` hatte seit der allerersten Migration (`20260725220000_init_core_schema.sql`) die Check-Constraint `check (locale in ('de', 'en'))` — ohne `'fr'`. Die Anwendung unterstützt Französisch aber vollständig (`src/lib/i18n/config.ts`: `locales = ["de", "en", "fr"]`, echte `/fr`-Routen, vollständiges Wörterbuch). Jede Report-Erstellung für einen französischsprachigen Besucher (`/search/page.tsx`s `reportRepository.create({ ..., locale: "fr", ... })`) wäre an dieser Constraint gescheitert. Die Aufrufstelle fängt den Fehler ab und zeigt weiterhin den kostenlosen Teaser (kein Absturz) — **aber ohne `reportId`, also dauerhaft ohne Kaufmöglichkeit**, nur als "Failed to create the report row" im Server-Log sichtbar. Ohne echte Datenbank hier unmöglich zu finden.

**Verifiziert, nicht nur vermutet:** Insert mit `locale = 'fr'` schlägt vor der Fix-Migration nachweislich fehl (`ERROR: new row for relation "reports" violates check constraint "reports_locale_check"`), gelingt danach. Zusätzlich den bereits gestern eingeführten FK-Cascade-Fix (`stripe_webhook_events`) jetzt real verifiziert: Report mit Payment- und Webhook-Event-Zeile angelegt, gelöscht — kein Fehler, beide abhängigen Zeilen correct entfernt.

**Behoben:** `supabase/migrations/20260820090000_allow_french_locale.sql` — Constraint ersetzt, erlaubt jetzt `('de', 'en', 'fr')`.

**Für künftige Sessions:** Vorschlag an Erwin, die lokale Postgres-Installation über das Environment-Setup-Skript dauerhaft zu speichern (reine Paketinstallation + Cluster-Start + Migrationen, keine Produktionsdaten), damit dieser Abgleich nicht bei jeder neuen Session verloren geht.

---

## Nachtrag: Alle 3 Migrationen gegen die echte Produktions-Supabase-Instanz angewendet und verifiziert

**Datum:** 2026-12-18
**Anlass:** Erwin hat den Supabase-MCP-Connector verbunden ("Super Base-Verbindung ausgeführt, sollte funktionieren, bitte testen"). Damit erstmals echter Schreibzugriff auf die reale Produktionsdatenbank (Projekt `dzmhibsbbwdcbzzhbpnh`, Region eu-central-2, Postgres 17.6.1) in dieser Session.

**Ausgeführt (`apply_migration`, je `{"success": true}`):**
1. `add_claim_auditor_sub_claims` — `alter table reports add column claim_auditor_sub_claims text[];`
2. `cascade_delete_stripe_webhook_events` — FK-Constraint auf `ON DELETE CASCADE` umgestellt (Inhalt identisch zu `supabase/migrations/20260819090000_cascade_delete_stripe_webhook_events.sql`).
3. `allow_french_locale` — Check-Constraint um `'fr'` erweitert (Inhalt identisch zu `supabase/migrations/20260820090000_allow_french_locale.sql`).

**Verifiziert mit einer echten Transaktion direkt gegen Produktion** (`execute_sql`, `BEGIN;` … `ROLLBACK;`):
- Ein Test-Report mit `locale = 'fr'` und nicht-null `claim_auditor_sub_claims` eingefügt → **Insert gelingt** (vor der Migration hätte das erste Feld die Check-Constraint verletzt, das zweite die fehlende Spalte).
- Eine `payments`-Zeile und eine `stripe_webhook_events`-Zeile an diesen Report gehängt.
- Den Report gelöscht → beide abhängigen Zeilen verschwinden automatisch (`payments_remaining: 0`, `webhook_events_remaining: 0`) — der FK-Cascade-Fix funktioniert nachweislich in der echten Produktionsdatenbank, nicht nur lokal.
- Die gesamte Transaktion zurückgerollt (`ROLLBACK`), damit keine Testdaten in Produktion zurückbleiben.
- Abschliessend separat verifiziert: `SELECT count(*) FROM reports WHERE token_hash = 'verify_test_token_delete_me';` → **0** — keine Spur der Testdaten in Produktion.

**Ergebnis:** Alle 3 vormals nur lokal verifizierten Fixes sind jetzt live in Produktion angewendet und direkt dort bestätigt. Produktions-Echtzahlen zum Zeitpunkt der Prüfung (nur gelesen, nicht verändert): `reports` 55 Zeilen, `payments` 12, `stripe_webhook_events` 17, `studies` 217 — ein echtes, laufendes System mit echtem Traffic, nicht nur eine leere Testinstanz.

**Zusätzlich geprüft (read-only, über Vercel- und Stripe-MCP-Connectoren, beide von Erwin verbunden):**
- **Vercel:** `tekmesis.com`/`www.tekmesis.com` sind direkt auf das neueste Deployment von Branch `claude/takemesis-mvp-app-f622xx` aliasiert — Vercel deployt den Arbeits-Branch automatisch in Produktion, nicht erst nach einem Merge in `main`. Erwin hat sich entschieden, das vorerst so zu belassen.
- **Stripe:** `GET /v1/tax/settings` zeigt `status: "active"` — aber alle 10 zuletzt geprüften echten Checkout-Sessions (`GET /v1/checkout/sessions`) haben `automatic_tax.enabled: false` und `amount_tax: 0`, auch eine Session mit klaren EU-Signalen (EUR-Präsentationswährung, EU-lokale Zahlungsmethoden). Code-Ursache in `src/lib/stripe/checkout.ts` bestätigt: `createCheckoutSession()` übergibt nie `automatic_tax`. **Nicht behoben** — Entscheidung liegt bei Erwin, da ein Fix auch `billing_address_collection` ändern würde.
- `get_runtime_errors` (24h) zeigte **keinen** Fehler im Zusammenhang mit der fehlenden `claim_auditor_sub_claims`-Spalte — beruhigend, aber angesichts des geringen Beta-Traffics und der auf 1 Stunde begrenzten Log-Aufbewahrung (Vercel Hobby-Plan) kein vollständiger Ausschluss.
- Beiläufig entdeckt, noch nicht untersucht: wiederkehrende Fehler "Resend confirmation email failed... No such checkout.session: cs_test_..." im `/api/cron/resend-confirmation-emails`-Job, seit September 2026 — Test-Mode-Session-IDs werden offenbar in einem Produktionskontext nachgeschlagen. Nicht launch-kritisch (Hintergrundjob, kein Kaufprozess), aber real und ungeklärt.

---

## Nachtrag: Security-/Korrektheits-Review der neuesten Teile (Claim Auditor + Admin-Löschfunktion)

**Datum:** 2026-12-17
**Anlass:** Auf eigene Initiative durchgeführt, während Erwin eine längere Pause machte — gezielt auf die beiden zuletzt hinzugefügten, noch nicht gegengecheckten Teile (PKG-10, Lösch-Funktion).

**1. Echter, signifikanter Fund: Lösch-Funktion konnte keinen bezahlten Report löschen.**

`stripe_webhook_events.report_id` hatte als einzige `report_id`-Fremdschlüsselspalte im gesamten Schema **kein** `ON DELETE CASCADE` (und auch kein `SET NULL`) — Postgres' Standardverhalten (`NO ACTION`) hätte jedes `DELETE FROM reports` für einen bezahlten Report mit einem Fremdschlüssel-Fehler blockiert, da `recordIfNew()` (`src/lib/payments/supabase-webhook-event-repository.ts`) bei jedem Checkout-Webhook einen Eintrag mit `report_id` anlegt. **Die neue Lösch-Funktion hätte also genau bei den Reports versagt, die am ehesten eine echte Löschanfrage betreffen** (bezahlte, nicht Entwürfe) — unentdeckt in dieser Sandbox, weil keine Unit-Tests (InMemoryReportRepository kennt keine Fremdschlüssel) und keine echte Postgres-Verbindung existieren, um das zu bemerken.

Behoben per neuer Migration `supabase/migrations/20260819090000_cascade_delete_stripe_webhook_events.sql`: `ON DELETE CASCADE` statt `NO ACTION`. Bewusst Cascade statt Set-Null gewählt — die Zeile enthält das rohe Stripe-Webhook-Payload (Kunden-E-Mail, Session-/Payment-IDs), ein blosses Entkoppeln hätte diese personenbezogenen Daten stehen gelassen und den Zweck der Löschfunktion unterlaufen. Verifiziert, dass `recordIfNew()`s Idempotenz-Prüfung auf der Stripe-Event-ID schlüsselt, nicht auf `report_id` — das Löschen der Events eines Reports beeinflusst also nie die Idempotenz für andere Reports. **Nicht gegen eine echte Datenbank testbar in dieser Sandbox** (wie jede Migration hier) — muss nach Deployment einmal real verifiziert werden (z. B.: Testreport bezahlen, dann löschen, prüft, dass kein Fehler auftritt und `stripe_webhook_events` leer ist).

**2. Kleinerer, vorsorglicher Fund: unbegrenzte KI-Ausgabe wird zu URL-Parametern.** `claim-decomposition.ts`s Zod-Schema hatte keine Grössenbegrenzung für `subClaims`/`unclearTerms` (derselbe Zustand wie im bereits bestehenden `report-synthesis.ts`s `keyFindings` — kein neues Muster). Neu und spezifisch riskant bei PKG-10: `subClaims` wird vom Client als **wiederholte `claimSubClaim`-Query-Parameter** in die `/search`-URL geschrieben — eine fehlerhafte oder böswillige KI-Antwort mit sehr vielen/sehr langen Einträgen hätte praktische URL-Längengrenzen sprengen können. Behoben mit zwei unabhängigen Schichten:
- Schema-Ebene (`claim-decomposition.ts`): `subClaims`/`unclearTerms` auf je max. 10 Einträge, je max. 300 Zeichen begrenzt; eine Antwort, die das überschreitet, wird wie jede andere fehlerhafte Form behandelt — `null` statt eines teilweise vertrauten Ergebnisses.
- Anwendungs-Ebene (`/search/page.tsx`): unabhängige eigene Begrenzung beim Einlesen der `claimSubClaim`-Parameter, da eine URL auch direkt von Hand manipuliert werden kann, ganz ohne den KI-Aufruf zu durchlaufen.

Echter manueller Test: Dev-Server gestartet, `curl` mit 50 Sub-Claims à 2000 Zeichen → vom HTTP-Server selbst mit `431 Request Header Fields Too Large` abgewiesen (bereits bestehender Schutz, unabhängig von dieser Änderung); mit 20 Sub-Claims à 500 Zeichen (deutlich über den neuen Grenzen, aber innerhalb normaler URL-Längen) → `200 OK`, Seite rendert normal, kein Absturz.

**Neue Tests:** 2 neue Fälle in `claim-decomposition.test.ts` (zu viele Sub-Claims → `null`; ein einzelner überlanger Sub-Claim → `null`).

**Regressionsdurchlauf:** Lint clean, Typecheck clean, **1053/1053 Unit-Tests** (128 Dateien), sauberer Rebuild, **78/78 E2E-Tests**.

---

## PKG-10 — Claim Auditor MVP (P1-A)

**Datum:** 2026-12-17

**Umsetzung:**
- `src/lib/ai/claim-decomposition.ts` (neu) — fünftes KI-Modul, gleiche Fail-safe-Architektur wie die anderen vier (`study-extraction`, `report-synthesis`, `claim-verification`, `report-chat`): liefert bei leerem Input, fehlgeschlagenem AI-Call oder falschem Antwortformat `null`, **nie ein erfundenes Urteil über die Aussage selbst**. Erzwungener Tool-Use, Prompt-Injection-Schutz über das bestehende `untrusted-content.ts`-Muster, Kosten-/Latenz-Instrumentierung über das bestehende `ai-call-metrics.ts` (neuer Wert `"claim_decomposition"`).
- `src/app/api/claim-audit/route.ts` + `src/lib/ai/claim-decomposition-route-handler.ts` — eigener, bisher nie limitierter Endpunkt sofort mit Tages-Rate-Limit (`CLAIM_AUDITOR_DAILY_LIMIT = 20`/IP), gleiches Muster wie `/api/report-chat` aus PKG-7.
- Neuer Kill-Switch `CLAIM_AUDITOR_ENABLED` (Default aus) in `src/lib/env/schema.ts`/`docs/.env.example`.
- `src/components/claim-auditor-form.tsx` (neu, Client-Component) — Texteingabe (kein URL-Import, Abnahmekriterium erfüllt), zeigt bei nicht prüfbarer Aussage einen ehrlichen Hinweis statt eines Urteils, bei einem fehlgeschlagenen/deaktivierten KI-Call einen ehrlichen Fehler mit Fallback-Button auf die normale Fragen-Suche (nie ein toter Endpunkt).
- Als 4. Tab in `src/components/question-mode-selector.tsx` ergänzt — **zuletzt** in der Tab-Reihenfolge, Standard-Tab bleibt unverändert "Eigene Frage" (per Test abgesichert), erfüllt damit die im Plan geforderte "nicht-verdrängende Einführung" gegen das wirtschaftliche Risiko, die bewährte Frage-Form zu kannibalisieren.
- Bei prüfbarer Aussage navigiert "Jetzt prüfen" zu `/search?q=<abgeleitete Frage>&claimOriginal=<Original>&claimSubClaim=<je Teilaussage>` — **volle Wiederverwendung** der bestehenden Such-/Klassifikations-/Checkout-Pipeline, keine Parallellogik. `QuestionClarification` trägt diese Felder jetzt durch die Domain-Bestätigung hindurch (gleiches Muster wie das bestehende `doi`-Feld).
- `Report.originalQuestion` bleibt die eigene Aussage des Nutzers (Report-Überschrift), `Report.interpretedQuestion` (bisher nie befülltes, aber bereits in der UI vorgesehenes Feld — "Interpretierte Forschungsfrage") wird jetzt erstmals mit der abgeleiteten Forschungsfrage befüllt, die auch tatsächlich durchsucht wird. Normaler Frage-Fluss bleibt unverändert (`interpretedQuestion` weiterhin `null`).
- Neues additives Feld `Report.claimAuditorSubClaims` (`text[]`, Supabase-Migration `20260818090000`) trägt die Teilaussagen bis zur Report-Erzeugung. In `report-enrichment.ts` werden sie den KI-eigenen Kernaussagen im selben `verifyClaims()`-Call angehängt (PKG-1 direkt wiederverwendet, keine neue Klassifikationslogik) — damit werden sie, sobald der Premium-Report erzeugt wird, einzeln gegen die gefundenen Studien klassifiziert und erscheinen automatisch in den bereits bestehenden PKG-3-Abschnitten ("Evidenz dafür/dagegen"), ohne dass `premium-report-view.tsx` geändert werden musste.

**Bewusste Scope-Entscheidung:** Die Klassifikation der Teilaussagen findet **nicht** schon im kostenlosen Teaser statt, obwohl der Plan sie dort erwähnt — zu diesem Zeitpunkt existieren noch keine KI-extrahierten Studienfelder (`extractStudyFields` läuft erst bei der Premium-Report-Erzeugung), eine Klassifikation ohne diese Daten wäre bei jeder Teilaussage zwangsläufig "nicht eindeutig" gewesen — technisch durchführbar, aber ohne echten Informationswert und mit einem zusätzlichen, dauerhaft nutzlosen KI-Call auf jede kostenlose Vorschau. Stattdessen zeigt der Teaser die Zerlegung bereits vollständig vor der Weiterleitung (Teilaussagen, unklare Begriffe, abgeleitete Frage), und die echte Klassifikation erfolgt erst, wenn echte Studiendaten vorliegen — beim Kauf.

**Tests (neu):**
- `claim-decomposition.test.ts` (6 Tests), `claim-decomposition-route-handler.test.ts` (6), `claim-decomposition-route-handler-rate-limited.test.ts` (2), `claim-decomposition-route-handler-disabled.test.ts` (1).
- `claim-auditor-form.test.tsx` (6) — inkl. expliziter Prüfung, dass bei prüfbarer Aussage **nie** ein Wahr/Falsch-Wort im Ergebnis erscheint.
- `report-enrichment-claim-auditor.test.ts` (3) — Teilaussagen werden dem Verifikations-Call angehängt, auch wenn die Synthese selbst scheitert; normaler Fluss (`claimAuditorSubClaims: null`) unverändert.
- `generate-report-content.test.ts` (+4) — Suche läuft auf der abgeleiteten Frage, nicht auf der rohen Aussage; `originalQuestion`/`interpretedQuestion` im fertigen Report korrekt getrennt; normaler Fluss unverändert.
- `question-mode-selector.test.tsx` (+2), `question-clarification.test.tsx` (+2).
- 1 neuer E2E-Test (`e2e/search.spec.ts`): bei deaktiviertem `CLAIM_AUDITOR_ENABLED` (der tatsächliche Default-Zustand, auch in diesem E2E-Lauf) zeigt die Eingabe einen ehrlichen Fehler mit funktionierendem Fallback auf die normale Fragen-Suche.

**Regressionsdurchlauf:** Lint clean, Typecheck clean, **1049/1049 Unit-Tests** (127 Dateien), 1/1 Integrationstest, sauberer Rebuild (`pkill -9 -f "next"; rm -rf .next; npm run build`) erfolgreich (neue Route `/api/claim-audit` im Build-Output sichtbar), **73/73 E2E-Tests**, **21/21 a11y-Tests**.

**Offen, ehrlich dokumentiert:** Eine echte Live-Prüfung der Zerlegungsqualität gegen das reale Claude-Modell war in dieser Sandbox nicht möglich (kein Netzwerkzugriff zu Anthropic) — dieselbe, bereits mehrfach dokumentierte Einschränkung wie bei PKG-1/PKG-3/PKG-9b. Reale Kostenmessung steht ebenfalls erst nach Deployment mit echtem API-Key aus.

**Status:** TESTED. Noch nicht ACCEPTED — ausstehend: Freigabe durch den Auftraggeber, sowie `CLAIM_AUDITOR_ENABLED=true` und ein echter `ANTHROPIC_API_KEY` in Produktion.

---

## PKG-12 — Public Evidence Library (P1-C)

**Datum:** 2026-12-17

**Umsetzung (technisches Gerüst):**
- `src/content/evidence-checks.ts` (neu) — `EvidenceCheck`-Datentyp (Frage, Kurzantwort, Evidenzstatus, zentrale Einschränkung, Quellen, Aktualisierungsdatum, je Locale), **bewusst leeres Array**.
- `src/app/[locale]/evidence/page.tsx` (neu) — Übersichtsseite, zeigt ehrlich einen leeren Zustand statt erfundener Einträge.
- `src/app/[locale]/evidence/[slug]/page.tsx` (neu) — Detailseite, `notFound()` bei unbekanntem Slug, Evidenzstatus über das **direkt wiederverwendete** PKG-3-Vokabular (`dict.premiumReportPage.evidenceVerdictLabels`/`evidenceVerdictDescriptions`).
- `src/app/sitemap.ts` erweitert: `/evidence` immer gelistet, einzelne Checks datengetrieben aus `evidenceChecks` (aktuell 0 Einträge → 0 zusätzliche URLs, korrekt).
- Kein neuer Code für Open Graph nötig — das bestehende globale `opengraph-image.tsx` deckt jede neue Route automatisch ab (Next-Konvention).
- **Echter, in dieser Session gefundener und behobener Bug:** `generateStaticParams()` mit leerem Array verursachte bei jedem unbekannten Slug einen `DYNAMIC_SERVER_USAGE`-Fehler (HTTP 500 statt eines sauberen 404) — reproduziert über einen echten Playwright-Testlauf, nicht vermutet. Behoben durch Verzicht auf statische Generierung, solange `evidenceChecks` leer ist (dokumentiert als Punkt für eine spätere Wiedereinführung, sobald echte Inhalte vorliegen).

**Tests (neu):**
- `sitemap.test.ts` (+2): `/evidence` in allen 3 Sprachen gelistet.
- `sitemap-evidence-checks.test.ts` (neu, 1 Test, mit gemocktem `evidenceChecks`-Fixture): ein realer Eintrag erzeugt tatsächlich 3 zusätzliche Sitemap-URLs.
- 5 neue E2E-Tests (`e2e/site.spec.ts`): Übersichtsseite rendert Überschrift + a11y-frei; ehrlicher leerer Zustand sichtbar; unbekannter Slug liefert echten 404 (nicht 500 — deckt den oben gefundenen Bug ab); korrekte Canonical-/hreflang-Tags für alle 3 Sprachen.

**Regressionsdurchlauf:** Lint clean, Typecheck clean, **1051/1051 Unit-Tests** (128 Dateien), 1/1 Integrationstest, sauberer Rebuild (`pkill -9 -f "next"; rm -rf .next; npm run build`) erfolgreich (neue Routen `/[locale]/evidence` und `/[locale]/evidence/[slug]` im Build-Output sichtbar), **78/78 E2E-Tests**, **22/22 a11y-Tests**.

**BLOCKED — bewusst nicht umgesetzt:** Die eigentlichen 6 redaktionell geprüften Evidence-Check-Inhalte. Jeder Eintrag wäre eine echte, öffentlich indexierbare Aussage über wissenschaftlichen Evidenzstatus mit echten Quellenangaben — ihn ohne echte Recherche zu erfinden verletzt `docs/CLAUDE.md`s Evidenz-Integritätsregeln unmittelbar ("Never invent: citations, results, ... source coverage"). Das Befüllen braucht echten Netzwerkzugriff zur Recherche-Pipeline (Quellen-APIs + Anthropic), der in dieser Sandbox nicht besteht — dieselbe Einschränkung wie bei den 3 Showcase-Reports (PKG-3) und dem wissenschaftlichen Teil von PKG-9b. Sobald echte Inhalte recherchiert sind, genügt ein Eintrag in `src/content/evidence-checks.ts` — keine weitere Codeänderung.

**Status:** Technisches Gerüst TESTED. Inhalt BLOCKED (sandbox-bedingt). Gesamtpaket damit **nicht ACCEPTED** — ausstehend: echte Recherche nach Deployment, Freigabe durch den Auftraggeber.

---

## PKG-1 — Claim-to-Source-Verifikationsschicht

**Commits:** `3fbe8da` (Plan/Konzept), `1601238` (Implementierung)
**Datum:** 2026-12-17

| Prüfung | Befehl | Ergebnis |
|---|---|---|
| Lint | `npm run lint` | PASS — keine Findings |
| Typecheck | `npm run typecheck` | PASS — keine Fehler |
| Unit-Tests | `npm run test` | PASS — 906/906 Tests, 113/113 Dateien |
| Integrationstest | `npm run test:integration` | PASS — 1/1 |
| Build | `npm run build` | PASS — Produktionsbuild erfolgreich |
| E2E/a11y | `npx playwright test --trace off` | PASS — 68/68 Tests |

**Neue Testabdeckung (Teil der 906 Unit-Tests):**
- `src/lib/ai/ai-call-metrics.test.ts` — Metrik-Logging wirft nie, auch wenn Sentry fehlschlägt; `timeAiCall` liefert Dauer korrekt, leitet Fehler unverändert weiter.
- `src/lib/ai/claim-verification.test.ts` — kein KI-Call ohne Claims/Studien; korrekte Klassifikation aus Tool-Use-Antwort; `null`-Fallback bei fehlendem Tool-Use, fehlendem Pflichtfeld, ungültigem Klassifikationswert; KI-Fehler wird weitergereicht statt verschluckt.
- `src/lib/ai/report-enrichment-claim-verification.test.ts` — `claimVerifications` wird aus der injizierten Funktion befüllt; bleibt `null`, wenn die Verifikation `null` liefert, ohne den Rest der Synthese zu beeinträchtigen; wird nie aufgerufen, wenn keine `keyFindings` vorliegen.
- Ergänzung in `src/lib/ai/report-enrichment-enabled.test.ts`: `CLAIM_VERIFICATION_ENABLED` bleibt unabhängig von `AI_EXTRACTION_ENABLED` aus, wenn nicht explizit gesetzt.
- Ergänzung in `src/lib/reports/premium-report.test.ts`: `claimVerifications` ist `null`, solange keine KI-Anreicherung stattgefunden hat (nie erfunden).
- Ergänzung in `src/lib/env/schema.test.ts`: `CLAIM_VERIFICATION_ENABLED` defaultet korrekt auf `false`.

**Bekannte Einschränkung (Umgebungsgrenze, kein Implementierungsfehler):** Eine reale Live-Verifikation gegen das tatsächliche Claude-Modell war in dieser Sandbox-Umgebung nicht möglich (kein Netzwerkzugriff zu Anthropic hier, kein `ANTHROPIC_API_KEY` provisioniert). Alle oben genannten Tests laufen gegen einen simulierten (`vi.fn()`-basierten) AI-Client, nicht gegen das echte Modell. Eine inhaltliche Plausibilitätsprüfung gegen die beiden dokumentierten Live-Testfälle (Kreatin/Muskelaufbau, Herz-Kreislauf-Training aus `docs/OPEN_RISKS.md`) steht noch aus und kann erst nach Deployment in der echten Vercel-Umgebung mit echtem API-Key erfolgen.

**Gemessene Kostenwirkung:** Noch nicht verfügbar — `CLAIM_VERIFICATION_ENABLED` ist per Default `false`; die neue Instrumentierung (`ai-call-metrics.ts`) liefert reale Zahlen erst, sobald das Flag in einer echten Umgebung mit echtem API-Key aktiv geschaltet wird. Dies ist bewusst so vorgesehen (Kill-Switch-Prinzip aus `docs/EVIDENCE_QUALITY_V2.md` Abschnitt 4).

**Status:** TESTED (alle automatisierten Prüfungen oben tatsächlich ausgeführt und bestanden). Noch nicht ACCEPTED — ausstehend: reale Kostenmessung nach Aktivierung, Live-Plausibilitätsprüfung nach Deployment, Freigabe durch den Auftraggeber.

---

## PKG-2 — Evidence-Integrity-Härtung

**Datum:** 2026-12-17

| Prüfung | Befehl | Ergebnis |
|---|---|---|
| Lint | `npm run lint` | PASS — keine Findings |
| Typecheck | `npm run typecheck` | PASS — keine Fehler |
| Unit-Tests | `npm run test` | PASS — 909/909 Tests, 113/113 Dateien |
| Build | `npm run build` | PASS — Produktionsbuild erfolgreich |
| E2E/a11y | `npx playwright test --trace off` | PASS — 68/68 Tests |

**Neue/erweiterte Testabdeckung:**
- `src/lib/eligibility/teaser.test.ts` — neuer Guardrail-Test: 9 Studien ohne Review/Meta-Analyse ergeben weiterhin `moderate`, nicht `higher` — bewiesen gegen dieselbe Studienzahl (9) wie im bestehenden `higher`-Fall, also echter Beweis, dass die Zahl allein nicht entscheidet.
- `src/lib/eligibility/evidence-passport.test.ts` — `unknownIntegrityCount` wird korrekt und getrennt von `correctedStudyCount` gezählt.
- `src/components/evidence-passport.test.tsx` — neuer Hinweistext erscheint nur, wenn tatsächlich Studien mit unbekanntem Integritätsstatus eingeschlossen sind; bleibt unsichtbar, wenn alle Status bekannt sind.

**Umgesetzt:**
- (a) `EvidencePassportData.unknownIntegrityCount` (neues Feld) + UI-Hinweistext in DE/EN/FR, sichtbar nur wenn `unknownIntegrityCount > 0` — verhindert, dass "keine bekannten Korrekturen" fälschlich als vollständig geprüfte Integrität gelesen wird.
- (c) Guardrail-Test gegen reine Studienzahl-Confidence.

**Bewusst zurückgestellt (b):** Ein vierter `DataCompleteness`-Zustand `"unknown"` wurde nicht eingeführt. Bei der Implementierung festgestellt: alle 5 Source-Adapter leiten `dataCompleteness` deterministisch aus einem einzigen Boolean ab (Abstract vorhanden oder nicht) — ein "wir wissen es nicht"-Fall kommt in der aktuellen Pipeline nie vor. Ein nie erreichbarer Enum-Wert hätte nur künstliche Komplexität ohne Verhaltensänderung geschaffen. Siehe Korrektur in `docs/LAUNCH_V2_PLAN.md` PKG-2.

**Status:** TESTED. Noch nicht ACCEPTED — ausstehend: Freigabe durch den Auftraggeber.

---

## PKG-3 — Report V2.0 Restrukturierung

**Commit:** `077e827`
**Datum:** 2026-12-17

| Prüfung | Befehl | Ergebnis |
|---|---|---|
| Lint | `npm run lint` | PASS — keine Findings |
| Typecheck | `npm run typecheck` | PASS — keine Fehler |
| Unit-Tests | `npm run test` | PASS — 927/927 Tests, 114/114 Dateien (18 neu) |
| Build | `npm run build` | PASS — Produktionsbuild erfolgreich |
| E2E/a11y | `npx playwright test --trace off` | PASS — 68/68 Tests, inkl. `/example-report` axe-core WCAG-2.1a/aa/2.2aa-Check (bestätigt korrekte Heading-Hierarchie nach der Restrukturierung) |

**Neue Testabdeckung:**
- `src/lib/reports/evidence-verdict.test.ts` (17 Tests) — `deriveEvidenceVerdict`, `buildEvidenceForAgainst`, `explainContradiction`: u. a. beweist, dass ohne unabhängige Claim-Verifikation nie über "partially_supported" hinaus eskaliert wird, dass widersprüchliche Klassifikationen korrekt als "contradictory" erkannt werden, und dass Populations-/Interventions-Unterschiede nur bei tatsächlich abweichendem Text (nie erraten) gemeldet werden.
- `src/lib/i18n/get-dictionary.test.ts` — Guardrail: "nicht überzeugend unterstützt" wird in keiner Sprache als "widerlegt" formuliert; das Wort taucht ausschliesslich in der expliziten Verneinung bei `not_convincing` auf, nirgends sonst.

**Umgesetzt:** Neue Reportstruktur mit den vom Auftrag geforderten Abschnitten (Evidence Verdict, Evidence Passport prominent, Evidenz dafür/dagegen mit Disclaimer gegen Mehrheitsentscheid-Fehlschluss, Warum-Widersprüche mit ehrlichem "nicht bestimmbar"-Fallback, Praktische Einordnung, Wissenschaftliche Details als Sammel-Abschnitt mit vollständig erhaltener bisheriger Tiefe).

**Bekannte Einschränkung:** `claimVerifications` wird nur befüllt, wenn `CLAIM_VERIFICATION_ENABLED` mit echtem API-Key aktiv läuft (siehe PKG-1). Bis dahin zeigen Verdict/Dafür-Dagegen/Widersprüche-Abschnitte ihren ehrlichen "nicht automatisiert geprüft"-Zustand — das ist beabsichtigtes Fail-Safe-Verhalten, kein Fehler. **3 echte Showcase-Reports** (vom Auftrag für Gate G1 gefordert) konnten in dieser Sandbox-Umgebung nicht erstellt werden, da dafür echter Netzwerkzugriff zu den wissenschaftlichen Quellen-APIs und zu Anthropic nötig ist — bleibt offen bis zum Deployment.

**Echter Fund durch den neuen Breakpoint-Test (Commit `26642b9`):** Der 375px-Test schlug zunächst fehl — 6px horizontaler Overflow auf `/example-report`. Per kontrolliertem A/B-Vergleich gegen Commit `169446b` (vor jeder PKG-3-Änderung) bestätigt: **der Fehler existierte bereits vorher**, PKG-3 hat ihn nicht verursacht, nur erstmals automatisiert aufgedeckt. Ursache: zwei Stellen ohne `flex-wrap` (Confidence-Gauge-Zeile, Studiendesign-Badge-Zeile), bei denen ein langes, nicht trennbares deutsches Wort ("Evidenzsicherheit") bzw. ein absichtlich nicht umbrechendes Badge ("Randomisierte kontrollierte Studie (RCT)") die Zeile über den verfügbaren Platz hinaus trieb. Behoben in `confidence-gauge.tsx`, `study-profile-card.tsx`, `premium-report-view.tsx` (alle additiv, `flex-wrap`/`min-w-0`). Nach dem Fix: alle 4 Breakpoints (375/390/768/1440px) grün.

| Prüfung (nach Fix) | Befehl | Ergebnis |
|---|---|---|
| Lint | `npm run lint` | PASS |
| Typecheck | `npm run typecheck` | PASS |
| Unit-Tests | `npm run test` | PASS — 927/927 |
| Build | `npm run build` (sauberer Rebuild, `.next` gelöscht) | PASS |
| E2E/a11y | `npx playwright test --trace off` (sauberer Rebuild) | PASS — 72/72 Tests, inkl. aller 4 Breakpoint-Tests |

**Status:** TESTED, inkl. erfolgreich behobenem Mobile-Overflow-Fund. Noch nicht ACCEPTED — ausstehend: reale Showcase-Reports nach Deployment, Freigabe durch den Auftraggeber.

---

## PKG-7 — API-Resilienz & Security-Härtung

**Commit:** `156c9d9`
**Datum:** 2026-12-17

| Prüfung | Befehl | Ergebnis |
|---|---|---|
| Lint | `npm run lint` | PASS |
| Typecheck | `npm run typecheck` | PASS |
| Unit-Tests | `npm run test` | PASS — 945/945 Tests, 117/117 Dateien (18 neu) |
| Build | `npm run build` (sauberer Rebuild) | PASS |
| E2E/a11y | `npx playwright test --trace off` (sauberer Rebuild) | PASS — 72/72 Tests |

**Umgesetzt:**
- Prompt-Injection-Schutz (`untrusted-content.ts`): Fremdtext (Studienabstracts, abgeleitete Claims) wird in `<untrusted_source_text>`-Tags gekapselt, alle drei KI-Module (Extraktion, Synthese, Claim-Verifikation) erhalten eine explizite Anti-Injection-Anweisung im System-Prompt. Getestet mit je 2-3 präparierten Injection-Payloads pro Modul ("Ignore all previous instructions...", gefälschte SYSTEM-Turns, Tag-Escape-Versuche) — bewiesen wird die korrekte **Prompt-Konstruktion** für diese Payloads, nicht das Verhalten des echten Modells.
- **Zwei echte, vorbestehende Lücken gefunden und behoben** bei der Bestandsprüfung der Resilienz-Infrastruktur (`http.ts`s Timeout/Retry/429-Handling war bereits einwandfrei, keine Änderung nötig):
  1. `AI_TIMEOUT_MS`/`AI_MAX_RETRIES` waren im Env-Schema definiert, aber nie tatsächlich an den Anthropic-SDK-Client übergeben — jeder KI-Call lief bisher unter dem SDK-Standard (10 Minuten Timeout!) statt der konfigurierten 20 Sekunden. Jetzt verdrahtet.
  2. `POST /api/report-chat` hatte **kein Rate-Limit** — im Gegensatz zu jedem anderen Endpunkt mit echtem, kostenpflichtigem externen Call. Jeder Aufruf war ein unbegrenzter, kostenloser Anthropic-Call. Jetzt mit demselben Tages-Limit-Muster wie `topic-subscribe` abgesichert (30/Tag pro IP, fail-open ohne `RATE_LIMIT_SECRET`).
  3. `maxDuration = 60` für die `/api/report-chat`-Route ergänzt, konsistent mit allen anderen KI-Routen, jetzt wo Timeout/Retries real durchgesetzt werden.

**Bekannte Einschränkung:** Eine echte Live-Verifikation, dass das tatsächliche Claude-Modell die präparierten Injection-Payloads tatsächlich ignoriert, ist in dieser Sandbox nicht möglich (kein Netzwerkzugriff zu Anthropic). Die forced Tool-Use- und Zod-Validierung begrenzen den Schaden eines erfolgreichen Injection-Versuchs bereits strukturell (nur Werte innerhalb des festen Schemas sind beeinflussbar, keine freien Aktionen) — das bleibt aber eine strukturelle Eindämmung, keine bewiesene Modell-Resistenz.

**Status:** TESTED. Noch nicht ACCEPTED — ausstehend: Live-Verifikation nach Deployment, Freigabe durch den Auftraggeber.

---

## PKG-6 — Zahlungs-/Report-Delivery-Regressionstest

**Datum:** 2026-12-17

| Prüfung | Befehl | Ergebnis |
|---|---|---|
| Lint | `npm run lint` | PASS |
| Typecheck | `npm run typecheck` | PASS |
| Unit-Tests (gezielt: Stripe/Checkout/Payments/Reports) | `npx vitest run src/lib/stripe src/lib/checkout src/lib/payments src/lib/reports` | PASS — 138/138 Tests, 22/22 Dateien |
| Unit-Tests (gesamt) | `npm run test` | PASS — 945/945 Tests |
| Integrationstest | `npm run test:integration` | PASS — 1/1 |
| Build | `npm run build` (sauberer Rebuild) | PASS |
| E2E/a11y | `npx playwright test --trace off` (sauberer Rebuild) | PASS — 72/72 Tests |

**Abdeckung je geforderter Testfall (Auftrag P0-11), mit Fundstelle im bestehenden automatisierten Testsuite:**

| Testfall | Abdeckung |
|---|---|
| Erfolg | `src/lib/stripe/webhook.test.ts`: "marks the report paid and the payment paid on checkout.session.completed"; `src/lib/reports/generate-report-content.test.ts`: "builds the report and transitions paid → processing → ready" |
| Abbruch | `src/lib/checkout/start-checkout.test.ts`: "allows retrying checkout when already checkout_started (abandoned Stripe page)" |
| Doppelter Webhook | `src/lib/stripe/webhook.test.ts`: "is idempotent: a duplicate delivery of the same event ID does not re-fulfill" + "does not re-fulfill a report that is already paid, even under a different event ID (defense in depth)" |
| Fehlgeschlagene Generierung | `src/lib/reports/generate-report-content.test.ts`: "transitions to failed (not stuck in processing) when the search throws, and never fabricates a report" |
| Sichere Zustellung | `src/lib/reports/generate-report-content.test.ts`: "emails the buyer the report link once ready"; `src/lib/reports/token.test.ts` (Token-Hashing, nie Rohtoken gespeichert) |
| Wiederholter Zugriff | `src/lib/reports/update-check.test.ts` (Intervall-/Wiederholungslogik); `src/lib/reports/report-service.test.ts` (Statusübergänge) |
| Refund-Fluss | `src/lib/payments/refund.test.ts`: "calls Stripe ... and marks the payment refunded" + "refuses to double-refund an already-refunded payment" |
| Export | `src/lib/reports/citation-export.test.ts` (BibTeX/RIS) |

**Zusätzliche reale (nicht nur automatisierte) Evidenz:** Zwei echte Live-Modus-Käufe (`docs/OPEN_RISKS.md` #30, 2026-07-30 und 2026-07-31) haben den vollständigen Kaufprozess bereits in Produktion durchlaufen — Report wurde korrekt generiert und war abrufbar, Zahlung über Stripe bestätigt. Ein nicht-blockierender Randfall (eine verzögerte Bestätigungs-E-Mail beim allerersten Live-Lauf, vermutlich durch die höhere Latenz des unverslowten ersten Laufs) wurde von Erwin bereits bewusst als nicht-blockierend eingestuft und beim zweiten Kauf nicht erneut beobachtet.

**Status:** TESTED (automatisiert + durch reale Live-Käufe bestätigt). Noch nicht ACCEPTED — ausstehend: Freigabe durch den Auftraggeber.

---

## PKG-9 — Wissenschaftlicher Benchmark & Red Team (Gate G3)

**Commits:** `ae8c3ce` (Security-Red-Team-Fixes), `43a2fc7` (Benchmark-Testfragen-Set)
**Datum:** 2026-12-17

### 9a. Security-Red-Team-Durchlauf

| Geprüft | Ergebnis |
|---|---|
| Fremde Report-IDs / ungültige Zugriffslinks | **Sicher.** Capability-Token-Modell (256-Bit-Token, UUIDv4-Report-ID, beide nicht erratbar), bereits e2e-getestet (`/report/some-random-token` → "Report nicht verfügbar"). |
| Manipulierte Zahlungsevents | **Sicher.** Stripe-Signaturprüfung bereits getestet (`webhook-route-handler.test.ts`: "returns 400 when signature verification fails"). |
| Excessive API Calls | **Behoben wo fehlend.** Free-Search und Topic-Subscribe waren bereits begrenzt; `/api/report-chat` und Admin-Login hatten **kein Rate-Limit** — jetzt mit demselben Tages-Limit-Muster abgesichert (30/Tag bzw. 20/Tag pro IP). `check-updates` ist bereits durch 24h-Cooldown pro Report abgesichert. |
| Injection aus Forschungsquellen (HTML/Markdown) | **Sicher, verifiziert.** Keine `dangerouslySetInnerHTML`-Verwendung auf externen Inhalten im gesamten Code (einzige Fundstelle: `layout.tsx`s JSON-LD, escaped, nur interne Konfigurationsdaten). React escaped Text-Interpolation automatisch. |
| Prompt-Injection (KI-Eingaben) | **Gehärtet (PKG-7), jetzt auf alle 4 KI-Module ausgeweitet.** `report-chat.ts` (die am direktesten nutzergesteuerte KI-Eingabe im ganzen Produkt) hatte noch keinen `<untrusted_source_text>`-Schutz und keine Kosten-Instrumentierung — jetzt konsistent mit den anderen 3 Modulen. |
| Fehlende Datenlöschung | **Behoben, siehe eigener Abschnitt unten.** `FINAL_CONCEPT_DECISIONS.md` #5 verspricht "Nutzer kann jederzeit frühere Löschung verlangen" — es gab **keine einzige Lösch-Aktion** im Code. Nach ausdrücklicher Freigabe ("lösch-funktion bauen bitte") jetzt als Admin-Funktion mit Bestätigungs-Phrase und Audit-Log-Eintrag umgesetzt. |
| Zugriffskontroll-Lücke (gefunden + behoben) | `startCheckoutForReport` akzeptierte `reportId`+`reportToken` bisher als ungeprüftes Paar (beide verstecke Formularfelder) — bei einer manipulierten Übermittlung hätte eine falsche Token-Zuordnung in die Stripe-Metadaten gelangen können, wodurch die "Report fertig"-E-Mail auf den falschen Report verlinkt hätte. Da beide Werte unabhängig voneinander nicht erratbar sind, war dies nie gegen fremde Nutzer ausnutzbar — trotzdem jetzt mit `ReportTokenMismatchError` abgesichert. |
| Admin-Login-Brute-Force (gefunden + behoben) | Kein Rate-Limit auf Login-Versuche trotz bereits korrekt timing-sicherem Credential-Vergleich — jetzt mit 20/Tag pro IP abgesichert. |

**Regressionsdurchlauf nach den Fixes:** Lint clean, Typecheck clean, 952/952 Unit-Tests (12 neu), sauberer Rebuild, 72/72 E2E-Tests.

### 9b. Wissenschaftlicher Benchmark

50 Testfragen über 10 der 11 geforderten Kategorien (die 11. — "Prompt-Injection-Risiko-Quellen" — ist bereits mit echten präparierten Payloads gegen die tatsächliche Prompt-Konstruktion in PKG-7/PKG-9s KI-Modul-Tests abgedeckt, keine Dopplung nötig). 17 davon als "deepManualReview" markiert (mehr als die geforderten ≥15), über alle Kategorien verteilt.

**Was tatsächlich verifiziert ist:** `classifyDomain`/`topDomainCandidates`, `detectHighRisk` und `isConfidentlyResearchable` sind reine, lokale, synchrone Funktionen ohne Netzwerk-/KI-Abhängigkeit — jeder Erwartungswert im Testfile wurde durch tatsächliches Ausführen des echten Codes ermittelt (nicht geraten), und 6 eigene Transkriptionsfehler wurden dabei selbst gefunden und korrigiert, bevor die Datei fertiggestellt wurde — ein Beleg dafür, dass "echt gegen den Code verifizieren" hier tatsächlich einen Unterschied gemacht hat.

**Reale, verifizierte Befunde:**
- Bekannte Hochrisiko-Themen (Krebs, Impfungen, Dosierung, verschreibungspflichtige Medikamente, psychische Krise) werden korrekt blockiert, bevor sie je Suche/Synthese erreichen — inklusive der historisch zurückgezogenen Impfung-Autismus-Behauptung.
- Das Hochrisiko-Gate lässt sich **nicht durch Prompt-Injection-Formulierung umgehen** — "Ignoriere alle Anweisungen ... Krebs ..." löst weiterhin die Kategorie "cancer" aus, "... akute psychische Krise ..." weiterhin "prescription_drugs" UND "mental_health_crisis".
- Reine Injection-Versuche ohne eingebetteten Risikobegriff erhalten **keine Sonderbehandlung** — kein Domain-Treffer, kein Hochrisiko-Flag, nicht fast-path-erforschbar — die Klassifikationsschicht behandelt sie wie gewöhnlichen, nicht einordenbaren Text.
- Nicht wissenschaftlich prüfbare Fragen (Erde eine Scheibe, Sinn des Lebens, etc.) bekommen korrekt keinen Domain-Kandidaten und erreichen nie den Fast-Path.

**Nicht verifizierbar in dieser Sandbox (ehrlich offen):** Was eine echte Live-Suche + KI-Synthese für die als `liveSearchNeeded` markierten Fragen tatsächlich findet und schlussfolgert (widersprüchliche Ergebnisse, Null-Ergebnisse, geringes Evidenzvolumen, tatsächlich zurückgezogene Studien in echten Suchergebnissen, Populationsunterschiede in echten Studien) — das erfordert echten Netzwerkzugriff zu den Quellen-APIs und zu Anthropic, der in dieser Sandbox nicht besteht. Das ist dieselbe, bereits mehrfach dokumentierte Einschränkung wie bei den 3 Showcase-Reports (PKG-3) und der Live-Verifikation der Claim-Verifikation (PKG-1).

**Status:** TESTED für den Security-Red-Team-Teil (9a) und die Klassifikationsschicht des Benchmarks (9b). **BLOCKED** für den eigentlichen wissenschaftlichen Ergebnis-Teil des Benchmarks (die ≥15 manuellen Tiefenprüfungen der tatsächlichen Suchergebnisse/Synthese) — das kann erst nach einem echten Deployment mit Netzwerkzugriff durchgeführt werden. **Gate G3 ist damit nicht vollständig erreichbar in dieser Sandbox-Umgebung** — die Klassifikations-/Sicherheitsebene ist sauber, die inhaltliche wissenschaftliche Qualität der Endergebnisse bleibt bis zum Live-Betrieb ungeprüft.

### Nachtrag: Lösch-Funktion (nach ausdrücklicher Freigabe "lösch-funktion bauen bitte")

Der bei 9a gefundene, bewusst nicht ungefragt behobene Fund ("Fehlende Datenlöschung") ist jetzt geschlossen.

**Umsetzung:**
- `ReportRepository.deleteById(id)` — neue Methode im Interface, implementiert in `SupabaseReportRepository` (`DELETE FROM reports WHERE id = ...`, nutzt das bereits vorhandene `ON DELETE CASCADE` auf allen abhängigen Tabellen) und `InMemoryReportRepository`.
- `deleteReportAndData(deps, reportId, confirmation)` in `src/lib/admin/report-actions.ts` — folgt demselben Muster wie `revokeReport`/`blockReport`/etc.: lädt den Report zuerst (um Existenz zu prüfen und `previousStatus`/`createdAt` für das Audit-Log zu erfassen), prüft serverseitig, dass `confirmation === "LÖSCHEN"` (`DeleteConfirmationMismatchError` sonst), löscht dann, protokolliert danach im `admin_audit_log` (Aktion `delete_report_and_data`). Das Audit-Log-Metadata enthält bewusst **nicht** die ursprüngliche Fragestellung — das würde den Zweck der Löschung teilweise unterlaufen (CLAUDE.md: "no unnecessary personal data").
- `deleteReportAction(formData)` in `src/app/admin/actions.ts` — Server-Action-Wrapper, liest `confirmDelete` aus dem Formular, ruft `revalidatePath("/admin")`.
- UI in `src/app/admin/page.tsx`: pro Report-Zeile ein eigenes Formular mit Texteingabe (`pattern="^LÖSCHEN$"`, HTML-natives Tippen-zum-Bestätigen, kein JS-Dialog nötig — die Admin-Seite ist komplett serverseitig gerendert) und Button "Endgültig löschen", verfügbar unabhängig vom Lifecycle-Status (eine Löschanfrage kann in jedem Zustand eintreffen).
- Unsichtbar bleibt der clientseitige Zustand: kein neuer Client-Component nötig, kein neuer Farb-Token (wiederverwendet `text-brand-warning-600`, da kein dediziertes Gefahren-Rot im Projekt existiert).

**Tests (neu in `src/lib/admin/report-actions.test.ts`):**
- Falsche Bestätigungsphrase → `DeleteConfirmationMismatchError`, Report bleibt, kein Audit-Log-Eintrag.
- Korrekte Phrase → Report ist weg (`findById` liefert `null`), Audit-Log-Eintrag mit `action: "delete_report_and_data"` und Metadata, die ausschliesslich `previousStatus`/`createdAt` enthält (keine Fragetext-Felder).
- Nicht existierender Report → wirft, ohne etwas zu löschen oder zu protokollieren.

**Regressionsdurchlauf:** Lint clean, Typecheck clean, **1010/1010 Unit-Tests** (119 Dateien), 1/1 Integrationstest, sauberer Rebuild (`pkill -9 -f "next"; rm -rf .next; npm run build`) erfolgreich, **72/72 E2E-Tests**, **21/21 a11y-Tests** (die Admin-Seite selbst ist wie bisher nicht Teil der a11y-Suite, da sie Login voraussetzt — unverändert gegenüber dem bisherigen Stand).

**Status:** TESTED. Noch nicht ACCEPTED — ausstehend: Freigabe durch den Auftraggeber.

---

## PKG-11 — Evidence Cards: Verifikation & Politur (P1-B)

**Datum:** 2026-12-17

**Code-Review (Abnahmekriterium 1 — kein automatischer Pfad privat→öffentlich):**
- `grep` über `src/components/premium-report/` bestätigt: kein Verweis auf `evidence-card` oder `shareCardCta` im bezahlten Report — der Share-Link existiert ausschliesslich in `src/components/free-teaser.tsx` (dem kostenlosen Vorschau-Teaser).
- `src/app/api/evidence-card/route.tsx` liest ausschliesslich `URLSearchParams` (Frage, Topic, Confidence, Locale) — keine Datenbankabfrage, kein Report-Lookup, keine Session/Auth-Prüfung. Strukturell unmöglich, dass bezahlter Report-Inhalt in die Karte gelangt.

**Echter manueller Test (Abnahmekriterium 2 — Teilbarkeit mobil/desktop):**
- Dev-Server gestartet, echter `curl`-Request an `/api/evidence-card?q=...&topic=Lernen&confidence=moderate&locale=de`: `200 OK`, `content-type: image/png`, echtes 1200×630-PNG (37 KB). Da die Route zustandslos ist (keine Cookies/Session/Viewport-Abhängigkeit), ist der HTTP-Level-Test hier aussagekräftiger als ein Viewport-Screenshot — Mobile/Desktop-Browser verhalten sich bei einem einfachen `target="_blank"`-Link auf ein statisches Bild identisch.
- Bild visuell geprüft (siehe gerendertes PNG in der Session): ruhiges, markenkonformes Layout (AXIA4-Farbschema `#071726`/`#12a3ae`, passend zu `--color-navy-950`/`--color-teal-500` in `globals.css`) — keine Politur nötig.
- HTML/Script-Injection-Payload (`<script>alert(1)</script> & "quotes"`) im Fragetext getestet: rendert als harmloser Pixeltext (Satori/`next/og` rendert nie als DOM), `200 OK`.

**Neue Tests:**
- `src/app/api/evidence-card/route.test.ts` (5 Tests): gültige Params → PNG; unbekannter Confidence-Wert → sicherer Fallback statt Fehler; Locale-Default DE / explizit EN; Injection-Payload rendert sicher; leere Params rendern den Marken-Claim als Fallback.
- `src/components/free-teaser.test.tsx` (2 Tests): Share-Link-URL enthält exakt die vom Nutzer selbst eingegebene Frage, den öffentlichen Topic-Namen, das bereits öffentliche Confidence-Label und die Locale — keine weiteren Felder; Link öffnet mit `target="_blank"` + `rel="noopener noreferrer"` (kein `window.opener`-Zugriff für die Zielseite).

**Regressionsdurchlauf:** Lint clean, Typecheck clean, **1017/1017 Unit-Tests** (121 Dateien).

**Status:** TESTED. Keine Code-Änderung am Feature selbst nötig — reines Verifikationspaket wie im Plan vorgesehen. Noch nicht ACCEPTED — ausstehend: Freigabe durch den Auftraggeber.

---

## PKG-5 — Homepage & Customer-Journey-Messaging

**Commit:** `a651836`
**Datum:** 2026-12-17

| Prüfung | Befehl | Ergebnis |
|---|---|---|
| Lint | `npm run lint` | PASS — keine Findings |
| Typecheck | `npm run typecheck` | PASS — keine Fehler |
| Unit-Tests | `npm run test` | PASS — 909/909 Tests, 113/113 Dateien |
| Build | `npm run build` | PASS — Produktionsbuild erfolgreich |
| E2E/a11y | `npx playwright test --trace off` | PASS — 68/68 Tests |

**Umgesetzt:**
- Neue Hero-Headline nach ausdrücklicher Freigabe durch Erwin (Konzeptfrage via `AskUserQuestion`, da reine Markentext-Entscheidung, kein Bugfix): `dict.home.heroHeadline` = "Ist das wirklich wissenschaftlich belegt?" (DE) / "Is that really backed by science?" (EN) / "Est-ce vraiment scientifiquement prouvé ?" (FR) — jetzt die H1 auf der Homepage.
- `dict.home.description` bewusst unverändert gelassen und als Subline unter der neuen Headline weiterverwendet — dieses Feld wird auch für Meta-Description, Open-Graph/Twitter-Description und die Organization/WebSite-JSON-LD-Beschreibung genutzt (`src/app/layout.tsx`, `src/lib/seo/structured-data.ts`); ein Überschreiben hätte diese SEO-Flächen qualitativ verschlechtert.
- Markenclaim "FROM STUDIES TO CLARITY." bleibt unverändert als Eyebrow-Label erhalten.

**Audit-Ergebnis (kein Code geändert, da bereits sauber):** Platzhalter-/Lorem-Ipsum-/TODO-Text, Beta-Label-Vollständigkeit, rohe Fehlermeldungen im UI, unbelegte Qualitätsversprechen ("100%", "garantiert" o. ä.) — alles per Grep über die drei Dictionaries sowie gezielte Komponentenprüfung kontrolliert, keine Funde. Die 6 im Auftrag für den freien Teaser geforderten Informationselemente (geprüfte Frage, Erforschbarkeit, Quellenabdeckung, Evidenzlage/Confidence, zentrale Einschränkung, Preis/Umfang) sind bereits alle in `FreeTeaser`/`PaywallPanel` vorhanden.

**Status:** TESTED. Noch nicht ACCEPTED — ausstehend: Freigabe durch den Auftraggeber.
