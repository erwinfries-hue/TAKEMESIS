import { describe, expect, it } from "vitest";
import { topics } from "./topics";
import { evidenceChecks } from "./evidence-checks";
import { findUntranslatedTerms } from "@/lib/search/query-translation";

/**
 * Same purpose as query-translation's untranslated-terms-sweep.test.ts, but
 * for the taxonomy's own seed content (topics.ts example questions,
 * evidence-checks.ts questions) instead of the free-typed benchmark set.
 *
 * Why a separate sweep: the Elektroauto content gap (2026-12-23, Test-Sprint
 * first non-health marketing post — see topics.ts's own comment on
 * umwelt-nachhaltigkeit) was never caught by the benchmark sweep, because it
 * wasn't a benchmark question — it was a topics.ts *example* question that
 * had no dictionary coverage at all. This sweep closes that blind spot: any
 * future example added to topics.ts or evidence-checks.ts without matching
 * dictionary entries now fails a test immediately, instead of surfacing
 * later through a real marketing draft or a paying customer's search.
 *
 * First full run (2026-12-23) found ~70 pre-existing gaps across both files
 * — mostly French, which had never had a sweep like this run against it
 * before. Every genuine content word got a real dictionary entry
 * (de-en-dictionary.ts / fr-en-dictionary.ts); BASELINE below holds only
 * what's legitimately NOT a gap: identical-across-language loanwords/
 * technical terms (e.g. "performance", "melatonin" — same spelling in
 * English, so untranslated is already correct), numbers/chemical notation
 * ("3", "co2"), and "stabiler", which query-translation.ts's own
 * AUTO_LEARN_LOCALES comment documents as a deliberate exclusion (a 2026-07-29
 * incident where an AI fallback mistranslated it). Same growth-only rule as
 * the benchmark sweep: a baseline term becoming translated never fails this
 * test, only a genuinely NEW untranslated term does.
 */
