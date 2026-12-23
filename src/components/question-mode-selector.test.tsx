import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { QuestionModeSelector } from "./question-mode-selector";

// Mutable so individual tests can simulate the query string changing (e.g.
// an example-question chip navigating to a new `?q=...`) without needing a
// real router — see the "prefilled question" describe block below.
let mockSearchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useSearchParams: () => mockSearchParams,
  useRouter: () => ({ push: vi.fn() }),
}));

const dict = getDictionary("de");

describe("QuestionModeSelector", () => {
  it("defaults to the own-question tab, with its field visible and the DOI field hidden", () => {
    render(<QuestionModeSelector dict={dict} locale="de" />);

    expect(screen.getByRole("tab", { name: dict.ownQuestionForm.heading })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByLabelText(dict.ownQuestionForm.label)).toBeInTheDocument();
    expect(screen.queryByLabelText(dict.studyLookupForm.label)).not.toBeInTheDocument();
  });

  it("switches to the DOI lookup tab on click", () => {
    render(<QuestionModeSelector dict={dict} locale="de" />);

    fireEvent.click(screen.getByRole("tab", { name: dict.studyLookupForm.heading }));

    expect(screen.getByRole("tab", { name: dict.studyLookupForm.heading })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByLabelText(dict.studyLookupForm.label)).toBeInTheDocument();
    expect(screen.queryByLabelText(dict.ownQuestionForm.label)).not.toBeInTheDocument();
  });

  it("switches to the templated-question tab on click", () => {
    render(<QuestionModeSelector dict={dict} locale="de" />);

    fireEvent.click(screen.getByRole("tab", { name: dict.templatedQuestionForm.heading }));

    expect(screen.getByRole("tab", { name: dict.templatedQuestionForm.heading })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByLabelText(dict.templatedQuestionForm.measureLabel)).toBeInTheDocument();
    expect(screen.queryByLabelText(dict.ownQuestionForm.label)).not.toBeInTheDocument();
  });

  it("switches to the Claim Auditor tab on click (LAUNCH_V2_PLAN.md PKG-10) — added last, non-displacing, alongside the three proven entry points", () => {
    render(<QuestionModeSelector dict={dict} locale="de" />);

    fireEvent.click(screen.getByRole("tab", { name: dict.claimAuditorForm.heading }));

    expect(screen.getByRole("tab", { name: dict.claimAuditorForm.heading })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByLabelText(dict.claimAuditorForm.label)).toBeInTheDocument();
    expect(screen.queryByLabelText(dict.ownQuestionForm.label)).not.toBeInTheDocument();
  });

  it("defaults to the own-question tab, not the Claim Auditor tab — the new entry point must never compete with the proven default", () => {
    render(<QuestionModeSelector dict={dict} locale="de" />);
    expect(screen.getByRole("tab", { name: dict.ownQuestionForm.heading })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("tab", { name: dict.claimAuditorForm.heading })).toHaveAttribute(
      "aria-selected",
      "false",
    );
  });

  it("passes hideHeading through so each form's own <h2> is suppressed", () => {
    render(<QuestionModeSelector dict={dict} locale="de" />);
    expect(
      screen.queryByRole("heading", { name: dict.ownQuestionForm.heading }),
    ).not.toBeInTheDocument();
  });

  it("labels the tablist for screen readers", () => {
    render(<QuestionModeSelector dict={dict} locale="de" />);
    expect(screen.getByRole("tablist")).toHaveAccessibleName(dict.questionModeSelector.tabListLabel);
  });

  it("shows a heading above the mode cards so the grid reads as an answer to a question, not an unlabeled row of options (Erwin, 2026-12-23)", () => {
    render(<QuestionModeSelector dict={dict} locale="de" />);
    expect(screen.getByText(dict.questionModeSelector.heading)).toBeInTheDocument();
  });
});

/**
 * Regression coverage for the bug Erwin reported 2026-12-20: with "Frage
 * per Formular bauen" (or any non-default tab) active, tapping an example-
 * question chip on /topics (which navigates to `?q=...#eigene-frage`)
 * silently did nothing — TemplatedQuestionForm has no way to consume a
 * single free-text question, and `mode` never switched back to the one tab
 * that could use it (OwnQuestionForm). Each test below switches away from
 * the default tab first, then simulates the query string changing the way
 * a real chip click would, and asserts the selector lands back on the
 * question tab with the new text filled in.
 */
describe("prefilled question from an example-question chip (?q=...)", () => {
  afterEach(() => {
    mockSearchParams = new URLSearchParams();
  });

  it("resets from the templated-question tab back to the own-question tab and fills in the new question", () => {
    const { rerender } = render(<QuestionModeSelector dict={dict} locale="de" />);
    fireEvent.click(screen.getByRole("tab", { name: dict.templatedQuestionForm.heading }));
    expect(screen.getByRole("tab", { name: dict.templatedQuestionForm.heading })).toHaveAttribute(
      "aria-selected",
      "true",
    );

    mockSearchParams = new URLSearchParams({ q: "Welche Effekte hat Intervallfasten?" });
    rerender(<QuestionModeSelector dict={dict} locale="de" />);

    expect(screen.getByRole("tab", { name: dict.ownQuestionForm.heading })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByLabelText(dict.ownQuestionForm.label)).toHaveValue(
      "Welche Effekte hat Intervallfasten?",
    );
  });

  it("resets from the DOI lookup tab back to the own-question tab", () => {
    const { rerender } = render(<QuestionModeSelector dict={dict} locale="de" />);
    fireEvent.click(screen.getByRole("tab", { name: dict.studyLookupForm.heading }));

    mockSearchParams = new URLSearchParams({ q: "Hilft Kreatin beim Muskelaufbau?" });
    rerender(<QuestionModeSelector dict={dict} locale="de" />);

    expect(screen.getByRole("tab", { name: dict.ownQuestionForm.heading })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByLabelText(dict.ownQuestionForm.label)).toHaveValue("Hilft Kreatin beim Muskelaufbau?");
  });

  it("resets from the Claim Auditor tab back to the own-question tab", () => {
    const { rerender } = render(<QuestionModeSelector dict={dict} locale="de" />);
    fireEvent.click(screen.getByRole("tab", { name: dict.claimAuditorForm.heading }));

    mockSearchParams = new URLSearchParams({ q: "Verbessert Melatonin den Schlaf?" });
    rerender(<QuestionModeSelector dict={dict} locale="de" />);

    expect(screen.getByRole("tab", { name: dict.ownQuestionForm.heading })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByLabelText(dict.ownQuestionForm.label)).toHaveValue("Verbessert Melatonin den Schlaf?");
  });

  it("does not reset the tab when there is no ?q= change (normal tab switching stays unaffected)", () => {
    const { rerender } = render(<QuestionModeSelector dict={dict} locale="de" />);
    fireEvent.click(screen.getByRole("tab", { name: dict.templatedQuestionForm.heading }));

    rerender(<QuestionModeSelector dict={dict} locale="de" />);

    expect(screen.getByRole("tab", { name: dict.templatedQuestionForm.heading })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
});
