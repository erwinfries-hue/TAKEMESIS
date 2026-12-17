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
});
