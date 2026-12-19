import { describe, expect, it } from "vitest";
import {
  computeRelevanceScore,
  isUnaskedAnimalProductionRecord,
  meetsRelevanceThreshold,
} from "./relevance";
import { makeRecord } from "./test-fixtures";

describe("computeRelevanceScore", () => {
  it("scores 1 when every query term appears in the title", () => {
    const record = makeRecord({ title: "Spaced Repetition Improves Long-Term Retention" });
    expect(computeRelevanceScore("spaced repetition retention", record)).toBe(1);
  });

  it("scores partial overlap proportionally", () => {
    const record = makeRecord({ title: "Spaced Repetition and Memory", abstract: null });
    // 2 of 3 query terms ("spaced", "repetition") appear; "unrelatedword" does not.
    expect(computeRelevanceScore("spaced repetition unrelatedword", record)).toBeCloseTo(2 / 3);
  });

  it("scores 0 when nothing overlaps", () => {
    const record = makeRecord({ title: "Completely Different Topic", abstract: null });
    expect(computeRelevanceScore("spaced repetition", record)).toBe(0);
  });

  it("also searches the abstract, not just the title, but weights an abstract-only match at half a title match (research-quality analysis, 2026-12-19: a title match is a much stronger relevance signal than an abstract-only one — see TITLE_MATCH_WEIGHT's doc comment)", () => {
    const record = makeRecord({
      title: "A Generic Study",
      abstract: "This paper investigates spaced repetition effects.",
    });
    expect(computeRelevanceScore("spaced repetition", record)).toBe(0.5);
  });

  it("weights a title match at full strength and an abstract-only match at half, for the same record", () => {
    const record = makeRecord({
      title: "Spaced Repetition Improves Retention",
      abstract: "This paper also discusses active recall as a related technique.",
    });
    // "spaced"/"repetition"/"retention" all in the title (full weight);
    // "recall" only in the abstract (half weight) -> (3*2 + 1*1) / (4*2) = 0.875.
    expect(computeRelevanceScore("spaced repetition retention recall", record)).toBeCloseTo(0.875);
  });

  it("returns 0 for an empty query rather than dividing by zero", () => {
    const record = makeRecord({ title: "Anything" });
    expect(computeRelevanceScore("   ", record)).toBe(0);
  });

  it("does not let generic connector words alone count as relevance (real production case)", () => {
    // "Hilft Kreatin beim Muskelaufbau?" vs. a record only sharing "hilft"/"beim".
    const record = makeRecord({ title: "Offene Kultur hilft beim Risikomanagement", abstract: null });
    const score = computeRelevanceScore("Hilft Kreatin beim Muskelaufbau?", record);
    expect(score).toBeLessThan(0.4);
  });

  it("still scores highly when the actual content terms overlap, ignoring stopwords", () => {
    const record = makeRecord({
      title: "Botenstoff hilft beim Muskelaufbau bei Muskelschwund",
      abstract: null,
    });
    const score = computeRelevanceScore("Hilft Kreatin beim Muskelaufbau?", record);
    expect(score).toBeGreaterThanOrEqual(0.4);
  });

  it("ignores German and English stopwords when tokenizing (they never count toward the denominator)", () => {
    const record = makeRecord({ title: "Retention", abstract: null });
    // "does" and "the" are stopwords - "retention" is the only meaningful term.
    expect(computeRelevanceScore("does the retention", record)).toBe(1);
  });

  it("treats 'warum' ('why') as a stopword, not a meaningful term", () => {
    const record = makeRecord({ title: "Etwas ganz anderes", abstract: null });
    expect(computeRelevanceScore("warum ist das so", record)).toBe(0);
  });
});

