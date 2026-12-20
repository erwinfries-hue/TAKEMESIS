# TEKMESIS — GTM-Playbook

**Datum:** 2026-12-20
**Status:** **UMGESETZT (teilweise), live verfolgt** — nicht mehr Hypothese.
**Quelle der Wahrheit für den laufenden Stand:** Das separate Agenten-Ökosystem (`erwinfries-hue/tekmesis-agenten` + `erwinfries-hue/agenten-kern`), konkret das Dokument "Vermarktungskonzept TEKMESIS" (von der Vermarktungs-Agenten-Session erstellt und seither live aktualisiert) und `firma.yaml`. Dieses Playbook fasst den Stand zusammen und verankert ihn im Produkt-Repo, ersetzt aber nicht das lebende Dokument — bei Widerspruch gilt das Agenten-Ökosystem als aktueller.

---

## 1. Ausgangslage (ehrlich, nicht beschönigt)

- TEKMESIS ist seit Juli 2026 live, technisch vollständig (12/12 Pakete ACCEPTED, siehe `LAUNCH_V2_READINESS.md`), hat aber **0 bezahlte Käufe von einer fremden Person**. 13 Stripe-Checkouts total (Juni/Juli 2026), davon 8 mit 100%-Rabattcode, der Rest zum vollen Preis — laut Erwin alle eigene Tests.
- Seit August 2026 (5 Monate) exakt 0 neue Reports.
- Website, Checkout und Kaufweg sind technisch nachweislich einwandfrei (Website-Wächter-Lauf 19.12.2026, Red-Team-Audit 18./19.12.2026) — ein ausbleibender Kauf liegt also nicht an einem kaputten Kaufweg.
- **Konsequenz für dieses Playbook:** Die eigentliche Lücke ist kein fehlendes Marketingkonzept, sondern fehlende validierte Nachfrage. Jede Massnahme unten ist deshalb bewusst so klein und schnell gehalten, dass sie zuerst eine ehrliche Antwort liefert ("kauft überhaupt eine fremde Person?"), nicht möglichst viel Reichweite erzeugt.

## 2. Positionierung

TEKMESIS verkauft keine Gewissheit, sondern eine ehrliche Einschätzung der Studienlage — das Gegenteil von Clickbait-Gesundheitscontent. Drei echte Produktmerkmale tragen das:

1. Ein festes Bewertungs-Vokabular, das nie "bewiesen" oder "widerlegt" ohne Beleg sagt (`EvidenceVerdict`, 5-stufig).
2. Ein unabhängiger zweiter KI-Prüfpass pro Kernaussage (PKG-1, isolierter Testlauf vor Produktionsfreigabe läuft).
3. Ein "Claim Auditor"-Modus speziell für "Ist das wirklich wahr?"-Momente (PKG-10).

Tonalität: Du-Form, sachlich, keine Übertreibung. Zielgruppe: Erwachsene im deutschsprachigen Raum mit einer konkreten Alltagsfrage, ausgelöst durch eine widersprüchliche oder unklare Information — Sorge, von Clickbait oder KI-Halluzinationen fehlgeleitet zu werden. Das ist zugleich Risiko und Chance: weniger reisserisch als typischer Gesundheitscontent, aber ein Vertrauenssignal genau bei einer Zielgruppe, die Clickbait misstraut.

## 3. Vier Kanäle, bewertet — und warum bezahlte Werbung bewusst zurücksteht

| Kanal | Kosten | Tempo | Status |
|---|---|---|---|
| A. Content/SEO (Public Evidence Library) | CHF 0 | langsam, wirkt über Monate | **Läuft** — 6/6 geplante Einträge live (siehe Abschnitt 4) |
| B. Communities/Foren | CHF 0 | mittel | **Gesperrt** — strenge Anti-Selbstwerbungsregeln je Community, noch nicht geklärt |
| C. Persönliches Netzwerk | CHF 0 | am schnellsten | **Ausgeschöpft** — bereits versucht (Direktnachrichten an 5–10 Bekannte), kein validierender Fremdkauf. Wird nicht wiederholt. |
| D. Unkonventionell (Transparenz-Post) | CHF 0 | ~1 Woche | **Umgesetzt** — LinkedIn-Post (Firmenseite + privates Profil), veröffentlicht 19.12.2026 |

