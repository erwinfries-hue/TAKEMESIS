import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { serverEnv } from "@/lib/env/server";
import { MAX_QUESTION_LENGTH } from "@/lib/security/limits";
import { getAnthropicClient } from "./anthropic-client";
import { recordAiCallMetric, timeAiCall } from "./ai-call-metrics";
import { ANTI_PROMPT_INJECTION_CLAUSE, containsLeakedToolSyntax, wrapUntrustedText } from "./untrusted-content";
import type { AiMessagesClient } from "./study-extraction";

/**
 * A real claim realistically decomposes into a handful of sub-claims at
 * most — these caps exist purely as a fail-safe against a malformed or
 * adversarial AI response (found 2026-12-17: an unbounded subClaims array
 * becomes repeated `claimSubClaim` query params when the Claim Auditor
 * navigates to /search, so an absurd response could blow past practical
 * URL-length limits). A response that exceeds these is treated the same as
 * any other malformed shape: safeParse rejects it and the caller gets
 * `null` — never a truncated, partially-trusted result.
 */
export const MAX_SUB_CLAIMS = 10;
const MAX_UNCLEAR_TERMS = 10;
export const MAX_SUB_CLAIM_CHARS = 300;
const MAX_ITEM_CHARS = MAX_SUB_CLAIM_CHARS;

const CLAIM_DECOMPOSITION_RESULT_SCHEMA = z.object({
  isCheckable: z.boolean(),
  subClaims: z.array(z.string().max(MAX_ITEM_CHARS)).max(MAX_SUB_CLAIMS),
  unclearTerms: z.array(z.string().max(MAX_ITEM_CHARS)).max(MAX_UNCLEAR_TERMS),
  derivedQuestion: z.string().max(MAX_QUESTION_LENGTH),
});

export type ClaimDecomposition = z.infer<typeof CLAIM_DECOMPOSITION_RESULT_SCHEMA>;

const DECOMPOSITION_TOOL_NAME = "record_claim_decomposition";

const DECOMPOSITION_TOOL: Anthropic.Tool = {
  name: DECOMPOSITION_TOOL_NAME,
  description:
    "Record a structured breakdown of a single everyday factual claim, preparing it for an evidence search — not an answer to whether the claim is true.",
  input_schema: {
    type: "object",
    properties: {
      isCheckable: {
        type: "boolean",
        description:
          "True only if this is an empirical claim that scientific studies could in principle confirm or refute (e.g. a substance/intervention and an effect). False for opinions, value judgments, predictions about a single unique future event, or anything else no study design could address.",
      },
      subClaims: {
        type: "array",
        items: { type: "string" },
        description:
          "The claim split into its separate checkable assertions (e.g. a claim combining an effect AND a specific magnitude becomes two sub-claims: the effect, and the magnitude). Empty array if isCheckable is false.",
      },
      unclearTerms: {
        type: "array",
        items: { type: "string" },
        description:
          "Vague or undefined terms in the claim that a real study would need to operationalize (e.g. 'verbessert', 'gesünder', 'deutlich') — not a judgment on the claim, just terms flagged as ambiguous. Empty array if none.",
      },
      derivedQuestion: {
        type: "string",
        description:
          "The claim rephrased as one neutral research question suitable for a literature search (e.g. 'Verbessert X die Gedächtnisleistung bei gesunden Erwachsenen?'), in the same language as the claim. Empty string if isCheckable is false.",
      },
    },
    required: ["isCheckable", "subClaims", "unclearTerms", "derivedQuestion"],
  },
};

/**
 * This never judges whether the claim is TRUE — that would be exactly the
 * fabricated verdict the evidence-integrity rules forbid before any search
 * has even run. It only prepares the claim for the existing search
 * pipeline (docs/LAUNCH_V2_PLAN.md PKG-10): split it, flag vague terms, and
 * phrase it as a neutral research question.
 */
const SYSTEM_PROMPT = `You prepare a single everyday factual claim for a scientific evidence search. You never assess whether the claim is true — only whether and how it could be checked.

Rules:
- Do not state or imply any verdict about the claim's truth. Your only job is decomposition, not evaluation.
- "isCheckable" is false for opinions, value judgments, predictions about one unique future event, or claims with no definable intervention/effect — not merely because the claim sounds implausible.
- When isCheckable is false, leave subClaims and derivedQuestion empty rather than inventing a question for an unanswerable claim.
- Split a claim that bundles multiple assertions (e.g. an effect AND a specific magnitude/timeframe) into separate sub-claims — do not over-split a single simple assertion.
- Flag genuinely vague terms, not every adjective — only ones a study would need to define precisely.
- Write subClaims, unclearTerms, and derivedQuestion in the same language as the claim.

${ANTI_PROMPT_INJECTION_CLAUSE}`;

/**
 * Returns null (never a fabricated judgment) when the AI call fails, the
 * response doesn't match the expected shape, or the claim is empty — the
 * caller must render this as "could not be analyzed automatically", never
 * as a checked/uncheckable verdict either way.
 */
export async function decomposeClaim(
  claim: string,
  client: AiMessagesClient = getAnthropicClient().messages,
): Promise<ClaimDecomposition | null> {
  const trimmed = claim.trim();
  if (trimmed.length === 0) {
    return null;
  }

  const userContent = `Claim to prepare for a search (do not evaluate its truth):\n\n${wrapUntrustedText(trimmed.slice(0, MAX_QUESTION_LENGTH))}`;

  const { response, durationMs } = await timeAiCall("claim_decomposition", () =>
    client.create({
      model: serverEnv.AI_MODEL,
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      tools: [DECOMPOSITION_TOOL],
      tool_choice: { type: "tool", name: DECOMPOSITION_TOOL_NAME },
      messages: [{ role: "user", content: userContent }],
    }),
  );

  const toolUse = response.content.find(
    (block): block is Anthropic.ToolUseBlock => block.type === "tool_use",
  );
  if (!toolUse) {
    recordAiCallMetric({ call: "claim_decomposition", durationMs, outcome: "empty" });
    return null;
  }

  const parsed = CLAIM_DECOMPOSITION_RESULT_SCHEMA.safeParse(toolUse.input);
  if (!parsed.success) {
    console.error("AI claim decomposition returned an unexpected shape:", parsed.error);
    recordAiCallMetric({ call: "claim_decomposition", durationMs, outcome: "malformed" });
    return null;
  }
  if (
    containsLeakedToolSyntax(parsed.data.derivedQuestion) ||
    parsed.data.subClaims.some(containsLeakedToolSyntax) ||
    parsed.data.unclearTerms.some(containsLeakedToolSyntax)
  ) {
    console.error("AI claim decomposition leaked tool-call syntax into a free-text field");
    recordAiCallMetric({ call: "claim_decomposition", durationMs, outcome: "malformed" });
    return null;
  }

  recordAiCallMetric({
    call: "claim_decomposition",
    durationMs,
    outcome: "success",
    inputTokens: response.usage?.input_tokens,
    outputTokens: response.usage?.output_tokens,
  });
  return parsed.data;
}
