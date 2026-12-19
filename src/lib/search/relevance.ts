import type { NormalizedRecord } from "@/lib/source-adapters/types";
import { areSynonyms } from "./term-synonyms";

/**
 * Closed-class function words (articles, prepositions, conjunctions,
 * pronouns, auxiliary/modal verb forms, question words) in German, English,
 * and French — the three locales this app ships. Filtering these out
 * matters because real questions are heavily templated around a handful of
 * generic connector words ("hilft", "wirkt", "verbessert" show up across
 * nearly every topic's example questions); without this, those words alone
 * could make a totally unrelated record look relevant.
 */
export const STOPWORDS = new Set([
  // German
  "der", "die", "das", "den", "dem", "des", "ein", "eine", "einen", "einem",
  "einer", "eines", "und", "oder", "aber", "wie", "was", "wer", "wen", "wem",
  "wessen", "welche", "welcher", "welches", "welchen", "welchem",
  // Live bug found 2026-08-05: "warum" ("why") was missing from this list
  // — a trivia question ("Warum ist der Eiffelturm so hoch?", not a
  // researchable evidence question at all) matched real but wholly
  // unrelated German-language papers that happened to share only "warum"
  // + "hoch" ("so hoch" = "so tall") in their titles, clearing the
  // relevance bar and the eligible_with_limitations threshold. "wieso" and
  // "weshalb" are the same word class (German has three ways to ask
  // "why"), added preventively for the same reason.
  "warum", "wieso", "weshalb", "ist",
  "sind", "war", "waren", "sein", "bin", "bist", "seid", "hat", "haben",
  "hatte", "hatten", "wird", "werden", "wurde", "wurden", "kann", "können",
  "konnte", "sollte", "sollten", "muss", "müssen", "darf", "dürfen", "nicht",
  "auch", "noch", "nur", "schon", "sehr", "mehr", "als", "am", "im", "in",
  "an", "auf", "aus", "bei", "beim", "bis", "durch", "für", "gegen", "mit",
  "nach", "seit", "über", "um", "unter", "von", "vor", "zu", "zur", "zum",
  "zwischen", "dass", "ob", "weil", "wenn", "während", "dich", "mich",
  "sich", "uns", "euch", "ihn", "ihm", "ihr", "ihre", "ihrer", "sie", "er",
  "es", "du", "ich", "wir",
  // German generic connector verbs — the actual question templates across
  // topics.ts's example questions ("Wirkt X gegen Y?", "Verbessert X den
  // Y?") and real user questions ("Hilft X beim Y?") lean on a small set of
  // these; without filtering them, a record can clear the relevance bar by
  // matching only the connector verb plus one generic noun, never the
  // question's actual subject (e.g. matching "hilft" + "Muskelaufbau" while
  // never mentioning "Kreatin").
  "hilft", "hilfst", "helfen", "half", "halfen", "geholfen",
  "wirkt", "wirkst", "wirken", "wirkte", "wirkten", "gewirkt",
  "verbessert", "verbesserst", "verbessern", "verbesserte", "verbesserten",
  "fördert", "förderst", "fördern", "förderte", "förderten", "gefördert",
  "unterstützt", "unterstützst", "unterstützen", "unterstützte",
  "unterstützten", "beeinflusst", "beeinflussen", "beeinflusste",
  "beeinflussten", "senkt", "senkst", "senken", "senkte", "senkten",
  "gesenkt", "erhöht", "erhöhst", "erhöhen", "erhöhte", "erhöhten",
  "reduziert", "reduzierst", "reduzieren", "reduzierte", "reduzierten",
  "steigert", "steigerst", "steigern", "steigerte", "steigerten",
  "schadet", "schadest", "schaden", "schadete", "schadeten", "geschadet",
  "schützt", "schützen", "schützte", "schützten", "geschützt",
  // "hängen zusammen" ("are related") — live bug found 2026-07-29: a
  // "Wie hängen X und Y zusammen?" question left both words untranslated
  // and, being real (if generic) German content words, diluted the
  // relevance match against otherwise-correct English record text down
  // below the threshold for a topic with genuinely good source coverage.
  "hängt", "hängen", "hing", "hingen", "gehangen", "zusammen",
  // Live bug found 2026-12-19: "anders" ("differently/other") — the
  // generic comparison connector in questions like "Wirkt X bei A anders
  // als bei B?" ("Does X affect A differently than B?") — was never
  // filtered, so it stood as its own concept. A public library's event
  // listing ("Griechische Mythologie mal ANDERS...") happened to contain
  // the literal word "anders" in a completely unrelated sense ("a
  // different take on Greek mythology"), which combined with another
  // unrelated coincidental match (see the ":innen"/"*innen" gender-suffix
  // tokenization fix below) to clear the 3+-concept relevance fraction for
  // a strength-training question with nothing to do with libraries or
  // mythology.
  "anders",
  // Found 2026-12-19 (follow-up sweep, Erwin: "Ich strebe das Optimum an"):
  // "macht"/"machen" ("makes") and "führt"/"führen" ("leads to") are the
  // same class of generic connector verb as "hilft"/"wirkt" above ("Macht
  // Erfolg glücklich?", "Führt hoher Zuckerkonsum... zu
  // Verhaltensauffälligkeiten?") but were never added — same risk: a
  // record could clear the relevance bar on the connector verb plus one
  // generic noun, never the question's actual subject. "generell"
  // ("generally") is a content-free modifier in the same vein as "auch"/
  // "nur" above.
  "macht", "machst", "machen", "machte", "machten", "gemacht",
  "führt", "führst", "führen", "führte", "führten", "geführt", "generell",
  "verursacht", "verursachst", "verursachen", "verursachte", "verursachten",
  // Found 2026-12-19 (Evidence-Library-Recherche, "Lindert Probiotika
  // Symptome des Reizdarmsyndroms?"): "lindert" ("relieves") is the exact
  // same class of generic connector verb as "hilft"/"wirkt" above, used
  // across a huge number of unrelated German medical-news headlines
  // ("X lindert Y-Symptome" is a near-universal headline template — real
  // live examples found: "Antikörper lindert Symptome der Myasthenia
  // gravis", "Schwarzkümmelöl lindert COVID-Symptome", none about
  // probiotics or irritable bowel syndrome at all). Left unstopped, a
  // 4-concept question ("probiotika", "lindert", "symptome",
  // "reizdarmsyndroms") falls under the fractional (not full-match)
  // relevance rule, and "lindert" + "symptome" alone cleared the 0.4
  // threshold on 15 completely off-topic headlines sharing only that
  // generic template, never the actual subject.
  "lindert", "linderst", "lindern", "linderte", "linderten", "gelindert",
  // English
  "the", "and", "or", "but", "if", "then", "than", "as", "of", "to", "in",
  "on", "at", "by", "for", "with", "about", "against", "between", "into",
  "through", "during", "before", "after", "above", "below", "from", "up",
  "down", "out", "off", "over", "under", "again", "further", "once", "here",
  "there", "when", "where", "why", "how", "all", "any", "both", "each",
  "few", "more", "most", "other", "some", "such", "nor", "not", "only",
  "own", "same", "too", "very", "can", "will", "just", "should", "now",
  "does", "did", "doing", "this", "that", "these", "those", "you", "he",
  "she", "it", "we", "they", "which", "whom", "are", "was", "were", "been",
  "being", "have", "has", "had",
  // English generic connector verbs, same rationale as the German set above
  "helps", "help", "helped", "helping", "affects", "affect", "affected",
  "affecting", "improves", "improve", "improved", "improving", "supports",
  "support", "supported", "supporting", "reduces", "reduce", "reduced",
  "reducing", "increases", "increase", "increased", "increasing", "boosts",
  "boost", "boosted", "boosting", "harms", "harm", "harmed", "harming",
  "protects", "protect", "protected", "protecting",
  // Live production case (2026-08-05): "Massnahmen" and "im Alltag" both
  // translate to "measures" and "everyday life" — near-universal phrasing
  // in scientific writing, not distinctive to any topic. With a query that
  // reduces to few concepts, matching only these two was enough to clear
  // the threshold: "Subjective and physiological measures reveal
  // emotionally salient moments in virtual everyday life" and "Repressive
  // Measures and Everyday Life of ... Belarusian Society" both passed
  // screening for a climate-change question that never mentions climate,
  // CO2, or anything related — they only ever matched "measures" +
  // "everyday life". Same rationale as the connector-verb stopwords above:
  // a word this generic can't be allowed to stand in for the question's
  // actual subject. (German/French mirror: "massnahme(n)"/"mesure(s)" and
  // "alltag"/"alltäglich"/"quotidien(ne/s)" all translate to these same
  // English words, so stopwording them here covers all three locales.)
  "measures", "measure", "everyday", "life",
  // French — this list's own doc comment already claimed German/English/
  // French coverage, but no French section actually existed until this
  // fix (found alongside the "warum" gap above, same root cause: relevance
  // scoring and query-translation tokenization both call this same
  // STOPWORDS set — see query-translation.ts's RELEVANCE_STOPWORDS merge —
  // so a missing entry here weakens screening for that locale specifically).
  // Mirrors classification/domain.ts's STOPWORDS_FR, the one place this
  // list already existed.
  "quelle", "quel", "quels", "quelles", "comment", "pourquoi", "est", "sont",
  "pour", "et", "ou", "le", "la", "les", "un", "une", "des", "du", "de",
  "dans", "sur", "à", "au", "aux", "avec", "ne", "pas", "se", "être", "sera",
  "peut", "peuvent", "par", "qui", "que", "quoi", "cette", "ce", "ces",
  "son", "sa", "ses", "avoir", "a", "ont", "avait", "avaient",
]);

