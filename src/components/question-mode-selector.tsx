"use client";

import { Suspense, useId, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { Locale } from "@/lib/i18n/config";
import { OwnQuestionForm } from "@/components/own-question-form";
import { StudyLookupForm } from "@/components/study-lookup-form";
import { TemplatedQuestionForm } from "@/components/templated-question-form";
import { ClaimAuditorForm } from "@/components/claim-auditor-form";
import {
  OwnQuestionIcon,
  TemplateFormIcon,
  StudyLookupIcon,
  ClaimAuditIcon,
} from "@/components/icons/question-mode-icons";
import type { IconProps } from "@/components/icons/icon-base";

type Mode = "question" | "template" | "doi" | "claim";

/**
 * Replaces the homepage's previous side-by-side OwnQuestionForm +
 * StudyLookupForm cards — the audit (docs/HOMEPAGE_UX_UI_AUDIT.md) found
 * those competing as two equal-weight CTAs with no primary action. The DOI
 * lookup stays fully functional, just demoted to a secondary tab, default
 * "question" mode. Each form keeps its own internal state, so switching
 * tabs away and back clears whatever was typed in the other one — an
 * accepted simplification for a first version, not a bug.
 */
export function QuestionModeSelector({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  return (
    <Suspense>
      <QuestionModeSelectorWithPrefillReset dict={dict} locale={locale} />
    </Suspense>
  );
}

/**
 * Reads only the `q` query param, purely to force QuestionModeSelectorTabs
 * to remount (via `key`) whenever a new example question arrives — e.g. a
 * chip click from /topics (ExampleQuestionChip navigates to
 * `?q=...#eigene-frage`). A prefilled question is only ever consumable by
 * the "Eigene Frage stellen" tab (OwnQuestionForm is the only form that
 * reads `q`); if a different tab (Formular/DOI/Claim Auditor) happened to
 * be active already, the click previously did nothing visible — reported
 * 2026-12-20: selecting "Frage per Formular bauen" and then tapping an
 * example question chip silently failed to take it over, since
 * TemplatedQuestionForm has no way to consume a single free-text question
 * anyway, and `mode` never reset back to the one tab that could.
 * Remounting on every new `q` value resets `mode` to its default
 * ("question"), landing the user exactly where the prefilled text appears.
 */
function QuestionModeSelectorWithPrefillReset({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  const searchParams = useSearchParams();
  const prefilledQuestion = searchParams.get("q") ?? "";
  return <QuestionModeSelectorTabs key={prefilledQuestion} dict={dict} locale={locale} />;
}

function QuestionModeSelectorTabs({ dict, locale }: { dict: Dictionary; locale: Locale }) {
  const [mode, setMode] = useState<Mode>("question");
  const tabListId = useId();

  const tabs: { mode: Mode; label: string; description: string; Icon: (props: IconProps) => React.ReactElement }[] = [
    {
      mode: "question",
      label: dict.ownQuestionForm.heading,
      description: dict.questionModeSelector.questionTabDescription,
      Icon: OwnQuestionIcon,
    },
    {
      mode: "template",
      label: dict.templatedQuestionForm.heading,
      description: dict.questionModeSelector.templateTabDescription,
      Icon: TemplateFormIcon,
    },
    {
      mode: "doi",
      label: dict.studyLookupForm.heading,
      description: dict.questionModeSelector.doiTabDescription,
      Icon: StudyLookupIcon,
    },
    // Added last (LAUNCH_V2_PLAN.md PKG-10) — a non-displacing, equal-weight
    // addition alongside the three proven entry points, not a replacement
    // for the default "question" tab (plan's own economic-risk mitigation:
    // this must never compete with or distract from the existing flow).
    {
      mode: "claim",
      label: dict.claimAuditorForm.heading,
      description: dict.questionModeSelector.claimTabDescription,
      Icon: ClaimAuditIcon,
    },
  ];

  return (
    <div className="flex w-full max-w-2xl flex-col items-center gap-3">
      {/* Erwin, 2026-12-23: the card grid had no heading of its own, so it
          read as an unlabeled row of 4 options rather than a question the
          user is answering. */}
      <p className="text-sm font-medium text-brand-neutral-600">{dict.questionModeSelector.heading}</p>
      {/* Card grid, not a pill tab strip (redesigned 2026-12-18, red-team
          visual pass): each mode gets an icon + label, with its one-line
          explanation moved into the native `title` tooltip instead of
          always-visible text — the icon already carries most of the
          meaning at a glance, so the tab strip itself stays uncluttered.
          2 columns on narrow screens, 4 on wider ones, so cards stay
          square-ish and tappable rather than thin pills. The active card's
          navy fill + ring and the hover shadow/border lift are the
          "premium" cue this pass was asked for, kept inside the existing
          calm/credible palette rather than introducing a new style. */}
      <div
        role="tablist"
        aria-label={dict.questionModeSelector.tabListLabel}
        id={tabListId}
        className="grid w-full grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {tabs.map(({ mode: tabMode, label, description, Icon }) => (
          <button
            key={tabMode}
            type="button"
            role="tab"
            aria-selected={mode === tabMode}
            title={description}
            onClick={() => setMode(tabMode)}
            className={`flex flex-col items-center gap-2 rounded-2xl border px-3 py-4 text-center text-sm font-medium transition-all duration-150 ${
              mode === tabMode
                ? "border-brand-navy-900 bg-brand-navy-900 text-white shadow-md ring-1 ring-brand-navy-900"
                : "border-brand-neutral-200 bg-white text-brand-neutral-600 hover:-translate-y-0.5 hover:border-brand-teal-600 hover:text-brand-navy-900 hover:shadow-md"
            }`}
          >
            <Icon className={`h-6 w-6 ${mode === tabMode ? "text-white" : "text-brand-teal-600"}`} />
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="w-full">
        {mode === "question" ? (
          <Suspense>
            <OwnQuestionForm dict={dict} locale={locale} hideHeading />
          </Suspense>
        ) : mode === "template" ? (
          <TemplatedQuestionForm dict={dict} locale={locale} hideHeading />
        ) : mode === "doi" ? (
          <StudyLookupForm dict={dict} hideHeading />
        ) : (
          <ClaimAuditorForm dict={dict} locale={locale} hideHeading />
        )}
      </div>
    </div>
  );
}
