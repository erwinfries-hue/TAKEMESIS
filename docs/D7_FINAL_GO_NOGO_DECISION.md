# D7 — TEKMESIS: Finale Launch-GO/NO-GO-Entscheidung (Final Launch Audit)

**Datum:** 2026-12-23
**Entscheidungsvorbereitung — die eigentliche Entscheidung trifft Erwin.**

## Zusammenfassung pro Bereich

| Bereich | Testblöcke | Status |
|---|---|---|
| Wissenschaftliche Qualität (Trefferqualität + Question Engine) | 1, 3 | **PASS** |
| Inhaltliche Tiefenprüfung echter Reports (27/27 Fragen, reduzierter Scope) | 2 | **PASS**, 2 reale HOCH-Funde noch nicht behoben |
| Kundenerlebnis (Journey, UX, Marketing) | 4, 5, 10 | **PASS**, 2 nicht-blockierende offene Punkte |
| Zahlung, Sicherheit, Performance, Wirtschaftlichkeit | 6, 7, 8, 9 | **PASS**, 1 offener Geschäftspunkt (Hosting-Plan) |
| Externe Nutzertests | — | **PENDING HUMAN TEST** (Erwin organisiert reale Tester) |

## Warum kein uneingeschränktes "Full Go"

Drei konkrete Punkte stehen einem uneingeschränkten, breit beworbenen
Launch im Weg:

1. **Testblock 2 hat 2 reale, noch nicht behobene Pipeline-Defekte
   gefunden** (27/27 Fragen real durchlaufen, siehe D3): Der
   Domain-Klassifikator routet mehrere eindeutig klinische Fragen in
   Routen ohne NCBI/PubMed-Zugriff (reale Kaufausschlüsse, Ursache: den
   betroffenen Themen fehlen Fachbegriffe — korrigierbar nach demselben
   Muster wie der bereits erfolgreiche Creatin/Kreatin-Fix); und es gibt
   keine strukturelle Absicherung gegen Tierstudien-als-Humanevidenz,
   solange die KI-Synthese nicht läuft. Beides sind Pipeline-/
   Klassifikationsdefekte, keine Evidenzfälschung — aber beide sollten
   vor grösserem Kundenvolumen behoben sein.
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
3. Die 2 Testblock-2-Funde beheben (Domain-Fehlrouting, `studySubject`-
   Absicherung) — idealerweise, bevor reale Fremdkunden in grösserer Zahl
   davon betroffen sein können.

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
Massnahmen.** Die finale Entscheidung liegt bei Erwin. Alle 10 Testblöcke
sind damit abgeschlossen (Stand 2026-12-23).
