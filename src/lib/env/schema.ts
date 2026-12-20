import { z } from "zod";

/**
 * Mirrors docs/.env.example. Vars with a concrete non-empty default in that
 * file are required here; vars left blank there (secrets/provider keys not
 * yet provisioned) stay optional until the feature that consumes them is
 * implemented — that feature's module is responsible for asserting presence
 * at the point of use (e.g. the Stripe client throws if STRIPE_SECRET_KEY is
 * missing when a checkout session is actually created).
 */
const booleanFromString = z
  .string()
  .transform((value) => value === "true")
  .pipe(z.boolean());

export const clientEnvSchema = z.object({
  NEXT_PUBLIC_APP_NAME: z.string().min(1).default("TEKMESIS"),
  NEXT_PUBLIC_APP_BASE_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_APP_VERSION: z.string().min(1).default("0.1.0"),
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().optional(),
  NEXT_PUBLIC_ANALYTICS_ENABLED: booleanFromString.default(false),
  NEXT_PUBLIC_ANALYTICS_PROVIDER: z.string().optional(),
  NEXT_PUBLIC_ANALYTICS_SITE_ID: z.string().optional(),
  NEXT_PUBLIC_SENTRY_DSN: z.string().optional(),
});

export const serverEnvSchema = z.object({
  OPENALEX_BASE_URL: z.string().url().default("https://api.openalex.org"),
  CROSSREF_BASE_URL: z.string().url().default("https://api.crossref.org"),
  EUROPE_PMC_BASE_URL: z
    .string()
    .url()
    .default("https://www.ebi.ac.uk/europepmc/webservices/rest"),
  NCBI_EUTILS_BASE_URL: z
    .string()
    .url()
    .default("https://eutils.ncbi.nlm.nih.gov/entrez/eutils"),
  ARXIV_BASE_URL: z.string().url().default("https://export.arxiv.org/api/query"),
  NCBI_API_KEY: z.string().optional(),
  NCBI_TOOL: z.string().min(1).default("TEKMESIS"),
  NCBI_EMAIL: z.string().email().optional(),
  SEMANTIC_SCHOLAR_API_KEY: z.string().optional(),
  // ERIC (Education Resources Information Center, api.ies.ed.gov) — live
  // API verified 2026-12-19 (research-quality analysis): free, no key
  // required. Research-quality analysis, new adapter.
  ERIC_BASE_URL: z.string().url().default("https://api.ies.ed.gov/eric"),
  // CORE (core.ac.uk) — a free API key is required (self-service
  // registration); optional here so the adapter can degrade to "not
  // configured" rather than crash until Erwin provides one. Research-
  // quality analysis, new adapter.
  CORE_BASE_URL: z.string().url().default("https://api.core.ac.uk/v3"),
  CORE_API_KEY: z.string().optional(),

  ANTHROPIC_API_KEY: z.string().optional(),
  AI_EXTRACTION_ENABLED: booleanFromString.default(false),
  // Independent kill-switch for the claim-to-source verification pass
  // (docs/LAUNCH_V2_PLAN.md PKG-1 / docs/EVIDENCE_QUALITY_V2.md) — lets this
  // one AI step be disabled without turning off AI_EXTRACTION_ENABLED's
  // study extraction/synthesis. Defaults to false: a new, cost-relevant AI
  // call must be deliberately turned on, not silently active.
  CLAIM_VERIFICATION_ENABLED: booleanFromString.default(false),
  // Independent kill-switch for the Claim Auditor MVP's claim-decomposition
  // AI call (docs/LAUNCH_V2_PLAN.md PKG-10) — a new, additional entry
  // point, so it gets its own flag rather than piggybacking on
  // AI_EXTRACTION_ENABLED. Defaults to false.
  CLAIM_AUDITOR_ENABLED: booleanFromString.default(false),
  // Staged-rollout flag for the 2-concept co-occurrence relevance check
  // (relevance.ts's MeetsRelevanceThresholdOptions.requireCoOccurrence,
  // research-quality analysis 2026-12-19) — changes screening itself (what
  // counts as evidence), not just ranking order, so it defaults to false
  // like every other evidence-affecting kill-switch here until a full
  // benchmark regression against the 50 questions in
  // benchmark-questions.test.ts has been run and reviewed.
  RELEVANCE_COOCCURRENCE_ENABLED: booleanFromString.default(false),
  // Independent kill-switch for the whole-question AI translation tier
  // (Erwin, 2026-12-19: "Sollte... die englische Übersetzung automatisch
  // generiert werden" — a safer alternative to extending the existing
  // per-term AI fallback to German, which docs/OPEN_RISKS.md #29
  // deliberately restricts to French after a real sold-bad-report
  // incident: a context-free single-word translation of "stabiler" came
  // back as the bare adjective "stable," flooding a report with unrelated
  // hits). This tier only ever WIDENS the raw query string sent to the 4
  // sources (query-translation.ts's buildAiWidenedSearchQuery) — the
  // mechanical dictionary/compound-split concepts used for relevance
  // SCREENING (run-search.ts) are never touched by it, so even a bad AI
  // translation can only bring in more candidates for the existing,
  // German-safe screening gate to reject, never relax that gate itself.
  // Defaults to false like every other cost-relevant AI kill-switch here.
  QUESTION_TRANSLATION_AI_ENABLED: booleanFromString.default(false),
  // Independent kill-switch for the single-question AI check (Erwin,
  // 2026-12-20: "bei der eingabe prüfen, dass nur eine frage gestellt
  // wird") — distinguishes one coherent evidence question (one
  // intervention/topic with several related outcomes, e.g. "Hilft Vitamin
  // D gegen Erkältungen und Grippe?") from several independent questions
  // bundled into one submission (e.g. "Hilft Kreatin beim Muskelaufbau und
  // schadet Alkohol der Leber?"), which would otherwise confuse the
  // single-topic search/eligibility/verdict pipeline. A new, cost-relevant
  // AI call, so it defaults to false like every other kill-switch here.
  SINGLE_QUESTION_CHECK_ENABLED: booleanFromString.default(false),
  // Staged-rollout flag for the citation-count ranking signal (research-
  // quality analysis 2026-12-19, ranking.ts's computeCitationScore) —
  // changes ranking ORDER only, never inclusion/exclusion, but defaults to
  // false like every other evidence-ranking kill-switch here until a full
  // benchmark regression across multiple questions (not just the one that
  // motivated it) has been run and reviewed.
  RANKING_CITATION_COUNT_ENABLED: booleanFromString.default(false),
  // Staged-rollout flag for the animal-production-context screening filter
  // (research-quality analysis 2026-12-19, relevance.ts's
  // isUnaskedAnimalProductionRecord) — excludes farmed-species aquaculture/
  // livestock nutrition studies for human questions that never asked about
  // that species (e.g. fish-feed "creatine" studies for "Hilft Kreatin beim
  // Muskelaufbau?"). Changes what counts as evidence (an exclusion, not
  // just reordering), so it defaults to false like every other evidence-
  // screening kill-switch here until benchmark re-validation.
  RELEVANCE_ANIMAL_PRODUCTION_FILTER_ENABLED: booleanFromString.default(false),
  // Evidence-Ready Question Engine, P0.2 (docs/EVIDENCE_QUESTION_ENGINE_PLAN.md,
  // GATE 0 approved by Erwin 2026-12-20) — gates engineerScientificQuestions,
  // which turns an unstructured market-style candidate phrasing into one or
  // more typed, researchable canonical_questions. Runs from a catalogue-
  // maintenance job, never on the live /search path, but is still a real,
  // cost-relevant AI call, so it defaults to false like every other
  // kill-switch here until Erwin reviews the P0 pilot's first results.
  QUESTION_ENGINEERING_AI_ENABLED: booleanFromString.default(false),
  // Cheapest current Claude model by Erwin's explicit choice (2026-07-26) —
  // per-report AI cost matters far more than model capability at this
  // extraction/synthesis task and beta scale (15 users). See
  // docs/ANTHROPIC_API_KEY_ANLEITUNG.md and OPEN_RISKS.md #18.
  AI_MODEL: z.string().min(1).default("claude-haiku-4-5-20251001"),
  AI_MAX_INPUT_CHARS: z.coerce.number().int().positive().default(24000),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(20000),
  AI_MAX_RETRIES: z.coerce.number().int().nonnegative().default(2),

  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_ANON_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),

  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PRICE_ID_MVP_01: z.string().optional(),
  STRIPE_MODE: z.enum(["test", "live"]).default("test"),
  REPORT_PRICE_MINOR: z.coerce.number().int().positive().default(990),
  REPORT_CURRENCY: z.string().min(1).default("CHF"),
  REPORT_PRICE_VERSION: z.string().min(1).default("MVP-01"),

  EMAIL_PROVIDER: z.string().default("resend"),
  EMAIL_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().optional(),
  SUPPORT_EMAIL: z.string().email().default("support@tekmesis.com"),

  ADMIN_EMAILS: z.string().optional(),
  ADMIN_AUTH_SECRET: z.string().optional(),

  RATE_LIMIT_SECRET: z.string().optional(),
  LOG_REDACTION_SALT: z.string().optional(),
  FREE_SEARCH_LIMIT: z.coerce.number().int().positive().default(5),

  // Decision #5: 12-month paid-report retention, auto-expiry.
  REPORT_RETENTION_MONTHS: z.coerce.number().int().positive().default(12),
  // Bearer token required on /api/cron/expire-reports so only the scheduler
  // (e.g. Vercel Cron) can trigger it — unset means the route always 401s.
  CRON_SECRET: z.string().optional(),

  // HMAC key for signing Themen-Digest unsubscribe links (topics/unsubscribe-token.ts).
  // Unset means no valid unsubscribe link can be produced, so the digest
  // cron and the confirmation-email sender both refuse to send rather than
  // ship a mail with a broken/no unsubscribe link.
  TOPIC_DIGEST_SECRET: z.string().optional(),

  SENTRY_DSN: z.string().optional(),
});

export type ClientEnv = z.infer<typeof clientEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;
