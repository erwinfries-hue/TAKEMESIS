import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { QuestionClarification, type CandidateOption } from "./question-clarification";

const dict = getDictionary("de");

const topicA: CandidateOption = { slug: "topic-a", name: "Topic A", riskProfile: "standard" };
const topicB: CandidateOption = { slug: "topic-b", name: "Topic B", riskProfile: "standard" };
const topicC: CandidateOption = { slug: "topic-c", name: "Topic C", riskProfile: "standard" };

describe("QuestionClarification", () => {
  it("pre-checks the classifier's top candidate when a domain was actually classified", () => {
    render(
      <QuestionClarification
        dict={dict}
        question="Welche Frage?"
        candidates={[topicA, topicB]}
        fallbackTopics={[topicA, topicB, topicC]}
      />,
    );

    expect(screen.getByRole("checkbox", { name: "Topic A" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Topic B" })).not.toBeChecked();
  });

  it("does not preselect any topic when nothing classified and the full fallback list is shown (live bug, 2026-08-05)", () => {
    render(
      <QuestionClarification
        dict={dict}
        question="Welche Frage?"
        candidates={[]}
        fallbackTopics={[topicA, topicB, topicC]}
      />,
    );

    expect(screen.getByRole("checkbox", { name: "Topic A" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Topic B" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Topic C" })).not.toBeChecked();
  });

  it("carries the Claim Auditor's original claim and sub-claims through confirmation as hidden inputs (LAUNCH_V2_PLAN.md PKG-10), same pattern as doi", () => {
    const { container } = render(
      <QuestionClarification
        dict={dict}
        question="Verbessert Kreatin die Gedächtnisleistung?"
        candidates={[topicA]}
        fallbackTopics={[topicA, topicB, topicC]}
        claimOriginal="Kreatin verbessert das Gedächtnis um 30%."
        claimSubClaims={["Kreatin verbessert das Gedächtnis.", "Der Effekt beträgt 30%."]}
      />,
    );

    expect(container.querySelector('input[name="claimOriginal"]')).toHaveValue(
      "Kreatin verbessert das Gedächtnis um 30%.",
    );
    const subClaimInputs = container.querySelectorAll('input[name="claimSubClaim"]');
    expect(Array.from(subClaimInputs).map((el) => (el as HTMLInputElement).value)).toEqual([
      "Kreatin verbessert das Gedächtnis.",
      "Der Effekt beträgt 30%.",
    ]);
  });

  it("omits the Claim Auditor hidden inputs for the normal question flow", () => {
    const { container } = render(
      <QuestionClarification
        dict={dict}
        question="Welche Frage?"
        candidates={[topicA]}
        fallbackTopics={[topicA, topicB, topicC]}
      />,
    );

    expect(container.querySelector('input[name="claimOriginal"]')).not.toBeInTheDocument();
    expect(container.querySelector('input[name="claimSubClaim"]')).not.toBeInTheDocument();
  });

  it("shows the question as a visible, editable field pre-filled with the original text (LAUNCH_V2_QUALITY_AUDIT.md §1.6 — was a hidden, uneditable field before)", () => {
    const { container } = render(
      <QuestionClarification
        dict={dict}
        question="Hilft Kreatin beim Muskelaufbau?"
        candidates={[topicA]}
        fallbackTopics={[topicA, topicB, topicC]}
      />,
    );

    const input = container.querySelector('input[name="q"]') as HTMLInputElement;
    expect(input).not.toBeNull();
    expect(input.type).toBe("text");
    expect(input).toHaveValue("Hilft Kreatin beim Muskelaufbau?");
  });

  it("shows the translated search query and a neutral hit-count estimate above the low-count threshold", () => {
    render(
      <QuestionClarification
        dict={dict}
        question="Hilft Kreatin beim Muskelaufbau?"
        candidates={[topicA]}
        fallbackTopics={[topicA, topicB, topicC]}
        translatedQuery="creatine muscle growth"
        estimatedHitCount={42}
      />,
    );

    expect(screen.getByText(/creatine muscle growth/)).toBeInTheDocument();
    expect(screen.getByText(/42/)).toBeInTheDocument();
    expect(screen.queryByText(dict.searchPage.estimatedHitCountLow)).not.toBeInTheDocument();
  });

  it("shows the low-count nudge instead of the neutral message below the threshold", () => {
    render(
      <QuestionClarification
        dict={dict}
        question="Hilft Kreatin beim Muskelaufbau?"
        candidates={[topicA]}
        fallbackTopics={[topicA, topicB, topicC]}
        translatedQuery="creatine muscle growth"
        estimatedHitCount={3}
      />,
    );

    expect(screen.getByText(dict.searchPage.estimatedHitCountLow)).toBeInTheDocument();
    expect(screen.queryByText(/ca\. 3 /)).not.toBeInTheDocument();
  });

  it("renders nothing about the estimate when it couldn't be computed (null, not zero)", () => {
    render(
      <QuestionClarification
        dict={dict}
        question="Hilft Kreatin beim Muskelaufbau?"
        candidates={[topicA]}
        fallbackTopics={[topicA, topicB, topicC]}
        translatedQuery="creatine muscle growth"
        estimatedHitCount={null}
      />,
    );

    expect(screen.queryByText(dict.searchPage.estimatedHitCountLow)).not.toBeInTheDocument();
    expect(
      screen.queryByText((_, el) => el?.textContent?.includes("mögliche Treffer") ?? false),
    ).not.toBeInTheDocument();
  });

  it("shows a hint naming the specific words that couldn't be matched to a scientific term", () => {
    render(
      <QuestionClarification
        dict={dict}
        question="Welche Lernmethode ist erfolgreich?"
        candidates={[topicA]}
        fallbackTopics={[topicA, topicB, topicC]}
        untranslatedTerms={["erfolgreich"]}
      />,
    );

    expect(screen.getByText(/keinem wissenschaftlichen Begriff zuordnen.*erfolgreich/)).toBeInTheDocument();
  });

  it("renders nothing about untranslated terms when the list is empty", () => {
    render(
      <QuestionClarification
        dict={dict}
        question="Hilft Kreatin beim Muskelaufbau?"
        candidates={[topicA]}
        fallbackTopics={[topicA, topicB, topicC]}
        untranslatedTerms={[]}
      />,
    );

    expect(
      screen.queryByText((_, el) => el?.textContent?.includes("keinem wissenschaftlichen") ?? false),
    ).not.toBeInTheDocument();
  });
});
