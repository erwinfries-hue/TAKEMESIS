import { describe, expect, it } from "vitest";
import { classifyDomain, topDomainCandidates } from "./domain";

describe("classifyDomain", () => {
  it("classifies the curated example-report question as Lernen & Bildung", () => {
    const scores = classifyDomain("Welche Lernmethode verbessert den Lernerfolg?", "de");
    expect(scores[0]?.slug).toBe("lernen-bildung");
  });

  it("classifies a fitness question correctly", () => {
    const scores = classifyDomain("Was verbessert Ausdauer am effizientesten?", "de");
    expect(scores[0]?.slug).toBe("fitness-leistungsfaehigkeit");
  });

  it("classifies an English-language question", () => {
    const scores = classifyDomain("Which learning method improves learning outcomes?", "en");
    expect(scores[0]?.slug).toBe("lernen-bildung");
  });

  it("returns an empty array for a question with no matching terms", () => {
    const scores = classifyDomain("xyz qwerty zzz", "de");
    expect(scores).toEqual([]);
  });

  it("topDomainCandidates never returns more than 3 candidates", () => {
    const candidates = topDomainCandidates(
      "Welche Massnahmen verbessern Schlaf, Ernährung, Bewegung und Lernen im Alltag?",
      "de",
    );
    expect(candidates.length).toBeLessThanOrEqual(3);
  });

  it("does not let an unrelated topic win purely on generic connector words (live production case, 2026-07-27)", () => {
    // "haben" and "wirkung" recur across nearly every topic's own example
    // questions — before the stopword fix, a question about a subject no
    // topic covered ("fringe benefits"/"Mitarbeiterzufriedenheit") still
    // scored a false-confidence top match on Umwelt & Nachhaltigkeit purely
    // because it happened to share those two generic words. Arbeit,
    // Produktivität & Organisation was subsequently given compensation/
    // benefits vocabulary (same session), so this now correctly matches
    // that topic on real subject terms instead of returning no candidates.
    const scores = classifyDomain(
      "welche fringe benefits haben am Arbeitsplatz die grösste wirkung auf die mitarbeiterzufriedenheit?",
      "de",
    );
    expect(scores[0]?.slug).toBe("arbeit-produktivitaet");
  });

  it("still classifies correctly once the generic connector word is set aside — the real subject term carries the match", () => {
    const scores = classifyDomain("Welche Wirkung hat Krafttraining auf Kraftzuwachs?", "de");
    expect(scores[0]?.slug).toBe("fitness-leistungsfaehigkeit");
  });

  it("classifies employee-benefits/compensation questions as Arbeit, Produktivität & Organisation (content gap closed 2026-07-27)", () => {
    const de = classifyDomain(
      "Welche Zusatzleistungen verbessern die Mitarbeiterzufriedenheit am stärksten?",
      "de",
    );
    expect(de[0]?.slug).toBe("arbeit-produktivitaet");

    const en = classifyDomain("Which employee benefits most improve job satisfaction?", "en");
    expect(en[0]?.slug).toBe("arbeit-produktivitaet");
  });

  it("classifies a French-language question", () => {
    const scores = classifyDomain(
      "Quelle méthode d'apprentissage améliore la réussite scolaire ?",
      "fr",
    );
    expect(scores[0]?.slug).toBe("lernen-bildung");
  });

  it("returns an empty array for a French question with no matching terms", () => {
    const scores = classifyDomain("xyz qwerty zzz", "fr");
    expect(scores).toEqual([]);
  });

  it("does not classify a nonsense trivia question just because 'warum' happens to overlap with real topic content (real production case, 2026-08-05)", () => {
    const scores = classifyDomain("Warum ist der Eiffelturm so hoch?", "de");
    expect(scores).toEqual([]);
  });

  it("classifies climate-change questions as Umwelt, Nachhaltigkeit & Alltag (content gap closed 2026-08-05: 'Klimawandel' was absent from the topic's name/description/examples, so the term-index classifier had nothing to match it against)", () => {
    const de = classifyDomain(
      "Welche Kriterien haben einen Einfluss auf den Klimawandel?",
      "de",
    );
    expect(de[0]?.slug).toBe("umwelt-nachhaltigkeit");

    const en = classifyDomain("What factors have an influence on climate change?", "en");
    expect(en[0]?.slug).toBe("umwelt-nachhaltigkeit");

    const fr = classifyDomain("Quels facteurs influencent le changement climatique ?", "fr");
    expect(fr[0]?.slug).toBe("umwelt-nachhaltigkeit");
  });

  it("classifies electric-vehicle questions as Umwelt, Nachhaltigkeit & Alltag (content gap closed 2026-12-23, Test-Sprint: no mobility/vehicle vocabulary anywhere in this topic's name/description/examples meant 'Elektroauto'/'Auto'/'Verbrennungsmotor' scored zero overlap against every topic)", () => {
    const de = classifyDomain(
      "Ist ein Elektroauto umweltfreundlicher als ein benzinbetriebenes Auto?",
      "de",
    );
    expect(de[0]?.slug).toBe("umwelt-nachhaltigkeit");

    const en = classifyDomain(
      "Is an electric car more environmentally friendly than a gasoline car?",
      "en",
    );
    expect(en[0]?.slug).toBe("umwelt-nachhaltigkeit");

    const fr = classifyDomain(
      "Une voiture électrique est-elle plus respectueuse de l'environnement qu'une voiture à essence ?",
      "fr",
    );
    expect(fr[0]?.slug).toBe("umwelt-nachhaltigkeit");
  });

  it("classifies seed-oil/pro-inflammatory questions as Ernährung & Supplements (content gap closed 2026-12-23, Themenkatalog-Breitenrecherche: no oil/fat vocabulary anywhere in this topic's examples meant the question scored zero overlap and defaulted to schlaf-regeneration)", () => {
    const de = classifyDomain(
      "Sind pflanzliche Samenöle entzündungsfördernd?",
      "de",
    );
    expect(de[0]?.slug).toBe("ernaehrung-supplements");

    const fr = classifyDomain(
      "Les huiles végétales de graines favorisent-elles l'inflammation ?",
      "fr",
    );
    expect(fr[0]?.slug).toBe("ernaehrung-supplements");
  });

  it("classifies parental-screen-use/language-development questions as Kinder, Erziehung & Entwicklung (content gap closed 2026-12-23, Themenkatalog-Breitenrecherche: 'Bildschirmnutzung' was already indexed for schlaf-regeneration, so this topic lost to it despite sharing 'Sprachentwicklung' too)", () => {
    const de = classifyDomain(
      "Beeinträchtigt elterliche Bildschirmnutzung die Sprachentwicklung von Kleinkindern?",
      "de",
    );
    expect(de[0]?.slug).toBe("kinder-erziehung");

    const fr = classifyDomain(
      "L'utilisation des écrans par les parents nuit-elle au développement du langage chez les jeunes enfants ?",
      "fr",
    );
    expect(fr[0]?.slug).toBe("kinder-erziehung");
  });

  it("classifies sitting/mortality-risk questions as Gesundheit & Prävention (content gap closed 2026-12-23, Themenkatalog-Breitenrecherche Batch 2: 'sitzen'/'sterberisiko' had no overlap with any topic)", () => {
    const de = classifyDomain(
      "Welchen Einfluss hat viel Sitzen trotz regelmässigem Sport am Abend auf das Sterberisiko?",
      "de",
    );
    expect(de[0]?.slug).toBe("gesundheit-praevention");
  });

  it("classifies ultra-processed-food questions as Ernährung & Supplements (content gap closed 2026-12-23, Themenkatalog-Breitenrecherche Batch 2)", () => {
    const de = classifyDomain(
      "Begünstigen hochverarbeitete Lebensmittel Übergewicht und Stoffwechselerkrankungen?",
      "de",
    );
    expect(de[0]?.slug).toBe("ernaehrung-supplements");
  });

  it("classifies 'exercise snacks' questions as Fitness & körperliche Leistungsfähigkeit, not Umwelt/Nachhaltigkeit (content gap closed 2026-12-23: the original phrasing's 'im Alltag' gave umwelt-nachhaltigkeit a false point via its own category name)", () => {
    const de = classifyDomain(
      "Welchen Nutzen haben kurze, intensive Bewegungseinheiten gegenüber einem langen Workout?",
      "de",
    );
    expect(de[0]?.slug).toBe("fitness-leistungsfaehigkeit");
  });

  it("classifies Nutri-Score questions as Konsum & Kaufentscheidungen, not schlaf-regeneration (content gap closed 2026-12-23: this topic's own vocabulary only ever used 'Kaufverhalten', never 'Kaufentscheidung')", () => {
    const de = classifyDomain(
      "Verändert der Nutri-Score die tatsächliche Kaufentscheidung im Supermarkt?",
      "de",
    );
    expect(de[0]?.slug).toBe("konsum-kaufentscheidungen");
  });
});
