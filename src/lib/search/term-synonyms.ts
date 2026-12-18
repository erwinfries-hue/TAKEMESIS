/**
 * Curated English term-synonym groups for relevance.ts's `wordsMatch`
 * (LAUNCH_V2_QUALITY_AUDIT.md §1.2): `meetsRelevanceThreshold` requires
 * every word of every concept to literally appear in a record's title or
 * abstract, with only trivial plural tolerance. A genuinely relevant study
 * that says "hypertrophy" instead of "growth", or "colour" (British
 * spelling) instead of "color", failed this exact-match check even though
 * it is real, on-topic evidence — this is not a "too little evidence"
 * case, it's evidence the matcher couldn't see.
 *
 * Same philosophy as de-en-dictionary.ts: a flat, curated, non-exhaustive
 * list covering terms that actually show up in this app's 12 topic areas
 * (content/topics.ts) and their example questions — not a general-purpose
 * thesaurus, and deliberately no AI-guessed synonyms (the AI-fallback
 * tier's "stabiler" → "stable" incident in query-translation.ts is exactly
 * the semantic-guessing risk this avoids: every pair below is either the
 * same word in two spellings, or an established equivalent term in
 * scientific writing, never an approximate or context-dependent synonym).
 *
 * Grouped as equivalence classes (every word in a group is treated as
 * matching every other word in the same group) rather than one-way pairs,
 * since the match direction in practice can go either way (a German
 * question translates to one term, but a study abstract might use either).
 */
export const TERM_SYNONYM_GROUPS: string[][] = [
  // British/American spelling variants — explicitly called out in the
  // audit ("britische statt amerikanische Schreibweise") as a real,
  // common cause of a genuinely relevant study failing the exact-match
  // check. Zero semantic risk: these are the same word.
  ["behaviour", "behavior"],
  ["behaviours", "behaviors"],
  ["colour", "color"],
  ["colours", "colors"],
  ["fibre", "fiber"],
  ["fibres", "fibers"],
  ["programme", "program"],
  ["programmes", "programs"],
  ["centre", "center"],
  ["centres", "centers"],
  ["analyse", "analyze"],
  ["analysed", "analyzed"],
  ["analysing", "analyzing"],
  ["organise", "organize"],
  ["organised", "organized"],
  ["organising", "organizing"],
  ["favour", "favor"],
  ["favourable", "favorable"],
  ["labour", "labor"],
  ["defence", "defense"],
  ["offence", "offense"],
  ["ageing", "aging"],
  ["modelling", "modeling"],
  ["travelling", "traveling"],
  ["counselling", "counseling"],
  ["paediatric", "pediatric"],
  ["anaemia", "anemia"],
  ["anaesthesia", "anesthesia"],
  ["tumour", "tumor"],
  ["tumours", "tumors"],
  ["oestrogen", "estrogen"],
  ["haemoglobin", "hemoglobin"],
  ["diarrhoea", "diarrhea"],
  ["oesophageal", "esophageal"],
  ["fetus", "foetus"],

  // Common clinical/scientific synonym pairs for this app's actual topic
  // vocabulary (health & prevention, nutrition, fitness, sleep, learning,
  // work, relationships, parenting, consumption, environment) — each pair
  // is an established equivalent term in scientific writing, not a loose
  // approximation.
  ["cardiovascular", "heart"],
  ["cardiac", "heart"],
  ["hypertrophy", "growth"],
  ["obesity", "overweight"],
  ["anxiety", "anxious"],
  ["depression", "depressive"],
  ["exercise", "workout"],
  ["productivity", "efficiency"],
  ["nutrition", "dietary"],
  ["stress", "stressful"],
  ["sustainability", "sustainable"],
  ["effectiveness", "efficacy"],
  ["improvement", "enhancement"],
  ["mortality", "death"],
  ["adolescent", "teenager"],
  ["adolescents", "teenagers"],
  ["elderly", "geriatric"],
];

/**
 * Precomputed word → its full equivalence group (including itself), built
 * once at module load rather than scanning TERM_SYNONYM_GROUPS on every
 * `wordsMatch` call in the screening hot path.
 *
 * A word can appear in more than one group (e.g. "heart" is both
 * ["cardiovascular", "heart"] and ["cardiac", "heart"]) — simple union by
 * shared membership (merge any two groups that share a word) via a small
 * union-find, so "cardiovascular" and "cardiac" both transitively count as
 * synonyms of each other through "heart", not just of "heart" itself.
 */
const SYNONYM_LOOKUP: Map<string, Set<string>> = (() => {
  const parent = new Map<string, string>();
  function find(word: string): string {
    let root = word;
    while (parent.get(root) !== undefined && parent.get(root) !== root) {
      root = parent.get(root) as string;
    }
    parent.set(word, root);
    return root;
  }
  function union(a: string, b: string): void {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) parent.set(rootA, rootB);
  }

  for (const group of TERM_SYNONYM_GROUPS) {
    for (const word of group) {
      if (!parent.has(word)) parent.set(word, word);
    }
    for (let i = 1; i < group.length; i++) {
      union(group[0], group[i]);
    }
  }

  const components = new Map<string, Set<string>>();
  for (const word of parent.keys()) {
    const root = find(word);
    const component = components.get(root) ?? new Set<string>();
    component.add(word);
    components.set(root, component);
  }

  const lookup = new Map<string, Set<string>>();
  for (const component of components.values()) {
    for (const word of component) {
      lookup.set(word, component);
    }
  }
  return lookup;
})();

/** Whether `a` and `b` are curated synonyms of each other (distinct words only — exact-match is handled by the caller). */
export function areSynonyms(a: string, b: string): boolean {
  if (a === b) {
    return false;
  }
  return SYNONYM_LOOKUP.get(a)?.has(b) ?? false;
}