**Bewusst nicht empfohlen: bezahlte Google-Suchanzeigen**, mindestens vorerst. Begründung: Beim Gesamtbudget von CHF 50/Monat (Freigabe Erwin, siehe `firma.yaml`) ergeben die recherchierten CPC-Grössenordnungen (CH allgemein ca. CHF 1.68, US-Gesundheitsbranche ca. USD 6.17 — beide nur grobe, nicht TEKMESIS-spezifische Richtwerte) grob 12–30 Klicks pro Monat — zu wenig für eine aussagekräftige Messung, ohne jede Kaufquoten-Daten zum Optimieren. Wird erst nach einem echten organischen Kaufsignal erneut geprüft.

## 4. Konkreter Beitrag dieses Repos: Public Evidence Library (Kanal A)

Die Produktentwicklung liefert den Content-Kanal, nicht die Vermarktungs-Agenten — Inhalt ist Produktsubstanz, kein Werbetext. Stand 2026-12-20: **alle 6 geplanten Evidence-Checks sind live** unter `/[locale]/evidence`, jeder aus einem echten, frischen Recherche-Lauf gegen die realen Quellen-APIs, von Hand konservativ aus den Original-Abstracts kuratiert:

1. Hilft Kreatin beim Muskelaufbau? — *teilweise unterstützt*
2. Senkt Omega-3 das Risiko für Herzinfarkt? — *widersprüchliche Ergebnisse*
3. Hilft Akupunktur bei chronischen Schmerzen? — *teilweise unterstützt*
4. Wirkt Johanniskraut gegen leichte Depressionen? — *teilweise unterstützt*
5. Lindert Probiotika Symptome des Reizdarmsyndroms? — *teilweise unterstützt*
6. Verbessert Kaffee die Lebenserwartung? — *teilweise unterstützt*

Jeder Eintrag ist SEO-indexierbar, mehrsprachig (DE/EN/FR), mit eigenem Messpfad vorgesehen (`?w=evidence-<thema>` laut Vermarktungskonzept) und zahlt direkt auf "Google-Suche zur konkreten Frage" ein — den Moment, in dem die Zielgruppe bereits aktiv nach einer Antwort sucht, ohne Werbekosten.

Zwei weitere, vom Vermarktungs-Agenten vorgeschlagene Themen ("Macht Social-Media-Konsum vor dem Schlafen den Schlaf schlechter?", "Ist Multitasking am Arbeitsplatz wirklich weniger produktiv?") sind **nicht umgesetzt** — als unverifizierte Vorschläge markiert, die vor Veröffentlichung eine echte Recherche brauchen, keine Vermutung.

## 5. Sequenz und Entscheidpunkt

- **Sofort, ohne Budgetfreigabe:** Kanal C (bereits geschehen, siehe oben) und Kanal D (LinkedIn-Post, veröffentlicht 19.12.2026).
- **Ab Woche 3:** Content-Aufbau (Kanal A) — faktisch bereits vorgezogen, da alle 6 Einträge schon am 19./20.12.2026 live gingen.
- **Kanal B (Communities):** erst, sobald Plattformregeln geklärt sind und 1–2 echte Ergebnisse vorliegen, auf die man sich beziehen kann.
- **Entscheidpunkt 12.02.2027** (Ende der 8-wöchigen Lernphase): Erwin entscheidet, ob die Vermarktung in Phase 2 wechselt (`agenten-kern/rollen/vermarktung.md`) oder die Lernphase verlängert wird. Erfolgsmass laut `firma.yaml`: mindestens 1 bezahlter Kauf einer fremden Person.

## 6. Kosten

Gesamtkosten dieses Konzepts bis zum Entscheidpunkt: **CHF 0** — das volle monatliche Budget von CHF 50 (Freigabe Erwin, Dezember 2026) bleibt reserviert, aber ungenutzt, bis ein echtes organisches Signal vorliegt, das eine gezielte Ausgabe rechtfertigt.

## 7. Verhältnis zu diesem Dokument

Dieses Playbook ist eine Momentaufnahme im Produkt-Repo, nicht die laufende Steuerung. Die Vermarktungs-Agenten-Session pflegt den tatsächlichen, sich entwickelnden Stand (Kampagnen, Messwerte, Freigabe-Status) im Vermarktungskonzept-Dokument und in `firma.yaml` des Agenten-Ökosystems. Bei einer nächsten grösseren Überarbeitung dieses Playbooks sollte der dortige Stand erneut abgeglichen werden.
