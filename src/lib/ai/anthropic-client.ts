import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { serverEnv } from "@/lib/env/server";

let cachedClient: Anthropic | null = null;

/**
 * Lazily constructed — same pattern as the Stripe/Resend/Supabase clients,
 * so importing this module never fails before ANTHROPIC_API_KEY is
 * provisioned. The error only surfaces when AI extraction/synthesis is
 * actually attempted.
 *
 * LAUNCH_V2_PLAN.md PKG-7 found AI_TIMEOUT_MS/AI_MAX_RETRIES
 * (docs/.env.example, src/lib/env/schema.ts) were defined but never
 * actually passed to the SDK — every AI call ran under the SDK's own
 * defaults instead (a 10-minute timeout, far past this project's
 * serverless route budgets such as the report-generation route's
 * maxDuration = 60). Wiring them here makes those settings real.
 */
export function getAnthropicClient(): Anthropic {
  if (cachedClient) {
    return cachedClient;
  }
  if (!serverEnv.ANTHROPIC_API_KEY) {
    throw new Error("AI extraction is not configured: ANTHROPIC_API_KEY must be set.");
  }
  cachedClient = new Anthropic({
    apiKey: serverEnv.ANTHROPIC_API_KEY,
    timeout: serverEnv.AI_TIMEOUT_MS,
    maxRetries: serverEnv.AI_MAX_RETRIES,
  });
  return cachedClient;
}
