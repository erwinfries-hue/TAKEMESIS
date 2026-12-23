import type { Dictionary } from "@/lib/i18n/get-dictionary";

/**
 * Used everywhere a section's content genuinely requires AI extraction/
 * synthesis that isn't wired up yet — never silently empty, never faked.
 * `variant="short"` renders a single line instead of the full explanation:
 * the first occurrence on a report page (cover/key-findings) explains why
 * once in full; repeating that same paragraph verbatim on every other
 * pending section just reads as boilerplate, so later occurrences use the
 * short form instead.
 *
 * `noStudiesIncluded` / `synthesisFailed` (full variant only — the short
 * copy never names a cause, so it's already accurate either way): the full
 * variant's default copy blames a missing Anthropic API key, which is only
 * true when AI extraction genuinely never ran. Two other cases must not
 * share that wording:
 * - noStudiesIncluded: zero included studies means nothing to synthesize
 *   regardless of whether AI is configured (Final-Launch-Audit finding,
 *   2026-12-23 — Erwin's own test reports surfaced this).
 * - synthesisFailed: AI was configured and a synthesis call was genuinely
 *   attempted (report.aiSynthesisAttempted), but it failed — a malformed
 *   model response or a thrown API error, not a missing key (Final-Launch-
 *   Audit finding, 2026-12-23: a real paid report with 36 included studies
 *   hit exactly this — the synthesis call likely ran out of its max_tokens
 *   budget on a large study set). Checked after noStudiesIncluded: with
 *   zero studies there was nothing to attempt, so that cause wins.
 */
export function PendingAiNotice({
  dict,
  variant = "full",
  noStudiesIncluded = false,
  synthesisFailed = false,
}: {
  dict: Dictionary;
  variant?: "full" | "short";
  noStudiesIncluded?: boolean;
  synthesisFailed?: boolean;
}) {
  if (variant === "short") {
    return (
      <p className="rounded-lg border border-dashed border-brand-neutral-200 bg-brand-neutral-50 px-4 py-2 text-sm text-brand-neutral-600 print:border-brand-neutral-400">
        {dict.premiumReportPage.pendingAiShort}
      </p>
    );
  }

  const note = noStudiesIncluded
    ? dict.premiumReportPage.pendingAiNoteNoStudies
    : synthesisFailed
      ? dict.premiumReportPage.pendingAiNoteSynthesisFailed
      : dict.premiumReportPage.pendingAiNote;

  return (
    <div className="rounded-lg border border-dashed border-brand-neutral-200 bg-brand-neutral-50 p-4 text-sm print:border-brand-neutral-400">
      <p className="font-medium text-brand-neutral-950">
        {dict.premiumReportPage.pendingAiHeading}
      </p>
      <p className="mt-1 text-brand-neutral-600">{note}</p>
    </div>
  );
}
