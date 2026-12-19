import "server-only";
import { arxivAdapter } from "./arxiv";
import { coreAdapter } from "./core";
import { crossrefAdapter } from "./crossref";
import { ericAdapter } from "./eric";
import { europePmcAdapter } from "./europe-pmc";
import { ncbiAdapter } from "./ncbi";
import { openAlexAdapter } from "./openalex";
import type { SourceAdapter, SourceStatus } from "./types";

/**
 * Structured, machine-usable version of docs/SOURCE_COVERAGE_MATRIX.md.
 * `src/content/topics.ts`'s `sourceRoute` field is the human-readable display
 * text shown on `/sources`; this is the routing table that actually drives
 * which adapters get queried for a given topic. Order matters: earlier
 * adapters are the primary role for that topic, later ones are enrichment.
 */
export const allAdapters: SourceAdapter[] = [
  openAlexAdapter,
  crossrefAdapter,
  europePmcAdapter,
  ncbiAdapter,
  arxivAdapter,
  ericAdapter,
  coreAdapter,
];

const BIOMEDICAL_ROUTE: SourceAdapter[] = [
  europePmcAdapter,
  ncbiAdapter,
  openAlexAdapter,
  crossrefAdapter,
];
// CORE added 2026-12-19 (research-quality analysis — key provided, live-
// verified against the real, authenticated API) to the two broad,
// non-biomedical routes only, not BIOMEDICAL_ROUTE (already well covered by
// Europe PMC/NCBI) or TECHNOLOGY_ROUTE (arXiv already strong for CS/physics
// preprints). CORE's own distinguishing value — the widest cross-domain
// institutional/subject-repository coverage and genuine full-text PDF
// access (the only adapter in this codebase that can set
// dataCompleteness: "full_text") — matters most exactly where coverage was
// previously weakest (arbeit-produktivitaet, psychologie-wohlbefinden,
// beziehungen-kommunikation, kinder-erziehung, konsum-kaufentscheidungen,
// umwelt-nachhaltigkeit). Deliberately not added everywhere: the API key is
// a 30-day non-academic trial (expires 2027-01-18, docs/LAUNCH_V2_READINESS.md),
// after which it may fall back to the free "Personal" tier's much lower
// daily quota — keeping CORE's usage to where it adds the most value, not
// every single search, is a deliberate cost/quota safeguard, not an
// oversight.
const BROAD_ROUTE: SourceAdapter[] = [openAlexAdapter, crossrefAdapter, coreAdapter];
const BROAD_WITH_BIOMEDICAL_ENRICHMENT: SourceAdapter[] = [
  openAlexAdapter,
  europePmcAdapter,
  crossrefAdapter,
  coreAdapter,
];
const TECHNOLOGY_ROUTE: SourceAdapter[] = [openAlexAdapter, arxivAdapter, crossrefAdapter];

const TOPIC_ROUTES: Record<string, SourceAdapter[]> = {
  "gesundheit-praevention": BIOMEDICAL_ROUTE,
  "ernaehrung-supplements": BIOMEDICAL_ROUTE,
  "schlaf-regeneration": BIOMEDICAL_ROUTE,
  "fitness-leistungsfaehigkeit": BIOMEDICAL_ROUTE,
  // Upgraded from BROAD_ROUTE 2026-12-19 (research-quality analysis, same
  // night as the NCBI 0-results fix): Erwin's own example question for this
  // topic ("Welchen Einfluss hat Multitasking auf die Arbeitsleistung?")
  // returned unrelated Indonesian HR/compensation papers live-tested
  // against real OpenAlex/Crossref results — cognitive-psychology research
  // on multitasking/attention/task-switching is heavily indexed in
  // PubMed-adjacent literature (Europe PMC), which this route never
  // queried. Same real topical-fit rationale as psychologie-wohlbefinden's
  // 2026-12-18 upgrade below, not a guess. "lernen-bildung" additionally
  // gets ERIC (education-literature-specific, api.ies.ed.gov, free, no key)
  // on top of the shared enrichment route — this was already the stated
  // plan in topics.ts ("ERIC optional (P1)") before tonight, now built and
  // live-verified (research-quality analysis, 2026-12-19). ERIC is
  // deliberately NOT added to the shared constant itself: it's a real fit
  // only for this one topic, not for arbeit-produktivitaet/psychologie-
  // wohlbefinden/beziehungen-kommunikation/kinder-erziehung.
  "lernen-bildung": [...BROAD_WITH_BIOMEDICAL_ENRICHMENT, ericAdapter],
  "arbeit-produktivitaet": BROAD_WITH_BIOMEDICAL_ENRICHMENT,
  "psychologie-wohlbefinden": BROAD_WITH_BIOMEDICAL_ENRICHMENT,
  // Upgraded from BROAD_ROUTE 2026-12-18 (LAUNCH_V2_QUALITY_AUDIT.md §1.4):
  // Europe PMC also indexes psychological/social-science public-health
  // literature, a real topical fit here (unlike konsum-kaufentscheidungen/
  // umwelt-nachhaltigkeit below, whose "erwartungsgemäss schwächere
  // Abdeckung" in topics.ts is a deliberate, already-accepted tradeoff, not
  // an oversight — left on BROAD_ROUTE on purpose).
  "beziehungen-kommunikation": BROAD_WITH_BIOMEDICAL_ENRICHMENT,
  "kinder-erziehung": BROAD_WITH_BIOMEDICAL_ENRICHMENT,
  "konsum-kaufentscheidungen": BROAD_ROUTE,
  "umwelt-nachhaltigkeit": BROAD_ROUTE,
  "technologie-digital-life": TECHNOLOGY_ROUTE,
};

/** Falls back to the broad route for an unmapped slug rather than throwing — routing is a search-quality concern, not a hard failure. */
export function adaptersForTopic(slug: string): SourceAdapter[] {
  return TOPIC_ROUTES[slug] ?? BROAD_ROUTE;
}

/**
 * Union of routes across multiple confirmed topics (multi-domain question
 * clarification), deduplicated by adapter identity and order-preserving —
 * a source already pulled in by an earlier slug's route isn't queried
 * twice. A single slug behaves identically to `adaptersForTopic`.
 */
export function adaptersForTopics(slugs: string[]): SourceAdapter[] {
  const seen = new Set<string>();
  const combined: SourceAdapter[] = [];
  for (const slug of slugs) {
    for (const adapter of adaptersForTopic(slug)) {
      if (!seen.has(adapter.capabilities.id)) {
        seen.add(adapter.capabilities.id);
        combined.push(adapter);
      }
    }
  }
  return combined;
}

export async function checkAllSourceStatuses(): Promise<SourceStatus[]> {
  return Promise.all(allAdapters.map((adapter) => adapter.checkStatus()));
}
