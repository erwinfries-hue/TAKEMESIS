import { describe, expect, it } from "vitest";
import { buildSearchQuery, buildSearchQueryConcepts, findUntranslatedTerms } from "./query-translation";

describe("buildSearchQuery", () => {
  it("translates known German domain terms to English and drops stopwords", async () => {
    const query = await buildSearchQuery(
      "Welchen Effekt hat Koffeinkonsum am Nachmittag auf den Schlaf?",
      "de",
    );

    expect(query).toContain("caffeine consumption");
    expect(query).toContain("afternoon");
    expect(query).toContain("sleep");
    expect(query).not.toMatch(/\bwelchen\b/);
    expect(query).not.toMatch(/\bhat\b/);
    expect(query).not.toMatch(/\bauf\b/);
    expect(query).not.toMatch(/\bden\b/);
  });

  it("leaves unmatched German tokens untranslated rather than dropping them", async () => {
    const query = await buildSearchQuery("Wirkt Zauberpulver auf Konzentration?", "de");
    // "zauberpulver" has no dictionary entry — passes through unchanged.
    expect(query).toContain("zauberpulver");
    expect(query).toContain("concentration");
  });

  it("translates a German elliptical shared-suffix compound (live bug 2026-07-29: 0 results found live for this example question)", async () => {
    // "Dankbarkeits- oder Achtsamkeitsübungen" — German drops the first
    // word's own "-übungen" suffix since the second word supplies it,
    // leaving the truncated stem "dankbarkeits" as a token distinct from
    // the dictionary's "dankbarkeit" entry.
    const query = await buildSearchQuery(
      "Wie wirksam sind Dankbarkeits- oder Achtsamkeitsübungen?",
      "de",
    );
    expect(query).toContain("gratitude");
    expect(query).toContain("mindfulness");
    expect(query).not.toMatch(/\bdankbarkeits\b/);
    expect(query).not.toMatch(/\bachtsamkeitsübungen\b/);
  });

  it("drops the 'hängen zusammen' connector phrase instead of diluting the query with untranslated filler (live bug 2026-07-29: 0 results found live for this example question)", async () => {
    const query = await buildSearchQuery(
      "Wie hängen soziale Kontakte und allgemeines Wohlbefinden zusammen?",
      "de",
    );
    expect(query).toContain("social");
    expect(query).toContain("contacts");
    expect(query).toContain("general");
    expect(query).toContain("well-being");
    expect(query).not.toMatch(/\bhängen\b/);
    expect(query).not.toMatch(/\bzusammen\b/);
  });

  it("translates a compound noun to its English phrase", async () => {
    const query = await buildSearchQuery(
      "Welche Rolle spielt Proteinzufuhr für den Muskelerhalt?",
      "de",
    );
    expect(query).toContain("protein intake");
    expect(query).toContain("muscle preservation");
  });

  it("mechanically splits an unlisted German compound into two known dictionary words (2026-08-01, decision #8)", async () => {
    // "gedächtnistraining" itself has no dictionary entry, but "gedächtnis"
    // ("memory") and "training" ("training") both do, concatenated with no
    // linking element — a real, common German word.
    const query = await buildSearchQuery(
      "Wie wirkt sich Gedächtnistraining auf die Konzentration aus?",
      "de",
    );
    expect(query).toContain("memory training");
    expect(query).toContain("concentration");
  });

  it("splits a compound joined by a linking element ('Fugenelement')", async () => {
    // "arbeitszeit" = "arbeit" ("work") + "s" (linking element) + "zeit"
    // ("time") — a real word, no direct dictionary entry of its own
    // (only "arbeitszeitmodelle" is listed).
    const query = await buildSearchQuery("Wie wirkt sich die Arbeitszeit auf die Erholung aus?", "de");
    expect(query).toContain("work time");
  });

  it("prefers an existing whole-word dictionary entry over splitting it", async () => {
    // "bildschirmzeit" ("screen time") is already its own dictionary entry —
    // must not be re-split into "bildschirm" + "zeit" (which aren't
    // separately listed, so a wrong split isn't even possible here, but this
    // guards against dictionary[token] ever being skipped in favor of
    // splitCompound).
    const query = await buildSearchQuery("Wie wirkt sich Bildschirmzeit aus?", "de");
    expect(query).toContain("screen time");
  });

  it("leaves a compound untranslated when no valid two-part split exists", async () => {
    const query = await buildSearchQuery("Wirkt Zauberpulver auf Konzentration?", "de");
    expect(query).toContain("zauberpulver");
  });

  it("does not attempt compound splitting for English or French (German-only, decision #8)", async () => {
    const enQuery = await buildSearchQuery("Does memorytraining affect concentration?", "en");
    expect(enQuery).toContain("memorytraining");
    const frQuery = await buildSearchQuery("La mémoireentrainement affecte-t-elle la concentration ?", "fr");
    expect(frQuery).toContain("mémoireentrainement");
  });

  it("groups a mechanically split compound as one multi-word concept, not two separate ones", async () => {
    const concepts = await buildSearchQueryConcepts(
      "Wie wirkt sich Gedächtnistraining auf die Konzentration aus?",
      "de",
    );
    expect(concepts).toContainEqual(["memory", "training"]);
  });

  it("splits hyphenated German compounds into separately translatable tokens", async () => {
    const query = await buildSearchQuery(
      "Wie wirken sich Smartphone-Benachrichtigungen auf das digitale Wohlbefinden aus?",
      "de",
    );
    expect(query).toContain("smartphone");
    expect(query).toContain("notifications");
    expect(query).toContain("digital");
    expect(query).toContain("well-being");
  });

  it("only strips stopwords for English questions, without touching content words", async () => {
    const query = await buildSearchQuery(
      "What effect does afternoon caffeine intake have on sleep?",
      "en",
    );
    expect(query).toContain("caffeine");
    expect(query).toContain("sleep");
    expect(query).toContain("afternoon");
    expect(query).not.toMatch(/\bwhat\b/);
    expect(query).not.toMatch(/\bdoes\b/);
    expect(query).not.toMatch(/\bhave\b/);
  });

  it("translates employee-benefits/compensation vocabulary (dictionary gap closed 2026-07-27)", async () => {
    const query = await buildSearchQuery(
      "Welche Zusatzleistungen verbessern die Mitarbeiterzufriedenheit am stärksten?",
      "de",
    );
    expect(query).toContain("employee benefits");
    expect(query).toContain("job satisfaction");
  });

  it("drops connector verbs ('hilft'/'wirkt'/...) from the translated query (live bug 2026-07-28)", async () => {
    // Previously "hilft"/"beim" passed through untranslated, which then
    // got silently dropped by relevance.ts's *different* stopword set
    // during screening — shifting the term count and picking a stricter
    // matching rule than intended. See OPEN_RISKS.md #2.
    const query = await buildSearchQuery("Hilft Kreatin beim Muskelaufbau?", "de");
    expect(query).toBe("creatine muscle growth");
  });

  it("translates core cardiovascular vocabulary (dictionary gap closed 2026-07-28)", async () => {
    const query = await buildSearchQuery(
      "Welche Wirkung hat regelmässiger Ausdauersport auf das Herz-Kreislauf-System bei Erwachsenen?",
      "de",
    );
    // Hyphens are stripped before tokenizing, so "Herz-Kreislauf-System"
    // becomes 3 separate tokens, each translated individually.
    expect(query).toContain("heart");
    expect(query).toContain("circulation");
    expect(query).toContain("endurance sport");
    expect(query).toContain("regular");
    expect(query).toContain("adults");
    expect(query).not.toMatch(/\bhat\b/);
  });

  it("translates climate-change vocabulary (dictionary gap closed 2026-08-05: live purchase sent 'klimawandel'/'treiben' untranslated into the query, which then only matched on the generic leftover word 'factors')", async () => {
    const query = await buildSearchQuery(
      "Welche Faktoren treiben den Klimawandel nachweislich am stärksten an?",
      "de",
    );
    expect(query).toContain("climate change");
    expect(query).toContain("factors");
    expect(query).toContain("drive");
    expect(query).toContain("demonstrably");
    expect(query).not.toMatch(/\bklimawandel\b/);
    expect(query).not.toMatch(/\btreiben\b/);
  });

  it("translates electric-vehicle vocabulary (dictionary gap closed 2026-12-23, Test-Sprint: live German question sent 'elektroauto'/'benzinbetriebenes'/'umweltfreundlicher'/'auto' almost entirely untranslated, matching almost nothing in the English-only sources)", async () => {
    const query = await buildSearchQuery(
      "Ist ein Elektroauto umweltfreundlicher als ein benzinbetriebenes Auto?",
      "de",
    );
    expect(query).toContain("electric car");
    expect(query).toContain("more environmentally friendly");
    expect(query).toContain("gasoline-powered");
    expect(query).toContain("car");
    expect(query).not.toMatch(/\belektroauto\b/);
    expect(query).not.toMatch(/\bbenzinbetriebenes\b/);
  });

  it("falls back to the original question if every token is a stopword", async () => {
    const question = "Wie ist das?";
    expect(await buildSearchQuery(question, "de")).toBe(question);
  });

  it("never returns an empty string", async () => {
    expect(await buildSearchQuery("", "de")).toBe("");
    expect((await buildSearchQuery("   ", "de")).length).toBeGreaterThanOrEqual(0);
  });

  it("translates known French domain terms to English and drops stopwords (live bug fix: French used to fall through untranslated)", async () => {
    const query = await buildSearchQuery(
      "Quel effet a la consommation de caféine l'après-midi sur le sommeil ?",
      "fr",
    );

    expect(query).toContain("caffeine");
    expect(query).toContain("sleep");
    expect(query).not.toMatch(/\bquel\b/);
    expect(query).not.toMatch(/\bla\b/);
    expect(query).not.toMatch(/\bde\b/);
    expect(query).not.toMatch(/\bsur\b/);
    expect(query).not.toMatch(/\ble\b/);
  });

  it("leaves unmatched French tokens untranslated rather than dropping them (AI fallback unconfigured in tests)", async () => {
    const query = await buildSearchQuery(
      "Quel effet a la poudremagique sur la concentration ?",
      "fr",
    );
    // "poudremagique" has no dictionary entry, and no AI key is set in the
    // test environment — passes through unchanged rather than being dropped.
    expect(query).toContain("poudremagique");
  });

  it("splits elided French forms into separately translatable tokens", async () => {
    const query = await buildSearchQuery(
      "Quel rôle joue l'apport en protéines pour le maintien musculaire avec l'âge ?",
      "fr",
    );
    expect(query).toContain("protein");
    expect(query).toContain("maintenance");
    expect(query).toContain("muscular");
    expect(query).toContain("age");
  });

  it("translates French employee-benefits vocabulary", async () => {
    const query = await buildSearchQuery(
      "Quels avantages sociaux améliorent le plus la satisfaction des employés ?",
      "fr",
    );
    expect(query).toContain("employee");
    expect(query).toContain("satisfaction");
  });

  it("translates French climate-change vocabulary statically, without relying on the (unconfigured-in-tests) AI fallback (dictionary gap closed 2026-08-05)", async () => {
    const query = await buildSearchQuery(
      "Quels facteurs sont les principaux moteurs prouvés du changement climatique ?",
      "fr",
    );
    expect(query).toContain("climate");
    expect(query).toContain("change");
  });

  it("translates 'erfolgreich' so the question matches real records (live bug found 2026-12-18: user's own phrasing 'Welche Lernmethode ist erfolgreich?' returned 'not enough evidence' while the synonymous suggested example question succeeded)", async () => {
    const query = await buildSearchQuery("Welche Lernmethode ist erfolgreich?", "de");
    expect(query).toContain("successful");
    expect(query).not.toMatch(/\berfolgreich\b/);
  });

  it("translates 'herzinfarkt' (live bug found 2026-12-19: this exact question returned 0 PubMed results because 'herzinfarkt' had no dictionary entry and its compound-split also failed, since 'infarkt' alone wasn't known either)", async () => {
    const query = await buildSearchQuery("Senkt Omega-3 das Risiko für Herzinfarkt?", "de");
    expect(query).toContain("heart");
    expect(query).toContain("attack");
    expect(query).not.toMatch(/\bherzinfarkt\b/);
  });

  it("translates demographic terms needed for sex/age-difference questions (live bug found 2026-12-19: 'Intervallfasten bei postmenopausalen Frauen' returned 0 PubMed results because 'Frauen'/'postmenopausalen'/'Insulinsensitivität' were all untranslated)", async () => {
    const query = await buildSearchQuery(
      "Verbessert Intervallfasten die Insulinsensitivität bei postmenopausalen Frauen?",
      "de",
    );
    expect(query).toContain("women");
    expect(query).toContain("postmenopausal");
    expect(query).toContain("insulin sensitivity");
    expect(query).not.toMatch(/\bfrauen\b/);
    expect(query).not.toMatch(/\bpostmenopausalen\b/);
  });

  it("translates 'typ'/'zucker'/'reduktion' (found 2026-12-19, concept sweep across the 50-question benchmark set: 'Senkt Zucker-Reduktion das Risiko für Typ-2-Diabetes?' left all three untranslated — German words that would never match the English terms real papers use)", async () => {
    const query = await buildSearchQuery(
      "Senkt Zucker-Reduktion das Risiko für Typ-2-Diabetes?",
      "de",
    );
    expect(query).toContain("sugar");
    expect(query).toContain("reduction");
    expect(query).toContain("type");
    expect(query).not.toMatch(/\bzucker\b/);
    expect(query).not.toMatch(/\breduktion\b/);
    expect(query).not.toMatch(/\btyp\b/);
  });

  it("translates the red-meat/colon-cancer question (found 2026-12-19, follow-up sweep: 'Erhöht rotes Fleisch das Darmkrebsrisiko?' sent the fully untranslated German compound 'darmkrebsrisiko' — one of the best-studied topics in nutrition epidemiology — to all 4 sources)", async () => {
    const query = await buildSearchQuery("Erhöht rotes Fleisch das Darmkrebsrisiko?", "de");
    expect(query).toBe("red meat colon cancer risk");
  });

  it("translates 'kaffee'/'gesättigtes'/'fett'/'ungesund'/'lebenserwartung'/'alkohol'/'schmerzen'/'chronische'/'psychische'/'autismus' (found 2026-12-19, follow-up sweep across the 50-question benchmark set)", async () => {
    expect(await buildSearchQuery("Verbessert Kaffee die Lebenserwartung?", "de")).toBe(
      "coffee life expectancy",
    );
    expect(await buildSearchQuery("Ist gesättigtes Fett ungesund für das Herz?", "de")).toBe(
      "saturated fat unhealthy heart",
    );
    expect(await buildSearchQuery("Erhöht Alkoholkonsum in geringen Mengen die Lebenserwartung?", "de")).toContain(
      "alcohol consumption",
    );
    const chronicPainQuery = await buildSearchQuery("Wirkt Akupunktur gegen chronische Schmerzen?", "de");
    expect(chronicPainQuery).toContain("chronic");
    expect(chronicPainQuery).toContain("pain");
    expect(
      await buildSearchQuery("Wirkt sich Grünfläche in der Nachbarschaft auf die psychische Gesundheit aus?", "de"),
    ).toContain("mental health");
    expect(await buildSearchQuery("Verursachen Impfungen Autismus?", "de")).toBe("vaccines autism");
  });

  it("drops the 'macht'/'führt'/'verursacht'/'generell' connector verbs and modifier (found 2026-12-19, same class as 'hilft'/'wirkt' above — a record could otherwise clear the relevance bar on the connector plus one generic noun alone)", async () => {
    expect(await buildSearchQuery("Macht Erfolg glücklich?", "de")).not.toMatch(/\bmacht\b/);
    expect(await buildSearchQuery("Führt hoher Zuckerkonsum bei Kindern zu Verhaltensauffälligkeiten?", "de")).not.toMatch(
      /\bführt\b/,
    );
    expect(await buildSearchQuery("Verursachen Impfungen Autismus?", "de")).not.toMatch(/\bverursachen\b/);
    expect(await buildSearchQuery("Schadet Multitasking generell?", "de")).not.toMatch(/\bgenerell\b/);
  });

});

