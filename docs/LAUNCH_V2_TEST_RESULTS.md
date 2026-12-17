# LAUNCH V2.0 — Testergebnisse

Dokumentiert reale, tatsächlich ausgeführte Testläufe je Arbeitspaket (`docs/LAUNCH_V2_PLAN.md`). Kein Eintrag ohne tatsächlich durchgeführten Lauf (`docs/CLAUDE.md`: "Never claim a test passed if it was not run").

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