/**
 * German gender-inclusive notation ("Senior:innen", "Held*innen") — live
 * bug found 2026-12-19: splitting ":"/"*" like any other punctuation left
 * a meaningless "innen"/"in" fragment as its own token, which then matched
 * literally wherever that fragment happened to appear in unrelated text
 * (a library event's title used "Held*innen"/"Gött*innen") and helped an
 * off-topic record clear the relevance bar for a completely different
 * question. Drop the suffix entirely — the base word alone is the real
 * search-relevant concept either way. query-translation.ts's own tokenize()
 * has the identical fix, for the same reason on the query side.
 */
function stripGenderInclusiveSuffixes(lowercasedText: string): string {
  return lowercasedText.replace(/[:*](innen|in)\b/g, "");
}

function tokenize(text: string): string[] {
  return stripGenderInclusiveSuffixes(text.toLowerCase())
    // äöüß: German. àâçéèêëîïôœùûüÿ: French accented characters — without
    // these, an untranslated French fallback token (no dictionary entry)
    // would get chopped into fragments at every accent instead of staying
    // one word, breaking the term-overlap match entirely.
    .replace(/[^a-z0-9äöüßàâçéèêëîïôœùûÿ]+/g, " ")
    .split(" ")
    .filter((word) => word.length > 2 && !STOPWORDS.has(word));
}

