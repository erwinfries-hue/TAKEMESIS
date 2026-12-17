"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/i18n/config";
import { MAX_QUESTION_LENGTH } from "@/lib/security/limits";
import type { ClaimDecomposition } from "@/lib/ai/claim-decomposition";

type Status = "idle" | "loading" | "error" | "result";

/**
 * Claim Auditor MVP (LAUNCH_V2_PLAN.md PKG-10) — text-only entry point (no
 * URL import, per the package's own acceptance criterion). Never shows a
 * verdict on the claim itself: POST /api/claim-audit only decomposes it
 * (sub-claims, unclear terms, a derived research question, and whether
 * it's checkable at all), and when it IS checkable, "Jetzt prüfen" hands
 * the derived question + sub-claims to the exact same /search pipeline
 * every other entry point uses — no parallel search/eligibility/checkout
 * logic here. A failed or disabled decomposition offers a fallback to
 * check the raw claim text as a normal question rather than a dead end.
 */
export function ClaimAuditorForm({
  dict,
  locale,
  hideHeading,
}: {
  dict: Dictionary;
  locale: Locale;
  /** Skips the internal <h2> — for placements (e.g. QuestionModeSelector) where a tab/section label already names this form. */
  hideHeading?: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [decomposition, setDecomposition] = useState<ClaimDecomposition | null>(null);
  const hasContent = value.trim().length > 0;
  const d = dict.claimAuditorForm;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const claim = value.trim();
    if (claim.length === 0) return;

    setStatus("loading");
    setDecomposition(null);
    try {
      const response = await fetch("/api/claim-audit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ claim }),
      });
      if (!response.ok) {
        setStatus("error");
        return;
      }
      const result = (await response.json()) as ClaimDecomposition;
      setDecomposition(result);
      setStatus("result");
    } catch {
      setStatus("error");
    }
  }

  function proceedToSearch() {
    if (!decomposition || !decomposition.derivedQuestion) return;
    const params = new URLSearchParams({
      q: decomposition.derivedQuestion,
      claimOriginal: value.trim(),
    });
    for (const subClaim of decomposition.subClaims) {
      params.append("claimSubClaim", subClaim);
    }
    router.push(`/search?${params.toString()}`);
  }

  function checkAsQuestionInstead() {
    router.push(`/search?${new URLSearchParams({ q: value.trim() }).toString()}`);
  }

  return (
    <div
      className={`flex w-full flex-col gap-3 rounded-xl border p-5 text-left shadow-sm transition-colors ${
        hasContent ? "border-brand-teal-500 bg-brand-teal-50/40" : "border-brand-neutral-200"
      }`}
    >
      {!hideHeading && <h2 className="font-semibold text-brand-navy-900">{d.heading}</h2>}

      {status !== "result" && (
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col justify-center gap-3">
          <label htmlFor="claim-auditor-input" className="text-sm font-medium text-brand-neutral-950">
            {d.label}
          </label>
          <textarea
            id="claim-auditor-input"
            name="claim"
            rows={3}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={d.placeholder}
            maxLength={MAX_QUESTION_LENGTH}
            lang={locale}
            className={`w-full resize-none rounded-lg border p-3 text-sm text-brand-neutral-950 focus:border-brand-teal-600 focus:outline-none focus:ring-2 focus:ring-brand-teal-400 ${
              hasContent ? "border-brand-teal-600 ring-2 ring-brand-teal-400" : "border-brand-neutral-200"
            }`}
          />
          <p className="text-xs text-brand-neutral-600">{d.warning}</p>
          <button
            type="submit"
            className="self-start rounded-full bg-brand-navy-900 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={!hasContent || status === "loading"}
          >
            {status === "loading" ? d.loadingLabel : d.submit}
          </button>

          {status === "error" && (
            <div role="alert" className="rounded-lg border border-brand-warning-500 bg-brand-warning-100 p-3">
              <p className="font-semibold text-brand-warning-600">{d.errorHeading}</p>
              <p className="mt-1 text-sm text-brand-neutral-950">{d.errorBody}</p>
              <button
                type="button"
                onClick={checkAsQuestionInstead}
                className="mt-2 text-sm font-medium text-brand-teal-700 hover:underline"
              >
                {d.fallbackToQuestionCta}
              </button>
            </div>
          )}
        </form>
      )}

      {status === "result" && decomposition && !decomposition.isCheckable && (
        <div role="alert" className="rounded-lg border border-brand-warning-500 bg-brand-warning-100 p-4">
          <p className="font-semibold text-brand-warning-600">{d.notCheckableHeading}</p>
          <p className="mt-1 text-sm text-brand-neutral-950">{d.notCheckableBody}</p>
          <button
            type="button"
            onClick={() => setStatus("idle")}
            className="mt-3 text-sm font-medium text-brand-teal-700 hover:underline"
          >
            {d.editCta}
          </button>
        </div>
      )}

      {status === "result" && decomposition && decomposition.isCheckable && (
        <div className="flex flex-col gap-3">
          <h3 className="font-semibold text-brand-navy-900">{d.resultHeading}</h3>
          {decomposition.subClaims.length > 0 && (
            <div>
              <p className="text-xs font-medium text-brand-neutral-600">{d.subClaimsLabel}</p>
              <ul className="mt-1 list-disc pl-5 text-sm text-brand-neutral-950">
                {decomposition.subClaims.map((subClaim) => (
                  <li key={subClaim}>{subClaim}</li>
                ))}
              </ul>
            </div>
          )}
          {decomposition.unclearTerms.length > 0 && (
            <div>
              <p className="text-xs font-medium text-brand-neutral-600">{d.unclearTermsLabel}</p>
              <p className="mt-1 text-sm text-brand-neutral-950">
                {decomposition.unclearTerms.join(", ")}
              </p>
            </div>
          )}
          <div>
            <p className="text-xs font-medium text-brand-neutral-600">{d.derivedQuestionLabel}</p>
            <p className="mt-1 text-sm font-medium text-brand-navy-900">
              {decomposition.derivedQuestion}
            </p>
          </div>
          <p className="text-xs text-brand-neutral-600">{d.verificationNote}</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={proceedToSearch}
              className="rounded-full bg-brand-navy-900 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-navy-800"
            >
              {d.continueCta}
            </button>
            <button
              type="button"
              onClick={() => setStatus("idle")}
              className="text-sm font-medium text-brand-teal-700 hover:underline"
            >
              {d.editCta}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
