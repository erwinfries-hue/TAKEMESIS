# Source Coverage Matrix

Per `07_EVIDENCE_SOURCES_RETRIEVAL_AND_ELIGIBILITY.md`: no single-source
architecture. Each topic category is routed to a primary and secondary source role.
Adapter implementation must verify current official API docs/terms at build time —
this matrix defines routing intent, not final query parameters.

| Category | Primary source role | Secondary / enrichment | Notes |
|---|---|---|---|
| Gesundheit & Prävention | Europe PMC, PubMed/NCBI E-utilities | OpenAlex, Crossref | Non-diagnostic prevention only; high-risk sub-topics routed to `restricted_high_risk` before search |
| Ernährung & Supplements | Europe PMC, PubMed/NCBI | OpenAlex, Crossref | |
| Schlaf & Regeneration | Europe PMC, PubMed/NCBI | OpenAlex, Crossref | |
| Fitness & körperliche Leistungsfähigkeit | Europe PMC, PubMed/NCBI | OpenAlex, Crossref | Sports-science leaning; OpenAlex often has better coverage than PubMed here |
| Lernen & Bildung | OpenAlex | Europe PMC (learning-psychology-adjacent), Crossref, ERIC (education-literature-specific, api.ies.ed.gov, free, no key) | Curated example report topic (decision #3) lives here. Both enrichments added/built 2026-12-19 (research-quality analysis) — ERIC was the long-planned "optional P1" |
| Arbeit, Produktivität & Organisation | OpenAlex | Europe PMC (work-/cognitive-psychology-adjacent), Crossref, CORE | Upgraded 2026-12-19 (research-quality analysis) — a showcase example question for this topic live-tested poorly on the narrower route. CORE added same night once a key was provided — see "CORE" below |
| Psychologie, Wohlbefinden & Gewohnheiten | OpenAlex | Europe PMC (where clinical-adjacent), Crossref, CORE | |
| Beziehungen & Kommunikation | OpenAlex | Europe PMC, Crossref, CORE | Upgraded 2026-12-18 (LAUNCH_V2_QUALITY_AUDIT.md §1.4) — this row was stale until 2026-12-19 |
| Kinder, Erziehung & Entwicklung | OpenAlex | Europe PMC/NCBI (developmental-health-adjacent), Crossref, CORE | Heightened safeguarding language; individual-child-assessment questions routed to `restricted_high_risk` |
| Konsum & Kaufentscheidungen | OpenAlex | Crossref, CORE | Weaker biomedical relevance; expect more `eligible_with_limitations` |
| Umwelt, Nachhaltigkeit & Alltag | OpenAlex | Crossref, CORE | |
| Technologie & Digital Life | OpenAlex | arXiv, Crossref | arXiv added for CS/physics/engineering preprint coverage (2026-07) |

## Layer roles (all categories)

- **Broad discovery:** OpenAlex — primary discovery graph across all 12 domains.
- **Metadata verification:** Crossref — DOI/publisher metadata enrichment for every
  candidate record regardless of domain.
- **Biomedical/health enrichment:** Europe PMC + NCBI E-utilities — used where the
  category or the specific question is health/biomedical-adjacent.
- **Technology/preprint enrichment:** arXiv — used for Technologie & Digital Life
  (CS/physics/math/engineering). Preprints are not peer-reviewed; always disclosed
  as such (no journal_ref → `venue: "arXiv"`, never presented as a peer-reviewed
  journal article).
- **Cross-domain institutional/subject-repository enrichment, full-text:** CORE
  (core.ac.uk) — added 2026-12-19 (research-quality analysis) to the 6 topics
  without strong biomedical/technology-specific enrichment (Arbeit,
  Psychologie, Beziehungen, Kinder-Erziehung, Konsum, Umwelt). The only
  adapter in this codebase that can set `dataCompleteness: "full_text"`.
  Requires a CORE API key (self-service registration). Erwin's current key
  is a 30-day non-academic trial (expires 2027-01-18); after that it may
  fall back to the free "Personal" tier's much lower daily quota, which is
  why CORE is deliberately not added to every topic.
- **Optional:** Semantic Scholar — only if approved later; not in P0 build.
- **Considered and rejected:** SSRN has no legitimate free search API (would
  require scraping, which the evidence-integrity rules forbid). RePEc/IDEAS'
  public API supports only lookup-by-known-ID, not free-text search, so it
  can't serve this app's "search from a user question" flow either — no
  economics/social-science-specific source added for now.
- **Content layer:** abstracts and legally available open-access full text only,
  from whichever of the above returns it — no scraping, no paywall bypass.

## Coverage honesty (applies to every report)

- Sources searched vs. sources unavailable stated explicitly.
- Search date stated.
- Metadata-only vs. abstract-supported vs. full-text-supported distinguished per
  study in the comparison table.
- No claim of exhaustive literature coverage, ever.

## Expected weaker-coverage categories (beta risk, tracked in `OPEN_RISKS.md`)

Konsum & Kaufentscheidungen, Umwelt/Nachhaltigkeit, and Beziehungen &
Kommunikation are expected to hit `eligible_with_limitations` or `not_eligible`
more often than health/education topics, since OpenAlex/Crossref coverage for
consumer-behavior and everyday-sustainability research is less consistently
structured than biomedical/education literature. This is disclosed to users via
the standard eligibility/limitations UX, not hidden.