/**
 * Same as tokenize(), but keeps short (1-2 letter) tokens — needed so a
 * short abbreviation like "Cr" or "CK" survives to be looked up in the
 * alias map built by extractAbbreviationAliases. Used only for
 * requireCoOccurrence's position-finding (conceptsCoOccur below), never for
 * the main concept-match check above: that check already works correctly
 * via the term's own full-length literal occurrence(s) elsewhere in the
 * text in every real case found so far, so it's left untouched rather than
 * widening tokenize()'s general-purpose length filter (used everywhere
 * else in this codebase) just for this one feature.
 */
function tokenizeKeepingAbbreviations(text: string): string[] {
  return stripGenderInclusiveSuffixes(text.toLowerCase())
    .replace(/[^a-z0-9äöüßàâçéèêëîïôœùûÿ]+/g, " ")
    .split(" ")
    .filter((word) => word.length > 0 && !STOPWORDS.has(word));
}

/**
 * A title match counts for this much more than an abstract-only match in
 * `computeRelevanceScore` (ranking only — see that function's doc comment).
 * Research-quality analysis, 2026-12-19: a title is curated, dense text an
 * author chose to state the paper's actual subject; an abstract is long
 * enough that unrelated papers accumulate incidental overlap just by
 * writing at length (confirmed live: generic HR/organizational-psychology
 * papers with full abstracts kept outranking genuinely on-topic
 * cognitive-psychology papers for a "Multitasking und Arbeitsleistung"
 * query, purely because the off-topic papers' abstracts happened to
 * restate more of the query's literal words). 2 is a first, moderate,
 * easily-tunable step — not tuned to force a particular example's outcome.
 */
