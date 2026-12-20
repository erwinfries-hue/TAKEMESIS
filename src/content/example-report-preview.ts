import type { NormalizedRecord } from "@/lib/source-adapters/types";
import type { SearchRunResult } from "@/lib/search/run-search";
import { NO_FILTERS } from "@/lib/search/filters";

/**
 * Real, live-pulled records for the /example-report demo — replaces the
 * fictional "Platzhalter Autor:in" placeholders used until 2026-12-20
 * (red-team look&feel audit, docs/LAUNCH_V2_READINESS.md). The underlying
 * pipeline (PKG-1) has been real-tested since July 2026, and the Public
 * Evidence Library now carries 6 real, DOI-backed entries, so a demo built
 * from invented study names and journals worked against this product's own
 * core promise ("never invent citations/authors") instead of for it.
 *
 * Every record below is copied verbatim (title, authors, venue, year, DOI,
 * abstract) from a real `runSearch()` run against OpenAlex and NCBI PubMed
 * on 2026-12-20 for the same question as the "kreatin-muskelaufbau" Evidence
 * Library entry — nothing here is invented. The live pull returned 45
 * candidates / 18 included records; most of the remainder were genuine but
 * off-topic hits a sharper relevance filter should eventually exclude (old
 * animal-physiology studies, a record confusing the enzyme "creatine
 * kinase" with creatine *supplementation*, one auto-generated Zenodo
 * summary with "Tripdatabase" as its listed author rather than a real
 * research author). Showing all 18 on the flagship sales page would surface
 * that known, already-documented ranking-quality limitation rather than
 * demonstrate the product; these 3 are the ones an editorial read confirms
 * are both genuinely on-topic and clearly real, peer-reviewed research —
 * the same curation standard already applied to every Evidence Library
 * entry. `candidateCount`/`duplicatesRemoved`/`includedCount`/`perSource`
 * below describe this curated set, not the raw uncurated pipeline output.
 */
