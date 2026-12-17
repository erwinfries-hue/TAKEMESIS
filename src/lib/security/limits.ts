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
