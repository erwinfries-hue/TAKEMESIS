# D6 — TEKMESIS: Fix & Regression Report (Final Launch Audit)

Alle Code-/Produktänderungen, die während dieses Audits (Branch
`claude/final-launch-audit-20261223`) tatsächlich vorgenommen wurden, mit
Commit-Referenz. Reine Dokumentations-Commits sind nicht einzeln
aufgeführt (siehe die jeweiligen Testblock-Dokumente).

## Produktions-Fixes (bereits live deployt)

| Fund | Fix | Commit | Live verifiziert |
|---|---|---|---|
| **S1 (kritisch), live, bereits behoben:** `RATE_LIMIT_SECRET` fehlte in Vercel Production → Claim Auditor, Topic-Subscribe, Admin-Login-Rate-Limit, Free-Search-Limit faktisch unlimitiert (fail-open-Design) | Neuer, zufällig generierter Secret-Wert gesetzt, Redeploy des produktiven Commits ausgelöst (kein Codeänderung nötig) | — (direkt in Vercel) | Ja — Deployment `dpl_5Yn6YWAojpSoHwZam3SYBcbKYQ9M` READY, korrekt aliasiert |
| **S2, Trefferqualität:** "Creatin" (Schreibvariante) vs. "Kreatin" kollabierte den Retrieval-Treffer einer identischen Frage von 28 auf 1 eingeschlossenes Ergebnis | `creatin: "creatine"` zu `de-en-dictionary.ts` ergänzt; "Creatin" als Beispielfrage-Variante zu `content/topics.ts` ergänzt (behebt dieselbe Lücke im Domain-Klassifikator) | `00fc8db` | Noch nicht auf Produktion deployt — liegt auf dem Audit-Branch, braucht Merge |

## Neue, von Erwin angeforderte Funktion

| Funktion | Beschreibung | Commit |
|---|---|---|
| Report-Wiederverwendung (30-Tage-TTL) | Wiederkauf derselben Frage/Domain/Sprache innerhalb 30 Tagen verwendet den zuletzt generierten, fertigen Report wieder statt erneuter Suche + 3 KI-Calls. Exakter, getrimmter, gross-/kleinschreibungs-unabhängiger Text-Match, Claim-Auditor-Reports ausgeschlossen. Ersetzt eine bewusste frühere Designentscheidung ("reflects the freshest evidence") nach Erwins explizitem Wunsch und einem im Chat dokumentierten Vergleich zweier Lösungsansätze. | `456eba7` |

## Reine Testinfrastruktur-Fixes (kein Produktverhalten geändert)

| Fund | Fix | Commit |
|---|---|---|
| `candidate-actions.test.ts`s einziger Live-Netzwerk-Test lief wiederholt in vitests 5000ms-Standard-Timeout unter echter Quellen-API-Latenz | Timeout auf 30000ms angehoben | `00fc8db` |
| Benchmark-Erweiterung auf 60 Fragen (3 neue Kategorien: `abstract_metadata_only`, `review_overlap_double_counting`, `cross_lingual_synonyms`) deckte 2 Folgefehler in abhängigen Test-Dateien auf (hartcodiertes `"de"` statt locale-bewusst) | `benchmark-questions.test.ts` und `untranslated-terms-sweep.test.ts` auf `locale ?? "de"` umgestellt; ein harmloser False-Positive ("d" von "Vitamin D") zur Allowlist in `concept-quality-sweep.test.ts` ergänzt | `d3a54e3` |

## Code-Kommentare ohne Verhaltensänderung

4 Stellen, die den Rate-Limit-Schlüssel aus `x-forwarded-for` ableiten,
mit einem erklärenden Kommentar zur Vercel-spezifischen
Plattformabhängigkeit versehen (Testblock 7, Szenario 4) — reine
Dokumentation im Code, kein Verhalten geändert.

## Regressionsstatus (letzter vollständiger Lauf, 2026-12-23)

- Lint: clean
- Typecheck: clean
- Unit-Tests: **1483/1483 bestanden**
- Production-Build: erfolgreich
- E2E (Playwright, `--trace off`): **89/89 bestanden**
- Accessibility (WCAG 2.2 AA, `--grep @a11y`): **26/26 bestanden**

Keine Regression durch irgendeine Änderung dieses Audits gefunden.

## Noch nicht auf die Produktionsbranch gemergt

Alle oben genannten Code-Änderungen liegen auf
`claude/final-launch-audit-20261223`, nicht auf der produktiven
`claude/takemesis-mvp-app-f622xx`. **Der RATE_LIMIT_SECRET-Fix selbst ist
bereits live** (reine Vercel-Konfiguration, kein Code nötig) — die
Creatin/Kreatin-Code-Fixes und die Report-Wiederverwendungs-Funktion
brauchen noch einen bewussten Merge-Schritt von Erwin, bevor sie live
wirksam werden.
