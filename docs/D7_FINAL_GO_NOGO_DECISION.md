# D7 — TEKMESIS: Finale Launch-GO/NO-GO-Entscheidung (Final Launch Audit)

**Datum:** 2026-12-23
**Entscheidungsvorbereitung — die eigentliche Entscheidung trifft Erwin.**

## Zusammenfassung pro Bereich

| Bereich | Testblöcke | Status |
|---|---|---|
| Wissenschaftliche Qualität (Trefferqualität + Question Engine) | 1, 3 | **PASS** |
| Inhaltliche Tiefenprüfung echter Reports | 2 | **PENDING** (reduzierter Scope läuft, Batch 1 fast fertig) |
| Kundenerlebnis (Journey, UX, Marketing) | 4, 5, 10 | **PASS**, 2 nicht-blockierende offene Punkte |
| Zahlung, Sicherheit, Performance, Wirtschaftlichkeit | 6, 7, 8, 9 | **PASS**, 1 offener Geschäftspunkt (Hosting-Plan) |
| Externe Nutzertests | — | **PENDING HUMAN TEST** (Erwin organisiert reale Tester) |

## Warum kein uneingeschränktes "Full Go"

Drei konkrete, nicht-technische Punkte stehen einem uneingeschränkten,
breit beworbenen Launch im Weg — keiner davon ist ein Code- oder
Architekturmangel:

1. **Testblock 2 ist nicht abgeschlossen.** Die einzige echte inhaltliche
   Prüfung der von einem zahlenden Kunden tatsächlich gesehenen
   KI-Synthese (Kernaussagen, Claim-Verification, Verdict-Korrektheit) hat
   in diesem gesamten Audit noch nie vollständig stattgefunden — nicht,
   weil die Pipeline fehlerhaft wäre, sondern weil kein Anthropic-Key in
   einer isolierten Testumgebung verfügbar war. Siehe D3.
2. **Vercel-Hosting-Plan.** Der aktuelle Hobby-Plan schliesst kommerzielle
   Nutzung laut eigenen Nutzungsbedingungen aus — TEKMESIS könnte
   theoretisch jederzeit ohne Vorwarnung abgeschaltet werden. Bewusst von
   Erwin noch nicht freigegeben (Kostenentscheidung, CHF 20/Monat).
3. **Kein Funnel-Tracking.** Ein grösserer, bezahlter Marketingtest ohne
   Besucher-/Conversion-Messung würde kaum verwertbare Lernerkenntnisse
   liefern, selbst bei Erfolg.

Keiner dieser 3 Punkte ist ein Grund, **gar keinen** Test zu machen — sie
sind Gründe, den **ersten** Test klein, kontrolliert und kostenlos/günstig
zu halten.

## Empfehlung: Conditional Go

**Für einen kleinen, kontrollierten Markttest jetzt (empfohlen):**
kostenlose/organische Kanäle (z. B. die jetzt freigegebenen Themen-Foren),
CHF-0–50-Budget, Ziel "mindestens 1 bestätigter Fremdkauf" — genau der
bereits in `tekmesis-agenten/firma.yaml` definierte 14-Tage-Markttest.
Technisch und sicherheitstechnisch nichts im Weg. Die 3 oben genannten
Punkte sind für **diesen** kleinen Rahmen vertretbare, bewusst eingegangene
Risiken (sehr geringes Besuchsvolumen, geringe Kosten im Schadensfall).

**Vor einem grösseren, bezahlten Marketingtest (nicht vor dem kleinen
Test) zuerst lösen:**
1. Vercel-Plan-Upgrade (Geschäftsentscheidung Erwin).
2. Funnel-Tracking aktivieren (Kontofreigabe Erwin).
3. Testblock 2 abschliessen — idealerweise, bevor reale Fremdkunden in
   grösserer Zahl echte KI-Synthese-Ergebnisse sehen, die bisher nie
   inhaltlich tiefgeprüft wurden.

## Was NICHT blockiert

- Externe Nutzertests (Gate "PENDING HUMAN TEST") — laut dem
  ursprünglichen Auftrag selbst kein Blocker für einen kontrollierten
  Markttest, nur für ein "Full Go".
- Die Journey-Testlücke #10–#20 (Testblock 4) — mitigiert durch solide
  Unit-/Integrationstestabdeckung desselben Codes.
- Die kleinen S3-Funde (verwaiste Payment-Zeilen, fehlendes
  "Empfohlen"-Label) — reine Politur, kein Risiko.

## Entscheidung

**Vorschlag: Conditional Go — kleiner, kontrollierter Markttest sofort
möglich; grösserer, bezahlter Marketingtest nach den 3 genannten
Massnahmen.** Die finale Entscheidung liegt bei Erwin; dieses Dokument
wird aktualisiert, sobald Testblock 2 vollständig abgeschlossen ist.