const TITLE_MATCH_WEIGHT = 2;
const ABSTRACT_MATCH_WEIGHT = 1;

/**
 * Query-term overlap with the record's title and abstract, weighted so a
 * title match counts for TITLE_MATCH_WEIGHT and an abstract-only match for
 * ABSTRACT_MATCH_WEIGHT (each query term counts at most once, under
 * whichever location it was found in, title taking priority) — normalized
 * so the result still ranges 0..1, with 1.0 reachable only when every term
 * is found in the title (matching this function's pre-2026-12-19 range,
 * where any match anywhere counted the same). Deliberately simple term
 * overlap, not semantic similarity — consistent with the rest of Phase 3-5
 * being rule-based until AI query interpretation exists. Used for ranking
 * only (ranking.ts) — never changes what counts as evidence at all; see
 * `meetsRelevanceThreshold` below for the screening include/exclude
 * decision, which needs an extra rule this raw fraction can't express on
 * its own and is intentionally untouched by this weighting.
 */
export function computeRelevanceScore(query: string, record: NormalizedRecord): number {
  const queryTerms = new Set(tokenize(query));
  if (queryTerms.size === 0) {
    return 0;
  }
  const titleTerms = new Set(tokenize(record.title ?? ""));
  const abstractTerms = new Set(tokenize(record.abstract ?? ""));

  let weightedMatches = 0;
  for (const term of queryTerms) {
    if (titleTerms.has(term)) {
      weightedMatches += TITLE_MATCH_WEIGHT;
    } else if (abstractTerms.has(term)) {
      weightedMatches += ABSTRACT_MATCH_WEIGHT;
    }
  }
  return weightedMatches / (queryTerms.size * TITLE_MATCH_WEIGHT);
}

/** Below this term-overlap fraction (for questions with 3+ meaningful terms), a record is considered off-topic — see `meetsRelevanceThreshold`. */
export const MIN_RELEVANCE_SCORE = 0.4;

/**
 * Whether two already-tokenized words should count as the same term.
 * Exact match, tolerance for the handful of regular English plural
 * suffixes (-s, -es, -y/-ies) — without this, meetsRelevanceThreshold's
 * per-concept AND (below) would wrongly exclude a genuinely relevant record
 * just because it says "gains" where the query says "gain" — and, since
 * LAUNCH_V2_QUALITY_AUDIT.md §1.2, a curated synonym table (term-synonyms.ts)
 * for the same reason: a record saying "hypertrophy" instead of "growth",
 * or "colour" instead of "color", is genuinely on-topic evidence that this
 * exact-match check would otherwise make invisible.
 */
