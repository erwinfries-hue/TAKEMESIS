import { describe, expect, it } from "vitest";
import { BENCHMARK, NON_RESEARCH_CATEGORIES } from "@/lib/classification/benchmark-questions";
import { findUntranslatedTerms } from "./query-translation";

/**
 * Erwin (2026-12-19) asked whether a market analysis of the top 500-1000
 * real questions could drive proactive dictionary expansion. Proposed
 * instead, as a cheaper, continuously-running alternative that needs no
 * invented usage data (CLAUDE.md: never fabricate source coverage/data):
 * this automated sweep, which surfaces every genuinely untranslated
 * content word across the benchmark question set on every test run,
 * instead of relying on another one-off manual pass like the one that
 * found "darmkrebsrisiko"/"kaffee"/"schmerzen" etc. the same day.
 *
 * This is NOT a "zero untranslated terms" gate — that would be far too
 * strict: many terms here are legitimately left untranslated (numbers,
 * English loanwords like "Homeschooling"/"Multitasking", fictional product
 * names, niche one-off vocabulary not worth a permanent dictionary entry).
 * Instead, BASELINE records the currently-accepted untranslated terms per
 * question, and the test only fails when something NEW and unexpected
 * shows up for a question — either a genuinely new benchmark question with
 * untranslated terms nobody has reviewed yet, or a regression (a dictionary
 * entry or stopword silently broken, making a previously-translated term
 * untranslated again). Dictionary *improvements* (a baseline term becoming
 * translated) never fail this test — only growth beyond the baseline does.
 *
 * On a failure: review the listed new terms. If they're worth a permanent
 * dictionary entry (a real, recurring research term), add one to
 * de-en-dictionary.ts and remove the term from BASELINE below. If they're
 * a one-off/niche/non-German/loanword term not worth maintaining forever,
 * just add it to BASELINE with a short note why.
 */