const BASELINE: Record<string, string[]> = {
  "Welche Vorteile von Omega-3 sind gut belegt?": ["omega", "3"],
  "Quels bénéfices des oméga-3 sont bien étayés ?": ["oméga", "3"],
  "La créatine améliore-t-elle la performance mentale ou physique ?": ["performance"],
  // "inflammation" is identical in French and English (same limitation
  // as "performance"/"influence" above).
  "Les huiles végétales de graines favorisent-elles l'inflammation ?": ["inflammation"],
  "Les aliments ultra-transformés favorisent-ils le surpoids et les maladies métaboliques ?": ["ultra"],
  "Welchen Nutzen haben kurze, intensive Bewegungseinheiten gegenüber einem langen Workout?":
    ["langen", "workout"],
  "Quel bénéfice ont de courtes séances d'exercice intense par rapport à un long entraînement ?":
    ["intense", "long"],
  "Verändert der Nutri-Score die tatsächliche Kaufentscheidung im Supermarkt?": ["nutri", "score"],
  "Le Nutri-Score modifie-t-il réellement la décision d'achat au supermarché ?": ["nutri", "score"],
  "Quelle influence le fait de rester longtemps assis malgré une activité physique régulière le soir a-t-il sur le risque de mortalité ?":
    ["influence"],
  "Quels sont les effets du jeûne intermittent ?": ["intermittent"],
  "Welche Wirkung hat Melatonin bei verschiedenen Gruppen?": ["melatonin"],
  "Comment l'utilisation des écrans influence-t-elle le sommeil ?": ["influence"],
  "Comment un rythme de sommeil régulier influence-t-il la récupération ?": ["influence"],
  "Quelle méthode d'entraînement soutient le mieux la prise de muscle ?": ["muscle"],
  "Qu'est-ce qui améliore l'endurance le plus efficacement ?": ["endurance"],
  "Comment la fréquence d'entraînement influence-t-elle les gains de force ?": ["influence", "gains"],
  "Funktioniert Active Recall besser als Wiederlesen?": ["active", "recall"],
  "Welche Rolle spielt Spaced Repetition?": ["spaced", "repetition"],
  "Wie wirkt sich Interleaving auf den Lernerfolg aus?": ["interleaving"],
  "La prise de notes manuscrite améliore-t-elle la rétention ?": ["notes"],
  "Comment l'entrelacement influence-t-il la réussite de l'apprentissage ?": ["influence"],
  "Welchen Einfluss hat Multitasking auf die Arbeitsleistung?": ["multitasking"],
  "Comment le télétravail influence-t-il la productivité ?": ["influence"],
  "Quelle influence le multitâche a-t-il sur la performance au travail ?": ["influence", "performance"],
  "Les plages de concentration soutiennent-elles la performance au travail ?": ["concentration", "performance"],
  "Quels modèles de temps de travail améliorent la performance et le bien-être ?": ["performance"],
  "Comment les interruptions influencent-elles le travail concentré ?": ["interruptions"],
  "Quels avantages sociaux améliorent le plus la satisfaction des employé·es ?": ["satisfaction"],
  "Welche Methoden helfen beim Aufbau stabiler Gewohnheiten?": ["stabiler"],
  "Quelles interventions réduisent le stress quotidien ?": ["interventions", "stress"],
  "Quel est le lien entre les contacts sociaux et le bien-être général ?": ["contacts"],
  "Quel effet a l'entraînement à la pleine conscience sur la résilience au stress chez les actifs ?": ["stress"],
  "Quelles méthodes de communication améliorent la résolution de conflits ?": ["communication"],
  "Quels facteurs soutiennent la satisfaction relationnelle à long terme ?": ["satisfaction", "long"],
  "Quelle est l'efficacité de l'écoute active ?": ["active"],
  "Comment la reconnaissance influence-t-elle la satisfaction dans les relations ?": ["influence", "satisfaction"],
  "Welche Rolle spielt Routine für die kindliche Entwicklung?": ["routine"],
  "Quel rôle joue la routine dans le développement de l'enfant ?": ["routine"],
  "Comment la lecture à voix haute influence-t-elle le développement du langage ?": ["influence"],
  // Added 2026-12-23 (Final-Launch-Audit, Themenkatalog-Breitenrecherche):
  // "parents" is identical in French and English — an identity mapping
  // can never satisfy findUntranslatedTerms's "translated !== original"
  // check, same limitation already documented above for "influence" etc.
  "L'utilisation des écrans par les parents nuit-elle au développement du langage chez les jeunes enfants ?":
    ["parents"],
  "Welche Labels beeinflussen das Kaufverhalten nachweislich?": ["labels"],
  "Quelle influence la durabilité a-t-elle sur le comportement d'achat ?": ["influence"],
  "Comment l'emballage influence-t-il le comportement d'achat ?": ["influence"],
  "Quels labels influencent démontrablement le comportement d'achat ?": ["labels"],
  "Wie wirksam ist Recycling im Vergleich zu Konsumreduktion?": ["recycling"],
  "Welche Massnahmen reduzieren den CO2-Fussabdruck im Alltag nachweislich?": ["co2"],
  "Quelles alternatives d'emballage obtiennent de meilleurs résultats dans les études ?": ["alternatives"],
  "Quels modes de mobilité ont l'effet écologique mesurable le plus important ?": ["modes", "important"],
  "Quels changements alimentaires ont l'effet écologique le plus important ?": ["important"],
  "Wie beeinflusst der Einsatz von KI-Tools das digitale Lernverhalten?": ["tools"],
  "Wie wirken sich Smartphone-Benachrichtigungen auf das digitale Wohlbefinden aus?": ["smartphone"],
  "Comment les réseaux sociaux influencent-ils la concentration et le bien-être ?": ["concentration"],
  "Comment l'utilisation d'outils d'IA influence-t-elle le comportement d'apprentissage numérique ?": ["influence"],
  "Comment les interruptions numériques influencent-elles la performance ?": ["interruptions", "performance"],
  "Comment les notifications sur smartphone influencent-elles le bien-être numérique ?": ["notifications", "smartphone"],
  "Senkt Omega-3 das Risiko für Herzinfarkt?": ["omega", "3"],
  "Les oméga-3 réduisent-ils le risque d'infarctus ?": ["oméga", "3"],
  "L'acupuncture est-elle efficace contre les douleurs chroniques ?": ["acupuncture"],
  "Les probiotiques soulagent-ils les symptômes du syndrome de l'intestin irritable ?": ["syndrome", "irritable"],
};

describe("untranslated-terms sweep (topics.ts + evidence-checks.ts)", () => {
  const cases: { source: string; question: string; locale: "de" | "fr" }[] = [];
  for (const topic of topics) {
    for (const locale of ["de", "fr"] as const) {
      for (const example of topic[locale].examples) {
        cases.push({ source: `topics/${topic.slug}`, question: example, locale });
      }
    }
  }
  for (const check of evidenceChecks) {
    for (const locale of ["de", "fr"] as const) {
      cases.push({ source: `evidence/${check.slug}`, question: check[locale].question, locale });
    }
  }

  it.each(cases.map(({ source, question, locale }) => [source, question, locale] as const))(
    "finds no new untranslated terms in [%s] %s",
    (_source, question, locale) => {
      const actual = findUntranslatedTerms(question, locale);
      const baseline = new Set(BASELINE[question] ?? []);
      const newTerms = actual.filter((term) => !baseline.has(term));

      expect(
        newTerms,
        `new untranslated term(s) ${JSON.stringify(newTerms)} for: "${question}" — ` +
          "either add a dictionary entry (de-en-dictionary.ts/fr-en-dictionary.ts) for a " +
          "real, recurring term, or add it to this file's BASELINE with a short note if " +
          "it's a legitimate identical-spelling loanword/number that doesn't need one",
      ).toHaveLength(0);
    },
  );
});