export interface MeetsRelevanceThresholdOptions {
  /**
   * Off by default (RELEVANCE_COOCCURRENCE_ENABLED, run-search.ts) — a
   * staged rollout, same pattern as CLAIM_VERIFICATION_ENABLED/
   * AI_EXTRACTION_ENABLED, since this changes what counts as evidence at
   * all (screening), not just display order (ranking.ts's title-weighting
   * is a separate, already-live change with no such flag, precisely
   * because it only reorders, never excludes).
   *
   * Real production cases found live, 2026-12-19: both concept words
   * matched *somewhere* in a record's title+abstract but in completely
   * unrelated contexts — a public library's event listing ("Von Held*innen
   * und Gött*innen – Griechische Mythologie...") matched "Jugendliche" +
   * "Senior:innen" from unrelated audience-tag text for a strength-training
   * question, and a generic HR/organizational-psychology paper matched
   * "multitasking" + "performance" for a cognitive-psychology question
   * (that second case needs ranking.ts's title-weighting too, not just
   * this — co-occurrence alone can't tell "on-topic paper, wrong field"
   * from "on-topic paper, right field", only "the two words are nowhere
   * near each other in this text" from "they are").
   */
  requireCoOccurrence?: boolean;

  /**
   * Off by default (RELEVANCE_ANIMAL_PRODUCTION_FILTER_ENABLED,
   * run-search.ts) — same staged-rollout rationale as requireCoOccurrence
   * above: this changes what counts as evidence (screening), so it needs
   * its own flag and benchmark re-validation before being trusted broadly,
   * even though isUnaskedAnimalProductionRecord itself is a narrow, title-
   * only check. Read and applied by screening.ts, not by
   * meetsRelevanceThreshold itself (this is a different, independent
   * exclusion reason, not a relevance-fraction change) — kept on this same
   * options object purely so run-search.ts only has one options bag to
   * thread through.
   */
  excludeAnimalProductionContext?: boolean;
}

/** How many tokens apart two concepts' matches may be and still count as "the same context" — not sentence-aware (this codebase's tokenize() doesn't track sentence boundaries, and real abstracts are inconsistently punctuated), just a window over the raw token sequence. 15 is a first, easily-tunable value: wide enough to span a typical clause, narrow enough to separate two genuinely unrelated mentions in a multi-paragraph abstract. */
const CO_OCCURRENCE_WINDOW_TOKENS = 15;

/**
 * Schwartz & Hearst (2003), "A Simple Algorithm for Identifying Abbreviation
 * Definitions in Biomedical Text" — a standard, deterministic, widely-used
 * (not invented here) technique: a parenthetical like "creatine (Cr)" or
 * "randomized controlled trial (RCT)" defines an abbreviation when the
 * short form's letters match the long form's words' initials, scanned
 * right-to-left. Real limitation found live, 2026-12-19: a genuinely
 * relevant creatine review defined "creatine (Cr)" in its first sentence
 * and used only "Cr" for the rest of the abstract, so the literal word
 * "creatine" never appeared near "muscle growth" even though the text
 * substantively discusses exactly that — this resolves "Cr" back to
 * "creatine" wherever it's used, scoped to that one record's own text (the
 * same short form can mean something else entirely in a different paper),
 * so wordsMatch-based matching can see through the abbreviation.
 *
 * Only ever adds matches a plain literal/synonym check would miss — never
 * removes one — so unlike requireCoOccurrence this needs no feature flag:
 * it's a pure recall improvement, not a precision/recall tradeoff.
 */
function extractAbbreviationAliases(text: string): Map<string, string> {
  const aliases = new Map<string, string>();
  // Find each "(SHORTFORM)" occurrence, then look at the words immediately
  // *preceding* it, bounded to a small local window — not an unbounded
  // backward search over the whole text, which would risk matching across
  // unrelated sentences (or, with a naive non-greedy regex, accidentally
  // swallowing everything back to the start of the document).
  const shortFormPattern = /\(([A-Za-z][A-Za-z0-9]{1,9})\)/g;
  let match: RegExpExecArray | null;
  while ((match = shortFormPattern.exec(text)) !== null) {
    const shortForm = match[1];
    const precedingWords = text
      .slice(0, match.index)
      .split(/\s+/)
      .map((word) => word.replace(/[^A-Za-z0-9-]/g, ""))
      .filter(Boolean);
    if (precedingWords.length === 0) {
      continue;
    }

    // Single-word truncation ("creatine (Cr)") — the real motivating case,
    // found live 2026-12-19: a plain case-insensitive prefix of the one
    // word immediately before the parenthesis.
    const lastWord = precedingWords[precedingWords.length - 1];
    if (lastWord.toLowerCase().startsWith(shortForm.toLowerCase())) {
      aliases.set(shortForm.toLowerCase(), lastWord.toLowerCase());
      continue;
    }

    // Multi-word acronym ("randomized controlled trial (RCT)") — each
    // letter of shortForm matches some word's initial, consumed
    // right-to-left, within a window of the last few preceding words
    // (generous relative to shortForm's length, since real acronyms often
    // skip minor words like "of"/"the").
    const windowSize = Math.min(precedingWords.length, shortForm.length + 2);
    const candidateWords = precedingWords.slice(-windowSize);
    if (matchesWordInitialsRightToLeft(candidateWords, shortForm)) {
      aliases.set(shortForm.toLowerCase(), candidateWords.join(" ").toLowerCase());
    }
  }
  return aliases;
}