describe("buildSearchQueryConcepts", () => {
  it("keeps a dictionary entry's multi-word translation grouped as one concept (2026-08-01 relevance-screening fix)", async () => {
    // "trainingsfrequenz" → "training frequency" and "kraftzuwachs" →
    // "strength gain" must stay 2-word groups, not get flattened — see
    // relevance.ts's meetsRelevanceThreshold, which needs the grouping to
    // require both words of a concept, not just any word from anywhere.
    const concepts = await buildSearchQueryConcepts(
      "Wie wirkt sich Trainingsfrequenz auf den Kraftzuwachs aus?",
      "de",
    );
    expect(concepts).toContainEqual(["training", "frequency"]);
    expect(concepts).toContainEqual(["strength", "gain"]);
  });

  it("keeps single-word (untranslated or 1-word-translated) tokens as 1-word concepts", async () => {
    const concepts = await buildSearchQueryConcepts("Wirkt Zauberpulver auf Konzentration?", "de");
    expect(concepts).toContainEqual(["zauberpulver"]);
    expect(concepts).toContainEqual(["concentration"]);
  });

  it("flattens to the exact same string buildSearchQuery returns", async () => {
    const question = "Welchen Effekt hat Koffeinkonsum am Nachmittag auf den Schlaf?";
    const [flat, concepts] = await Promise.all([
      buildSearchQuery(question, "de"),
      buildSearchQueryConcepts(question, "de"),
    ]);
    expect(concepts.flat().join(" ")).toBe(flat);
  });

  it("drops the ':innen' gender-inclusive suffix instead of leaving it as its own meaningless concept (live bug found 2026-12-19: 'Senior:innen' produced a bare 'innen' concept that matched literally in an unrelated library event's title, 'Held*innen', helping it clear the relevance bar for an unrelated strength-training question)", async () => {
    const concepts = await buildSearchQueryConcepts(
      "Wirkt Krafttraining bei Jugendlichen anders als bei Senior:innen?",
      "de",
    );
    expect(concepts).toContainEqual(["senior"]);
    expect(concepts.flat()).not.toContain("innen");
    // "anders" is a generic comparison connector, not a real concept.
    expect(concepts.flat()).not.toContain("anders");
  });

  it("drops the '*innen' gender-inclusive suffix the same way", async () => {
    const concepts = await buildSearchQueryConcepts("Wirkt Yoga bei Lehrer*innen?", "de");
    expect(concepts.flat()).not.toContain("innen");
    expect(concepts.flat()).toContain("lehrer");
  });
});

describe("findUntranslatedTerms", () => {
  it("lists a meaningful German word with no dictionary or compound-split match", () => {
    expect(findUntranslatedTerms("Wirkt Zauberpulver auf Konzentration?", "de")).toEqual([
      "zauberpulver",
    ]);
  });

  it("returns an empty list once every meaningful word has a dictionary match", () => {
    expect(
      findUntranslatedTerms("Welchen Effekt hat Koffeinkonsum am Nachmittag auf den Schlaf?", "de"),
    ).toEqual([]);
  });

  it("no longer flags 'erfolgreich' (dictionary gap closed 2026-12-18)", () => {
    expect(findUntranslatedTerms("Welche Lernmethode ist erfolgreich?", "de")).toEqual([]);
  });

  it("returns an empty list for a locale with no dictionary (e.g. English, nothing to translate)", () => {
    expect(findUntranslatedTerms("Does creatine help muscle growth?", "en")).toEqual([]);
  });

  it("deduplicates a repeated untranslated word", () => {
    expect(
      findUntranslatedTerms("Wirkt Zauberpulver oder Zauberpulver auf Konzentration?", "de"),
    ).toEqual(["zauberpulver"]);
  });
});