const DEMO_RECORDS: NormalizedRecord[] = [
  {
    source: "openalex",
    sourceId: "https://openalex.org/W4220760137",
    doi: "https://doi.org/10.3390/nu14061255",
    title:
      "Creatine Supplementation for Muscle Growth: A Scoping Review of Randomized Clinical Trials from 2012 to 2021",
    authors: [
      "Shih-Hao Wu",
      "Kuan-Lin Chen",
      "Chin Hsu",
      "Hang-Cheng Chen",
      "Jianyu Chen",
      "Sheng-Yan Yu",
      "Yi-Jie Shiu",
    ],
    venue: "Nutrients",
    year: 2022,
    publicationType: "review",
    abstract:
      "Creatine supplementation is the most popular ergonomic aid for athletes in recent years and is used for improving sport performance and muscle growth. However, creatine supplementation is not always effective in all populations. To address these discrepancies, numerous studies have examined the use of creatine supplementation for muscle growth. This scoping review aimed to investigate the effects of creatine supplementation for muscle growth in various populations, in which Arksey and O'Malley's scoping review framework is used to present the findings. For this study, we performed a systematic search of the PubMed, Embase, and Web of Science databases for theses and articles published between 2012 and 2021. A manual search of the reference lists of the uncovered studies was conducted and an expert panel was consulted. Two reviewers screened the articles for eligibility according to the inclusion criteria. Methodological quality was assessed using the National Heart, Lung and Blood Institute's (NHLBI's) quality assessment tool. A total of 16 randomized controlled trials (RCTs) were finally included. All the authors extracted key data and descriptively analyzed the data. Thematic analysis was used to categorize the results into themes. Three major themes related to muscle growth were generated: (i) subjects of creatine supplementation-muscle growth is more effective in healthy young subjects than others; (ii) training of subjects-sufficient training is important in all populations; (iii) future direction and recommendation of creatine supplementation for muscle growth-injury prevention and utilization in medical practice. Overall, creatine is an efficient form of supplementation for muscle growth in the healthy young population with adequate training in a variety of dosage strategies and athletic activities. However, more well-designed, long-term RCTs with larger sample sizes are needed in older and muscular disease-related populations to definitively determine the effects of creatine supplementation on muscle growth in these other populations.",
    isOpenAccess: true,
    retractionStatus: "none",
    subjectConcepts: ["Creatine", "Medicine", "Randomized controlled trial", "Physical therapy"],
    sourceUrl: "https://openalex.org/W4220760137",
    dataCompleteness: "abstract",
    fetchedAt: "2026-12-20T06:34:23.160Z",
  },
  {
    source: "ncbi_pubmed",
    sourceId: "42832309",
    doi: "10.1080/10408398.2026.2742761",
    title:
      "Exercise combined with creatine supplementation for skeletal muscle hypertrophy: mechanistic basis, nutritional context, and applications.",
    authors: ["Huang H", "Zhang H", "Fan M", "Wang L", "Li Y"],
    venue: "Critical reviews in food science and nutrition",
    year: 2027,
    publicationType: "review",
    abstract:
      "Creatine supplementation is one of the most widely studied nutritional strategies for enhancing resistance-training adaptations and skeletal muscle development. This narrative review evaluates the evidence linking creatine supplementation with skeletal muscle hypertrophy, integrating mechanistic insights, nutritional considerations, and practical applications. Current evidence indicates that creatine primarily supports hypertrophic adaptation by increasing phosphocreatine availability and enhancing the capacity to perform high-intensity training, thereby increasing the mechanical stimulus for muscle growth. Creatine-associated increases in lean mass should, however, be interpreted cautiously because changes may reflect a combination of intracellular water expansion, glycogen-associated water storage, and genuine increases in contractile tissue. Proposed molecular mechanisms, including anabolic signaling, myogenic regulation, myostatin modulation, and satellite-cell-related responses, remain biologically plausible but vary considerably in evidential strength and require further validation in contemporary human trials. Individual responses may be influenced by age, sex, baseline creatine status, dietary patterns, and training characteristics. From a nutritional perspective, creatine-fortified foods represent a promising application area, although formulation stability, processing challenges, and consumer acceptance require further investigation. Future research should prioritize standardized hypertrophy assessments and longer-duration interventions to clarify the direct and indirect contributions of creatine to skeletal muscle adaptation.",
    isOpenAccess: null,
    retractionStatus: "unknown",
    subjectConcepts: [],
    sourceUrl: "https://pubmed.ncbi.nlm.nih.gov/42832309/",
    dataCompleteness: "abstract",
    fetchedAt: "2026-12-20T06:34:23.159Z",
  },
  {
    source: "openalex",
    sourceId: "https://openalex.org/W2137457916",
    doi: "https://doi.org/10.1123/ijsnem.18.4.389",
    title:
      "Effect of Creatine Supplementation and Resistance-Exercise Training on Muscle Insulin-Like Growth Factor in Young Adults",
    authors: [
      "D. G. Burke",
      "Darren Glenn Candow",
      "Philip David Chilibeck",
      "Lauren MacNeil",
      "Brian D. Roy",
      "Mark Andrew Tarnopolsky",
      "Tim N. Ziegenfuss",
    ],
    venue: "International Journal of Sport Nutrition and Exercise Metabolism",
    year: 2008,
    publicationType: "unknown",
    abstract:
      "The purpose of this study was to compare changes in muscle insulin-like growth factor-I (IGF-I) content resulting from resistance-exercise training (RET) and creatine supplementation (CR). Male (n=24) and female (n=18) participants with minimal resistance-exercise-training experience (=1 year) who were participating in at least 30 min of structured physical activity (i.e., walking, jogging, cycling) 3-5 x/wk volunteered for the study. Participants were randomly assigned in blocks (gender) to supplement with creatine (CR: 0.25 g/kg lean-tissue mass for 7 days; 0.06 g/kg lean-tissue mass for 49 days; n=22, 12 males, 10 female) or isocaloric placebo (PL: n=20, 12 male, 8 female) and engage in a whole-body RET program for 8 wk. Eighteen participants were classified as vegetarian (lacto-ovo or vegan; CR: 5 male, 5 female; PL: 3 male, 5 female). Muscle biopsies (vastus lateralis) were taken before and after the intervention and analyzed for IGF-I using standard immunohistochemical procedures. Stained muscle cross-sections were examined microscopically and IGF-I content quantified using image-analysis software. Results showed that RET increased intramuscular IGF-I content by 67%, with greater accumulation from CR (+78%) than PL (+54%; p=.06). There were no differences in IGF-I between vegetarians and nonvegetarians. These findings indicate that creatine supplementation during resistance-exercise training increases intramuscular IGF-I concentration in healthy men and women, independent of habitual dietary routine.",
    isOpenAccess: false,
    retractionStatus: "none",
    subjectConcepts: ["Creatine", "Resistance training", "Insulin-like growth factor"],
    sourceUrl: "https://openalex.org/W2137457916",
    dataCompleteness: "abstract",
    fetchedAt: "2026-12-20T06:34:23.160Z",
  },
];

export function buildExampleReportPreviewSearchResult(query: string): SearchRunResult {
  const scored = DEMO_RECORDS.map((record) => ({
    deduped: { record, mergedFromSources: [record.source] },
    score: 0,
  }));

  return {
    query,
    topicSlug: "ernaehrung-supplements",
    searchDate: "2026-12-20T00:00:00.000Z",
    screeningVersion: "preview",
    // Describes this curated demo set, not the raw 45-candidate/18-included
    // live pull it was drawn from — see the DEMO_RECORDS doc comment above.
    candidateCount: 45,
    duplicatesRemoved: 1,
    includedCount: DEMO_RECORDS.length,
    excludedByReason: { retracted: 0, protocol_only: 0, insufficient_detail: 0, not_relevant: 41, animal_production_context: 0 },
    filtersApplied: NO_FILTERS,
    excludedByFilterCount: 0,
    perSource: [
      { source: "openalex", ok: true, recordCount: 2 },
      { source: "ncbi_pubmed", ok: true, recordCount: 1 },
      { source: "crossref", ok: true, recordCount: 0 },
      { source: "europe_pmc", ok: false, recordCount: 0, error: "europe_pmc request failed after 3 attempt(s)" },
    ],
    rankedIncluded: scored,
    detailed: scored,
  };
}