/** In the spirit of Schwartz & Hearst (2003) without reimplementing its full character-level backward scan: every letter of shortForm must match the start of some word in `words`, consumed right-to-left — "RCT" matches ["randomized","controlled","trial"] ('t','c','r' against the three words in reverse). */
function matchesWordInitialsRightToLeft(words: string[], shortForm: string): boolean {
  let shortIndex = shortForm.length - 1;
  let wordIndex = words.length - 1;
  while (shortIndex >= 0 && wordIndex >= 0) {
    const letter = shortForm[shortIndex].toLowerCase();
    if (words[wordIndex].toLowerCase().startsWith(letter)) {
      shortIndex -= 1;
    }
    wordIndex -= 1;
  }
  return shortIndex < 0;
}

/** Whether `term` matches `recordTerm` directly, or `recordTerm` is an abbreviation (per `aliases`) whose resolved long form contains a word matching `term`. */
function matchesWithAliases(term: string, recordTerm: string, aliases: Map<string, string>): boolean {
  if (wordsMatch(term, recordTerm)) {
    return true;
  }
  const longForm = aliases.get(recordTerm);
  if (!longForm) {
    return false;
  }
  return tokenize(longForm).some((word) => wordsMatch(term, word));
}

/** Every token index where any of this concept's words (via wordsMatch, with abbreviation resolution) appears — a concept can match at several positions; co-occurrence only needs the closest pair. */
function conceptMatchPositions(
  conceptTerms: string[],
  recordTerms: string[],
  aliases: Map<string, string>,
): number[] {
  const positions: number[] = [];
  recordTerms.forEach((recordTerm, index) => {
    if (conceptTerms.some((term) => matchesWithAliases(term, recordTerm, aliases))) {
      positions.push(index);
    }
  });
  return positions;
}

/** Whether any match of conceptA falls within CO_OCCURRENCE_WINDOW_TOKENS of any match of conceptB — both concepts individually matching somewhere in the document is already established by the caller; this only asks whether at least one of those matches happened near each other, not merely "both exist". */
function conceptsCoOccur(
  conceptA: string[],
  conceptB: string[],
  recordTerms: string[],
  aliases: Map<string, string>,
): boolean {
  const positionsA = conceptMatchPositions(conceptA, recordTerms, aliases);
  const positionsB = conceptMatchPositions(conceptB, recordTerms, aliases);
  return positionsA.some((a) => positionsB.some((b) => Math.abs(a - b) <= CO_OCCURRENCE_WINDOW_TOKENS));
}

function wordsMatch(a: string, b: string): boolean {
  if (a === b) {
    return true;
  }
  if (a.endsWith("s") && a.slice(0, -1) === b) return true;
  if (b.endsWith("s") && b.slice(0, -1) === a) return true;
  if (a.endsWith("es") && a.slice(0, -2) === b) return true;
  if (b.endsWith("es") && b.slice(0, -2) === a) return true;
  if (a.endsWith("y") && b === `${a.slice(0, -1)}ies`) return true;
  if (b.endsWith("y") && a === `${b.slice(0, -1)}ies`) return true;
  if (areSynonyms(a, b)) return true;
  return false;
}