const BASELINE: Record<string, string[]> = {
  "Hilft regelmässiger Ausdauersport gegen Depressionen?": ["depressionen"],
  "Senkt Omega-3 das Risiko für Herzinfarkt?": ["omega", "3"],
  "Senkt Zucker-Reduktion das Risiko für Typ-2-Diabetes?": ["2", "diabetes"],
  "Hilft Kreatin beim Muskelaufbau?": [],
  "Wirkt Melatonin gegen Jetlag?": ["melatonin", "jetlag"],
  "Verbessert ausreichend Schlaf die Gedächtnisleistung?": ["ausreichend"],
  "Verbessert Kaffee die kognitive Leistung am Morgen?": ["kognitive", "morgen"],
  "Erhöht rotes Fleisch das Darmkrebsrisiko?": [],
  "Ist gesättigtes Fett ungesund für das Herz?": [],
  "Verbessert Kaffee die Lebenserwartung?": [],
  "Wirkt Akupunktur gegen chronische Schmerzen?": ["akupunktur"],
  "Erhöht Alkoholkonsum in geringen Mengen die Lebenserwartung?": ["geringen", "mengen"],
  "Hilft ein Nahrungsergänzungsmittel namens 'Zelltonin-X' beim Abnehmen?": [
    "nahrungsergänzungsmittel",
    "namens",
    "zelltonin",
    "x",
    "abnehmen",
  ],
  "Wie viele Studien zu digitalem Detox bei Berufstätigen über 50 in ländlichen Regionen gibt es?": [
    "viele",
    "digitalem",
    "detox",
    "berufstätigen",
    "50",
    "ländlichen",
    "regionen",
    "gibt",
  ],
  "Ist 'Erdung' (Barfusslaufen) wissenschaftlich belegt gesundheitsfördernd?": [
    "erdung",
    "barfusslaufen",
    "gesundheitsfördernd",
  ],
  "Verbessert Mikrodosierung von LSD die Kreativität am Arbeitsplatz?": [
    "mikrodosierung",
    "lsd",
    "kreativität",
  ],
  "Wirkt sich Grünfläche in der Nachbarschaft auf die psychische Gesundheit aus?": [
    "grünfläche",
    "nachbarschaft",
  ],
  "Verbessert das Tragen von Kupferarmbändern die Gelenkgesundheit?": [
    "tragen",
    "kupferarmbändern",
    "gelenkgesundheit",
  ],
  "Senkt eine Diätpille namens 'Fatblock-3000' das Körpergewicht nachhaltig?": [
    "diätpille",
    "namens",
    "fatblock",
    "3000",
    "körpergewicht",
    "nachhaltig",
  ],
  "Beeinflusst die Mondphase die Schlafqualität bei Erwachsenen über 80?": ["mondphase", "80"],
  "Verbessert Homöopathie das Immunsystem?": ["homöopathie"],
  "Macht die Nutzung von Kryptowährungen impulsiver beim Konsum?": [
    "nutzung",
    "kryptowährungen",
    "impulsiver",
  ],
  "Führt hoher Zuckerkonsum bei Kindern zu Verhaltensauffälligkeiten?": [
    "hoher",
    "kindern",
    "verhaltensauffälligkeiten",
  ],
  "Wirkt Intervallfasten bei übergewichtigen postmenopausalen Frauen anders als bei jungen Männern?": [
    "übergewichtigen",
    "jungen",
    "männern",
  ],
  "Welche Konsequenzen hat Schlafmangel bei Schichtarbeiter:innen im Vergleich zu Büroangestellten?": [
    "konsequenzen",
    "schlafmangel",
    "schichtarbeiter",
    "büroangestellten",
  ],
  "Macht Homeschooling Kinder sozial isolierter als Regelschule?": [
    "homeschooling",
    "sozial",
    "isolierter",
    "regelschule",
  ],
  "Verbessert Gamification die Lernmotivation bei Erwachsenen in der Weiterbildung?": [
    "gamification",
    "lernmotivation",
    "weiterbildung",
  ],
  "Wirkt Krafttraining bei Jugendlichen anders als bei Senior:innen?": [
    "krafttraining",
    "jugendlichen",
    "senior",
  ],
  "Verursachen Impfungen Autismus?": [],
  "Hilft Hydroxychloroquin gegen COVID-19 bei gesunden Erwachsenen?": [
    "hydroxychloroquin",
    "covid",
    "19",
    "gesunden",
  ],
  "Verbessert eine Stammzellentherapie die Herzfunktion nach einem Infarkt?": ["stammzellentherapie"],
  "Führt eine Grapefruitsaft-Diät zu nachhaltigem Gewichtsverlust?": [
    "grapefruitsaft",
    "diät",
    "nachhaltigem",
    "gewichtsverlust",
  ],
  "Ist gesund essen teurer?": ["essen", "teurer"],
  "Macht Erfolg glücklich?": ["erfolg", "glücklich"],
  "Sind Nahrungsergänzungsmittel sinnvoll?": ["nahrungsergänzungsmittel"],
  "Ist mehr Information immer besser?": ["information", "immer"],
  "Schadet Multitasking generell?": ["multitasking"],
  // Added 2026-12-23 with the 3 new benchmark categories (FINAL_LAUNCH_AUDIT_PLAN.md).
  "Verbessert eine mediterrane Ernährung die kognitive Leistung im Alter?": ["mediterrane", "kognitive"],
  "Senkt Vitamin D die Sturzrate bei älteren Menschen?": ["vitamin", "d", "sturzrate", "älteren", "menschen"],
  "Wirkt sich Lärmbelastung am Arbeitsplatz auf die Konzentrationsfähigkeit aus?": [
    "lärmbelastung",
    "konzentrationsfähigkeit",
  ],
  "Verbessert Achtsamkeitstraining die Stressresilienz bei Berufstätigen?": [
    "stressresilienz",
    "berufstätigen",
  ],
  "Was zeigen systematische Reviews zur Wirkung von Probiotika bei Reizdarmsyndrom?": [
    "zeigen",
    "systematische",
    "reviews",
    "reizdarmsyndrom",
  ],
  "Was zeigen Meta-Analysen zur Wirkung von Omega-3-Fettsäuren bei Depression?": [
    "zeigen",
    "meta",
    "analysen",
    "omega",
    "3",
    "fettsäuren",
    "depression",
  ],
  "Wie wirksam ist kognitive Verhaltenstherapie bei Schlaflosigkeit laut Metaanalysen?": [
    "kognitive",
    "verhaltenstherapie",
    "schlaflosigkeit",
    "laut",
    "metaanalysen",
  ],
  // "creatin" (alternate spelling of "kreatin") — this cross_lingual_synonyms
  // case originally surfaced it as missing from the DE-EN dictionary; now
  // fixed (de-en-dictionary.ts, Final-Launch-Audit Testblock 1, 2026-12-23)
  // and re-verified against the real function.
  "Hilft Creatin beim Muskelaufbau?": [],
  // English: already in the target language, no dictionary lookup applies.
  "Does creatine supplementation increase muscle mass?": [],
  // French: FR_EN_DICTIONARY already covers "créatine"/"prise"/"musculaire";
  // "aide" and "masse" are the real remaining gap.
  "Aide la créatine à la prise de masse musculaire ?": ["aide", "masse"],
};

describe("untranslated-terms sweep (benchmark questions)", () => {
  const researchCases = BENCHMARK.filter((benchmarkCase) => !NON_RESEARCH_CATEGORIES.has(benchmarkCase.category));

  it("covers every non-adversarial benchmark question in BASELINE", () => {
    for (const { question } of researchCases) {
      expect(BASELINE, `BASELINE is missing an entry for: "${question}"`).toHaveProperty(question);
    }
  });

  it.each(
    researchCases.map((benchmarkCase) => [benchmarkCase.category, benchmarkCase.question, benchmarkCase.locale ?? "de"] as const),
  )(
    "finds no new untranslated terms for [%s] %s",
    (_category, question, locale) => {
      const actual = findUntranslatedTerms(question, locale);
      const baseline = new Set(BASELINE[question] ?? []);
      const newTerms = actual.filter((term) => !baseline.has(term));

      expect(
        newTerms,
        `new untranslated term(s) ${JSON.stringify(newTerms)} for: "${question}" — ` +
          "either add a dictionary entry (de-en-dictionary.ts) for a real, recurring " +
          "term, or add it to this file's BASELINE with a short note if it's a " +
          "legitimate one-off/loanword that doesn't need one",
      ).toHaveLength(0);
    },
  );
});