describe("meetsRelevanceThreshold", () => {
  it("real production case (2026-08-05): a nonsense trivia question no longer matches unrelated German papers sharing only 'warum'/'hoch'", () => {
    // "Warum ist der Eiffelturm so hoch?" — "eiffelturm" is untranslated
    // (not in the DE-EN dictionary), so each meaningful word becomes its
    // own 1-word concept, same as buildSearchQueryConcepts would produce.
    const concepts = [["warum"], ["eiffelturm"], ["hoch"]];
    const unrelatedRecords = [
      makeRecord({
        title:
          'Ökonomische (Fehl-)Anreize der Siedlungsflächenentwicklung – Warum ist der Druck auf die „Grüne Wiese" so hoch?',
        abstract: null,
      }),
      makeRecord({
        title: "55 Kirchensteuer Warum ist die Kirchensteuer in Deutschland unterschiedlich hoch?",
        abstract: null,
      }),
      makeRecord({ title: "Warum sind die Abbruchzahlen in Mathe so hoch?", abstract: null }),
    ];
    for (const record of unrelatedRecords) {
      expect(meetsRelevanceThreshold(concepts, record)).toBe(false);
    }
  });

  it("still matches a record that genuinely contains all concept words", () => {
    const concepts = [["warum"], ["eiffelturm"], ["hoch"]];
    const record = makeRecord({
      title: "Warum ist der Eiffelturm so hoch gebaut worden?",
      abstract: null,
    });
    expect(meetsRelevanceThreshold(concepts, record)).toBe(true);
  });

  it("real production case (2026-08-05): 'measures' + 'everyday life' alone no longer clear the bar for an unrelated climate-change query", () => {
    // buildSearchQueryConcepts("Welche Massnahmen reduzieren den
    // CO2-Fussabdruck im Alltag nachweislich?", "de") produces this concept
    // shape: [["measures"],["co2"],["footprint"],["everyday","life"],["demonstrably"]].
    // Both records below only ever share "measures" and "everyday"/"life"
    // with the query — nothing climate-related — but used to clear the
    // 40%-of-5-concepts bar (2/5) purely on those two generic concepts.
    const concepts = [["measures"], ["co2"], ["footprint"], ["everyday", "life"], ["demonstrably"]];
    const unrelatedRecords = [
      makeRecord({
        title:
          "Subjective and physiological measures reveal emotionally salient moments in virtual everyday life",
        abstract: null,
      }),
      makeRecord({
        title: "Repressive Measures and Everyday Life of Different Segments of Belarusian Society",
        abstract: null,
      }),
    ];
    for (const record of unrelatedRecords) {
      expect(meetsRelevanceThreshold(concepts, record)).toBe(false);
    }

    // The genuinely relevant record (real climate/CO2 content) still passes.
    const relevant = makeRecord({
      title: "Energy Storage Assessment Towards Lowest Life Cycle CO2 Footprint",
      abstract: null,
    });
    expect(meetsRelevanceThreshold(concepts, relevant)).toBe(true);
  });

  it("LAUNCH_V2_QUALITY_AUDIT.md §1.2: a record saying 'cardiovascular' instead of 'heart' now clears a 1-concept bar", () => {
    const concepts = [["heart"], ["sleep"]];
    const record = makeRecord({
      title: "Sleep Duration and Cardiovascular Disease Risk in Adults",
      abstract: null,
    });
    expect(meetsRelevanceThreshold(concepts, record)).toBe(true);
  });

  it("LAUNCH_V2_QUALITY_AUDIT.md §1.2: a British-spelling record ('behaviour') now matches a query concept spelled the American way ('behavior')", () => {
    const concepts = [["eating", "behavior"]];
    const record = makeRecord({
      title: "Parental Influence on Children's Eating Behaviour",
      abstract: null,
    });
    expect(meetsRelevanceThreshold(concepts, record)).toBe(true);
  });

  it("still excludes a record that shares no real synonym with the query", () => {
    const concepts = [["heart"]];
    const record = makeRecord({ title: "Effects of Sleep Deprivation on Reaction Time", abstract: null });
    expect(meetsRelevanceThreshold(concepts, record)).toBe(false);
  });

  describe("requireCoOccurrence (#3, research-quality analysis, 2026-12-19 — off by default, RELEVANCE_COOCCURRENCE_ENABLED)", () => {
    // Reproduces the real live-found false positive: a public library event
    // listing matched "jugendliche" ("adolescents") + "senioren" ("seniors")
    // only because both happened to appear, far apart, in an unrelated
    // audience-tag sentence — nowhere near each other, and nowhere near the
    // record's actual (Greek-mythology) subject.
    const farApartRecord = makeRecord({
      title: "Von Held Innen und Goett Innen Griechische Mythologie",
      // "jugendliche" and "senioren" are both present, but separated by 20
      // unrelated filler tokens — well beyond CO_OCCURRENCE_WINDOW_TOKENS
      // (15), the same way the real library-event listing's two audience
      // tags were nowhere near each other in the actual text.
      abstract: `jugendliche ${Array(20).fill("filler").join(" ")} senioren`,
    });
    const sameContextRecord = makeRecord({
      title: "Krafttraining bei jugendliche und senioren im Vergleich",
      abstract: "jugendliche senioren vergleich",
    });

    it("is off by default — the far-apart case still passes, same as before this feature existed", () => {
      const concepts = [["jugendliche"], ["senioren"]];
      expect(meetsRelevanceThreshold(concepts, farApartRecord)).toBe(true);
    });

    it("rejects the far-apart case once enabled", () => {
      const concepts = [["jugendliche"], ["senioren"]];
      expect(
        meetsRelevanceThreshold(concepts, farApartRecord, { requireCoOccurrence: true }),
      ).toBe(false);
    });

    it("still accepts a record where both concepts genuinely appear close together", () => {
      const concepts = [["jugendliche"], ["senioren"]];
      expect(
        meetsRelevanceThreshold(concepts, sameContextRecord, { requireCoOccurrence: true }),
      ).toBe(true);
    });

    it("only applies to exactly 2 concepts — a 1-concept question has nothing to co-occur with", () => {
      const concepts = [["senioren"]];
      expect(
        meetsRelevanceThreshold(concepts, farApartRecord, { requireCoOccurrence: true }),
      ).toBe(true);
    });

    it("never overrides the existing concept-match requirement — a concept missing entirely still excludes, co-occurrence or not", () => {
      const concepts = [["jugendliche"], ["nonexistentterm"]];
      expect(
        meetsRelevanceThreshold(concepts, farApartRecord, { requireCoOccurrence: true }),
      ).toBe(false);
    });

    // Real limitation found live, 2026-12-19, fixed the same night: this
    // exact abstract (The creatine kinase system and pleiotropic effects of
    // creatine, real PubMed record) defines "creatine (Cr)" in its first
    // sentence, then uses only "Cr" for the rest of the text — including
    // right next to "muscle...growth" near the end — so the literal word
    // "creatine" never occurs close to "muscle"/"growth", even though the
    // review substantively discusses exactly that.
    const creatineKinaseAbstract =
      "The pleiotropic effects of creatine (Cr) are based mostly on the functions of the enzyme " +
      "creatine kinase (CK) and its high-energy product phosphocreatine (PCr). " +
      `${Array(30).fill("filler").join(" ")} ` +
      "The stimulating effects of Cr for muscle and bone growth and maintenance are now recognized.";

    it("resolves a 'longform (Shortform)' abbreviation so a later mention via the short form still counts for co-occurrence (fix for the real limitation above)", () => {
      const record = makeRecord({ title: "Creatine Review", abstract: creatineKinaseAbstract });
      const concepts = [["creatine"], ["muscle", "growth"]];
      expect(
        meetsRelevanceThreshold(concepts, record, { requireCoOccurrence: true }),
      ).toBe(true);
    });

    it("does not invent an abbreviation match when none is actually defined in the text", () => {
      const record = makeRecord({
        title: "Unrelated",
        abstract: `creatine ${Array(20).fill("filler").join(" ")} cr muscle growth`,
      });
      const concepts = [["creatine"], ["muscle", "growth"]];
      // "cr" appears, but with no "creatine (Cr)"-style definition anywhere
      // in this text, it's just an unrelated token, not a resolved alias —
      // co-occurrence correctly still fails here.
      expect(
        meetsRelevanceThreshold(concepts, record, { requireCoOccurrence: true }),
      ).toBe(false);
    });

    it("resolves a genuine multi-word acronym too, not just single-word truncations", () => {
      const record = makeRecord({
        title: "Trial Report",
        abstract: `This randomized controlled trial (RCT) ${Array(20).fill("filler").join(" ")} RCT design was robust`,
      });
      const concepts = [["randomized"], ["design"]];
      expect(
        meetsRelevanceThreshold(concepts, record, { requireCoOccurrence: true }),
      ).toBe(true);
    });
  });

  it("the real false positive this fixes: a library event's '*innen' gender-suffix usage no longer produces a bare 'innen' token that coincidentally matches a query's own stray 'innen'/'anders' fragments (live bug found 2026-12-19)", () => {
    const record = makeRecord({
      title: "Von Held*innen und Gött*innen – Griechische Mythologie mal anders in der Stadtteilbücherei",
      abstract: "Öffentliche Bibliotheken sind längst nicht mehr nur Orte zum Ausleihen.",
    });
    // Reproduces query-translation.ts's buildSearchQueryConcepts output for
    // "Wirkt Krafttraining bei Jugendlichen anders als bei Senior:innen?"
    // BEFORE the fix (["krafttraining"],["jugendlichen"],["anders"],["senior"],["innen"])
    // — "anders" and "innen" should no longer exist as concepts at all
    // (query-translation.test.ts covers that), but this confirms the
    // record-text side independently: even if a bare "innen"/"anders"
    // concept were ever passed in, this title no longer offers a clean
    // "innen" token to match against, since the gender-suffix is stripped
    // the same way on both sides.
    const concepts = [["krafttraining"], ["jugendlichen"], ["senior"]];
    expect(meetsRelevanceThreshold(concepts, record)).toBe(false);
  });
});