/**
 * Common names of farmed/production species used in aquaculture and
 * livestock nutrition research — a field that routinely studies "dietary
 * creatine", "growth performance", and "muscle" quality in animals raised
 * for food, using language that overlaps literally with human sports-
 * nutrition questions. Real production case, 2026-12-19: a live search for
 * "Hilft Kreatin beim Muskelaufbau?" (a human question, no species
 * mentioned) returned several farmed-fish feed-formulation studies
 * ("Dietary creatine ... in largemouth bass", "... large yellow croaker",
 * "... grass carp", "... gilthead seabream") ranked above genuinely
 * relevant human studies — not because of a tokenization bug or a
 * different-research-field ambiguity (the kind `requireCoOccurrence`
 * above and ranking.ts's title-weighting target), but because these
 * records' literal, real subject is farmed-animal nutrition: "creatine"
 * and "muscle growth" co-occur in the title because the paper is
 * genuinely about exactly that, just for a fish, not a person. A curated
 * list, deliberately not exhaustive — extend it if a new species shows the
 * same pattern, rather than trying to enumerate every farmed species
 * up front.
 */
const ANIMAL_PRODUCTION_SPECIES_TERMS = new Set([
  // Farmed fish & aquaculture
  "bass", "carp", "croaker", "seabream", "tilapia", "salmon", "trout",
  "catfish", "grouper", "pangasius", "sturgeon", "shrimp", "shrimps",
  "prawn", "prawns", "crayfish", "mullet", "turbot", "flounder", "halibut",
  "yellowtail", "tuna",
  // Livestock & poultry — deliberately excludes "pig"/"pigs" (also found
  // live, 2026-12-19, "Growth of the Young Pig") and generically-named
  // livestock words that double as common lab-model-organism terms
  // (rats/mice included elsewhere in the same live result set, correctly
  // NOT excluded by this filter — see isUnaskedAnimalProductionRecord's
  // doc comment: an animal study is allowed, just never presented as
  // direct human evidence, which is a different, already-existing rule
  // this filter doesn't touch): too high a false-positive risk for a
  // first, narrow version of this filter.
  "broiler", "broilers", "poultry", "piglet", "piglets", "swine", "sow",
  "sows", "cattle", "calf", "calves", "heifer", "heifers", "lamb", "lambs",
]);

/**
 * Unambiguous animal-production-only venue words — journals whose entire
 * scope is farmed-animal science, so a record published there is never
 * about direct human evidence even when its title has no species name at
 * all. Real case found live, 2026-12-19: "Muscle Creatine: Its Possible
 * Relationship to Inherited Differences in the Growth Potential on
 * Argentine Deficient Diets" (venue: "Poultry Science") — a real creatine/
 * muscle-growth title match with no species word in it, which the
 * title-only, species-name check above would miss entirely. Deliberately
 * narrow: general nutrition/physiology journals that merely *also* publish
 * some animal studies (e.g. "British Journal of Nutrition", seen in the
 * same live pull for a genuine fish-feed paper) are NOT included here —
 * only journals whose whole remit is animal production, where this
 * wouldn't risk excluding a real human study that happened to appear
 * there.
 */
const ANIMAL_PRODUCTION_VENUE_TERMS = new Set(["poultry", "aquaculture", "livestock"]);

/**
 * True when `record`'s title mentions a farmed-production species (see
 * ANIMAL_PRODUCTION_SPECIES_TERMS), or its venue is an animal-production-
 * only journal (see ANIMAL_PRODUCTION_VENUE_TERMS), and the original
 * question itself never asked about that species/domain — i.e. the match
 * is real, but the record's actual subject is animal-husbandry/aquaculture
 * nutrition, not the human question asked. The species check looks at the
 * title only (not the abstract): every real case found live had the
 * species name in the title itself, and restricting to the title keeps
 * this narrow — a human study that merely discusses a farmed-animal model
 * in its abstract (e.g. a translational comparison) is not excluded by
 * this. If the question's own concepts already mention one of these
 * species, this never excludes anything (the question is genuinely about
 * that species, so a matching record is on-topic).
 */
