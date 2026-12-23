import type { NormalizedRecord } from "@/lib/source-adapters/types";

/**
 * Final-Launch-Audit L-10/BUG-04: a non-AI, structural fail-safe against
 * presenting an animal study as direct human evidence (CLAUDE.md evidence-
 * integrity rule) when AI enrichment isn't running — enrichPremiumReportWithAi
 * silently falls back to the unchanged structural report on any error or
 * missing ANTHROPIC_API_KEY, and the only existing animal filter
 * (isUnaskedAnimalProductionRecord, relevance.ts) is deliberately narrow:
 * off by default and scoped to farmed-production species only, so it
 * doesn't catch common lab/model animals. The confirmed real case (Testblock
 * 2): a "Stammzellentherapie/Herzfunktion" question's only source was a
 * press report on a pig study, with no structural label distinguishing it
 * from human evidence.
 *
 * Deliberately conservative — "unknown" (never "human") unless there is a
 * real signal, per the same "never invent/assume" discipline as
 * DataCompleteness/RetractionStatus.
 */
export type StudySubject = "human" | "animal" | "unknown";

/**
 * NLM MeSH descriptor names (not subheadings), lowercased for comparison —
 * same matching convention as mesh-geography.ts's deriveStudyRegion. Only
 * Europe PMC and NCBI/PubMed provide MeSH indexing (meshHeadings is
 * undefined for every other source), and "Animals"/"Humans" are standard,
 * near-universal MEDLINE descriptors tagging a study's actual subjects —
 * far more reliable than parsing free text, so checked first.
 */
const ANIMAL_MESH_TERM = "animals";
const HUMAN_MESH_TERM = "humans";

/**
 * Common animal-model species/terms in English research titles/abstracts.
 * Deliberately broader than relevance.ts's ANIMAL_PRODUCTION_SPECIES_TERMS
 * (farmed/production species only) — this covers standard lab/preclinical
 * model organisms instead, including "pig"/"swine" (excluded there
 * specifically to avoid over-blocking a real but differently-scoped
 * false-positive risk; here, catching a pig study for the safety label is
 * exactly the point, not a relevance exclusion).
 */
const ANIMAL_MODEL_TERMS = new Set([
  "mice", "mouse", "murine", "rats", "rat", "rodent", "rodents",
  "rabbits", "rabbit", "porcine", "pig", "pigs", "swine", "piglet", "piglets",
  "canine", "dogs", "dog", "feline", "cats", "cat", "bovine", "cattle",
  "ovine", "sheep", "primate", "primates", "monkeys", "monkey", "macaque",
  "macaques", "zebrafish", "xenograft", "xenografts",
]);

const ANIMAL_CONTEXT_PHRASES = [
  "animal model",
  "animal models",
  "preclinical",
  "in vivo mouse",
  "in vivo rat",
  "mouse model",
  "rat model",
];

const HUMAN_CONTEXT_TERMS = new Set([
  "patients",
  "patient",
  "participants",
  "participant",
  "volunteers",
  "volunteer",
  "subjects",
  "adults",
  "humans",
  "human",
]);

function tokenize(text: string): string[] {
  return text.toLowerCase().match(/[a-zà-ÿ]+/g) ?? [];
}

/**
 * MeSH headings first (most reliable, when present); falls through to a
 * title/abstract keyword heuristic for the sources with no MeSH indexing
 * (OpenAlex, Crossref, arXiv, ERIC, CORE). Never returns "human" just
 * because no animal terms were found — only on an actual positive human-
 * context signal, matching the rest of the codebase's "unknown stays
 * unknown" discipline.
 */
export function deriveStudySubject(record: NormalizedRecord): StudySubject {
  const meshTerms = (record.meshHeadings ?? []).map((heading) => heading.trim().toLowerCase());
  if (meshTerms.includes(ANIMAL_MESH_TERM)) {
    return "animal";
  }
  if (meshTerms.includes(HUMAN_MESH_TERM)) {
    return "human";
  }

  const text = `${record.title ?? ""} ${record.abstract ?? ""}`.toLowerCase();
  if (ANIMAL_CONTEXT_PHRASES.some((phrase) => text.includes(phrase))) {
    return "animal";
  }

  const tokens = tokenize(text);
  if (tokens.some((token) => ANIMAL_MODEL_TERMS.has(token))) {
    return "animal";
  }
  if (tokens.some((token) => HUMAN_CONTEXT_TERMS.has(token))) {
    return "human";
  }

  return "unknown";
}
