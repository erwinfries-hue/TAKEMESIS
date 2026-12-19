import "server-only";
import * as Sentry from "@sentry/nextjs";

/**
 * LAUNCH_V2_PLAN.md PKG-1 / PKG-4: there was no production cost/latency
 * instrumentation for any AI call before this (docs/LAUNCH_V2_AUDIT.md
 * AUD-09). This is the minimal, additive instrumentation layer — it never
 * changes a call's return value or control flow, only records what
 * happened, so the real cost impact of new AI features (starting with
 * claim-verification.ts) can be measured instead of guessed.
 */
export type AiCallName =
  | "study_extraction"
  | "report_synthesis"
  | "claim_verification"
  | "report_chat"
  | "claim_decomposition"
  | "question_translation";
export type AiCallOutcome = "success" | "empty" | "malformed" | "error";

export interface AiCallMetric {
  call: AiCallName;
  durationMs: number;
  outcome: AiCallOutcome;
  inputTokens?: number;
  outputTokens?: number;
}

/**
 * Logs a structured record plus a Sentry breadcrumb. Sentry is a no-op
 * without a configured DSN (docs/OPEN_RISKS.md #37) — this must still never
 * throw in that case, or in any other case, since an instrumentation
 * failure must never turn into a failed AI call.
 */
export function recordAiCallMetric(metric: AiCallMetric): void {
  console.info("[ai-call-metric]", JSON.stringify(metric));
  try {
    Sentry.addBreadcrumb({
      category: "ai-call",
      message: metric.call,
      level: metric.outcome === "error" ? "warning" : "info",
      data: metric,
    });
  } catch (error) {
    console.error("Sentry breadcrumb for AI call metric failed (non-fatal):", error);
  }
}

/**
 * Times `fn` and returns its result alongside the elapsed milliseconds. On
 * failure, records an "error" metric (duration included) and rethrows
 * unchanged — callers keep their existing error handling, this only adds
 * measurement around it.
 */
export async function timeAiCall<T>(call: AiCallName, fn: () => Promise<T>): Promise<{ response: T; durationMs: number }> {
  const start = Date.now();
  try {
    const response = await fn();
    return { response, durationMs: Date.now() - start };
  } catch (error) {
    recordAiCallMetric({ call, durationMs: Date.now() - start, outcome: "error" });
    throw error;
  }
}