export function isUnaskedAnimalProductionRecord(
  concepts: string[][],
  record: NormalizedRecord,
): boolean {
  const questionTerms = concepts.flat().map((term) => term.toLowerCase());
  if (
    questionTerms.some(
      (term) => ANIMAL_PRODUCTION_SPECIES_TERMS.has(term) || ANIMAL_PRODUCTION_VENUE_TERMS.has(term),
    )
  ) {
    return false;
  }
  const titleTerms = tokenize(record.title ?? "");
  if (titleTerms.some((term) => ANIMAL_PRODUCTION_SPECIES_TERMS.has(term))) {
    return true;
  }
  const venueTerms = tokenize(record.venue ?? "");
  return venueTerms.some((term) => ANIMAL_PRODUCTION_VENUE_TERMS.has(term));
}

/**
 * Whether a record clears the relevance bar for screening (screening.ts).
 * Takes the query as *concept groups* (see buildSearchQueryConcepts) rather
 * than one flat term list: a source term the dictionary translates to a
 * multi-word English phrase (e.g. "trainingsfrequenz" → "training
 * frequency") stays one 2-word concept. A concept only counts as matched if
 * *every* word in it appears in the record (with light plural tolerance via
 * wordsMatch) — not just any one of them.
 *
 * This concept-level AND is what a flat word-overlap fraction can't
 * express, and is the fix for a real production case (2026-08-01): a
 * 4-word/2-concept query ("training frequency" + "strength gain") let
 * records through that matched only one word from each concept — e.g. an
 * MRI-imaging paper mentioning "frequency" (signal frequency) and "gain"
 * (signal gain), never "training" or "strength" — because the old flat
 * check only required 2 of 4 words (50%) to clear the 0.4 threshold,
 * regardless of which two.
 *
 * With that concept-level match computed, the same "few terms need full
 * coverage, more terms tolerate a fraction" split from before still
 * applies, just counting concepts instead of words: a question with only
 * 1-2 meaningful concepts (e.g. "Hilft Kreatin beim Muskelaufbau?" →
 * concepts "kreatin", "muskelaufbau") needs *all* of them matched — a real
 * production case (2026-07-26) showed records matching only the generic
 * noun while never mentioning the actual named subject still cleared 0.4.
 * For 3+ concepts, the plain fraction threshold is a strong enough signal.
 */
export function meetsRelevanceThreshold(
  concepts: string[][],
  record: NormalizedRecord,
  options: MeetsRelevanceThresholdOptions = {},
): boolean {
  const meaningfulConcepts = concepts.map((concept) => tokenize(concept.join(" "))).filter(
    (terms) => terms.length > 0,
  );
  if (meaningfulConcepts.length === 0) {
    return false;
  }

  const recordText = [record.title, record.abstract].filter(Boolean).join(" ");
  const recordTerms = tokenize(recordText);
  const aliases = extractAbbreviationAliases(recordText);

  const matchedConceptCount = meaningfulConcepts.filter((conceptTerms) =>
    conceptTerms.every((term) =>
      recordTerms.some((recordTerm) => matchesWithAliases(term, recordTerm, aliases)),
    ),
  ).length;

  if (meaningfulConcepts.length <= 2) {
    const allConceptsMatched = matchedConceptCount === meaningfulConcepts.length;
    if (!allConceptsMatched) {
      return false;
    }
    if (options.requireCoOccurrence && meaningfulConcepts.length === 2) {
      const positionTerms = tokenizeKeepingAbbreviations(recordText);
      return conceptsCoOccur(meaningfulConcepts[0], meaningfulConcepts[1], positionTerms, aliases);
    }
    return true;
  }
  return matchedConceptCount / meaningfulConcepts.length >= MIN_RELEVANCE_SCORE;
}