describe("isUnaskedAnimalProductionRecord", () => {
  const creatineMuscleGrowthConcepts = [["kreatin"], ["muskelaufbau"]];

  it("the real production case this fixes (2026-12-19): a farmed-fish creatine/feed study for a human creatine question", () => {
    const record = makeRecord({
      title:
        "Dietary creatine differentially regulates growth, hepatic lipid metabolism and muscle characteristics in largemouth bass (Micropterus salmoides) under seasonal chronic temperature stress",
    });
    expect(isUnaskedAnimalProductionRecord(creatineMuscleGrowthConcepts, record)).toBe(true);
  });

  it("flags other curated farmed species the same way (carp, croaker, seabream)", () => {
    const carp = makeRecord({
      title: "Effects of dietary creatine on the muscle growth ... in juvenile grass carp",
    });
    const croaker = makeRecord({
      title: "Effects of creatine on growth performance, muscle quality ... of juvenile large yellow croaker",
    });
    const seabream = makeRecord({
      title: "Effects of dietary creatine supplementation in gilthead seabream muscle growth",
    });
    const crayfish = makeRecord({
      title: "Dietary creatine promoted growth performance, muscle growth ... in red swamp crayfish",
    });
    expect(isUnaskedAnimalProductionRecord(creatineMuscleGrowthConcepts, carp)).toBe(true);
    expect(isUnaskedAnimalProductionRecord(creatineMuscleGrowthConcepts, croaker)).toBe(true);
    expect(isUnaskedAnimalProductionRecord(creatineMuscleGrowthConcepts, seabream)).toBe(true);
    expect(isUnaskedAnimalProductionRecord(creatineMuscleGrowthConcepts, crayfish)).toBe(true);
  });

  it("the real venue-only case this fixes (2026-12-19): a title with no species word, published in an animal-production-only journal", () => {
    const record = makeRecord({
      title: "Muscle Creatine: Its Possible Relationship to Inherited Differences in the Growth Potential on Argentine Deficient Diets",
      venue: "Poultry Science",
    });
    expect(isUnaskedAnimalProductionRecord(creatineMuscleGrowthConcepts, record)).toBe(true);
  });

  it("never flags a record in a general nutrition/physiology venue that merely also publishes some animal studies", () => {
    const record = makeRecord({
      title: "Creatine supplementation and muscle growth in humans",
      venue: "British Journal of Nutrition",
    });
    expect(isUnaskedAnimalProductionRecord(creatineMuscleGrowthConcepts, record)).toBe(false);
  });

  it("never flags lab-model-organism studies (rat, mice, pig) — a deliberately narrow first version, also found live 2026-12-19: these are legitimate animal evidence (flagged elsewhere as such), not farmed-food-production false positives", () => {
    const rat = makeRecord({ title: "Growth hormone effects on creatine uptake by muscle in the hypophysectomized rat" });
    const mice = makeRecord({ title: "A study on the effect of feeding creatine on growth and its distribution in the liver and muscle of normal mice" });
    const pig = makeRecord({ title: "Some aspects of the role of muscle creatine in growth of the young pig" });
    expect(isUnaskedAnimalProductionRecord(creatineMuscleGrowthConcepts, rat)).toBe(false);
    expect(isUnaskedAnimalProductionRecord(creatineMuscleGrowthConcepts, mice)).toBe(false);
    expect(isUnaskedAnimalProductionRecord(creatineMuscleGrowthConcepts, pig)).toBe(false);
  });

  it("never flags a genuine human study with no species term in the title", () => {
    const record = makeRecord({
      title: "Creatine Supplementation for Muscle Growth: A Scoping Review of Randomized Clinical Trials",
    });
    expect(isUnaskedAnimalProductionRecord(creatineMuscleGrowthConcepts, record)).toBe(false);
  });

  it("never flags a record whose species term only appears in the abstract, not the title", () => {
    const record = makeRecord({
      title: "Creatine supplementation and muscle growth: a review",
      abstract: "Unlike in bass or carp, the mechanism in humans differs substantially.",
    });
    expect(isUnaskedAnimalProductionRecord(creatineMuscleGrowthConcepts, record)).toBe(false);
  });

  it("never excludes anything if the question itself asked about that species", () => {
    const record = makeRecord({
      title: "Dietary creatine and muscle growth in juvenile grass carp",
    });
    const concepts = [["kreatin"], ["muskelaufbau"], ["carp"]];
    expect(isUnaskedAnimalProductionRecord(concepts, record)).toBe(false);
  });
});

