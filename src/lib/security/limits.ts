/** Shared between client (OwnQuestionForm maxLength, UX only) and server (the actual enforcement) — see docs/OPEN_RISKS.md hardening notes. */
export const MAX_QUESTION_LENGTH = 500;

/** Same client/server split as MAX_QUESTION_LENGTH, for the report feedback widget's free-text comment. */
export const MAX_FEEDBACK_COMMENT_LENGTH = 1000;

/** Per-field cap for TemplatedQuestionForm's two keyword inputs (measure/outcome) — short phrases, not sentences. */
export const MAX_TEMPLATE_FIELD_LENGTH = 100;

/** Per IP per UTC day, on POST /api/topics/subscribe — abuse protection for a public, unauthenticated signup form. */
export const TOPIC_SUBSCRIBE_DAILY_LIMIT = 10;

/**
 * Per IP per UTC day, on POST /api/report-chat (LAUNCH_V2_PLAN.md PKG-7 —
 * this endpoint had no rate limit at all before, and every call is a real,
 * billed Anthropic request, unlike the free-search path's local
 * classification step). A legitimate reader asking several follow-up
 * questions on one or a few reports stays well under this; it only stops
 * unbounded repeated calls from running up AI cost.
 */
export const REPORT_CHAT_DAILY_LIMIT = 30;

/**
 * Per IP per UTC day, on admin login attempts (LAUNCH_V2_PLAN.md PKG-9
 * red-team finding — the login check itself was already timing-safe, but
 * nothing stopped an unlimited number of guesses against the shared
 * ADMIN_AUTH_SECRET). Generous enough that a real admin fumbling their own
 * secret a few times never gets locked out.
 */
export const ADMIN_LOGIN_DAILY_LIMIT = 20;

/**
 * Per IP per UTC day, on POST /api/claim-audit (LAUNCH_V2_PLAN.md PKG-10) —
 * a real, billed Anthropic call per submission, same reasoning as
 * REPORT_CHAT_DAILY_LIMIT.
 */
export const CLAIM_AUDITOR_DAILY_LIMIT = 20;

/**
 * Per IP per UTC day, on the researchability AI check inside the free
 * search flow (red-team finding, 2026-12-19). classification/
 * researchability.ts's AI branch runs deliberately *before*
 * checkFreeSearchLimit (so a non-researchable question doesn't burn the
 * user's free-search quota) — but that also meant it ran before ANY rate
 * limit at all: the cheap fast path only catches questions using a fixed
 * set of connector-verb terms, trivially avoidable, so an attacker sending
 * many distinct ambiguous questions could trigger unlimited real,
 * billed Anthropic calls with nothing to stop them. Deliberately higher
 * than REPORT_CHAT_DAILY_LIMIT/CLAIM_AUDITOR_DAILY_LIMIT: this runs for
 * every ambiguous free-search question, not just an explicit premium/
 * opt-in action, so a legitimate visitor trying several real questions in
 * a day must not be blocked by it.
 */
export const RESEARCHABILITY_AI_DAILY_LIMIT = 50;

/**
 * Per IP per UTC day, on the single-question AI check inside the free
 * search flow — same reasoning as RESEARCHABILITY_AI_DAILY_LIMIT: it runs
 * before checkFreeSearchLimit (so a bundled-questions submission doesn't
 * burn the user's free-search quota), so it needs its own independent
 * limit rather than none at all.
 */
export const SINGLE_QUESTION_CHECK_AI_DAILY_LIMIT = 50;

/**
 * Per UTC day, shared across the whole question-engineering catalogue job
 * (docs/EVIDENCE_QUESTION_ENGINE_ARCHITECTURE.md §6) — NOT per IP like the
 * limits above, since this runs from a background job, never on the live
 * /search path. Caps the real, billed Anthropic spend of turning candidate
 * market phrasings into structured questions at a fixed daily ceiling,
 * independent of how many candidates happen to be queued.
 */
export const QUESTION_ENGINEERING_AI_DAILY_LIMIT = 50;