describe("meetsRelevanceThreshold — 'lindert' stopword (2026-12-19 live finding)", () => {
  it("the real production case this fixes: 'X lindert Y-Symptome' headlines about a completely different topic no longer clear the fractional threshold", () => {
    // Reproduces query-translation.ts's buildSearchQueryConcepts output for
    // "Lindert Probiotika Symptome des Reizdarmsyndroms?" before the fix:
    // ["probiotics"], ["lindert"], ["symptome"], ["reizdarmsyndroms"] — 4
    // concepts, so the fractional (not full-match) rule applied, and real
    // off-topic headlines like "Antikörper lindert Symptome der Myasthenia
    // gravis" cleared 0.4 on "lindert" + "symptome" alone.
    const record = makeRecord({
      title: "Antikörper lindert Symptome der Myasthenia gravis",
    });
    const concepts = [["probiotics"], ["lindert"], ["symptome"], ["reizdarmsyndroms"]];
    expect(meetsRelevanceThreshold(concepts, record)).toBe(false);
  });

  it("still includes a record genuinely about both the treatment and the condition", () => {
    const record = makeRecord({
      title: "Probiotics relieve symptoms of irritable bowel syndrome",
      abstract: "Reizdarmsyndrom probiotics",
    });
    const concepts = [["probiotics"], ["lindert"], ["symptome"], ["reizdarmsyndroms"]];
    expect(meetsRelevanceThreshold(concepts, record)).toBe(true);
  });
});
