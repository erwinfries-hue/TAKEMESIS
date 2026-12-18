import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { makeRecord } from "@/lib/search/test-fixtures";
import { NotEligibleNotice } from "./not-eligible-notice";

const dict = getDictionary("de");

describe("NotEligibleNotice", () => {
  it("renders the generic guidance without an exampleTopic", () => {
    render(<NotEligibleNotice dict={dict} locale="de" />);
    expect(screen.getByText(dict.notEligiblePage.heading)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: dict.notEligiblePage.refineCta })).toBeInTheDocument();
  });

  it("defaults to the generic insufficient_depth copy when no reason is given", () => {
    render(<NotEligibleNotice dict={dict} locale="de" />);
    expect(screen.getByText(dict.notEligiblePage.bodyInsufficientEvidence)).toBeInTheDocument();
    expect(screen.getByText(dict.notEligiblePage.refineBody)).toBeInTheDocument();
  });

  it("shows the too_few_hits-specific copy when the topic itself is barely researched (LAUNCH_V2_QUALITY_AUDIT.md §1.5)", () => {
    render(<NotEligibleNotice dict={dict} locale="de" reason="too_few_hits" />);
    expect(screen.getByText(dict.notEligiblePage.bodyTooFewHits)).toBeInTheDocument();
    expect(screen.getByText(dict.notEligiblePage.refineBodyTooFewHits)).toBeInTheDocument();
    expect(screen.queryByText(dict.notEligiblePage.bodyInsufficientEvidence)).not.toBeInTheDocument();
  });

  it("shows the mostly_off_topic-specific copy when most hits were screened out as not relevant", () => {
    render(<NotEligibleNotice dict={dict} locale="de" reason="mostly_off_topic" />);
    expect(screen.getByText(dict.notEligiblePage.bodyMostlyOffTopic)).toBeInTheDocument();
    expect(screen.getByText(dict.notEligiblePage.refineBodyMostlyOffTopic)).toBeInTheDocument();
    expect(screen.queryByText(dict.notEligiblePage.bodyInsufficientEvidence)).not.toBeInTheDocument();
  });

  it("shows up to 3 example questions from the same topic when provided", () => {
    render(
      <NotEligibleNotice
        dict={dict}
        locale="de"
        exampleTopic={{
          name: "Schlaf & Regeneration",
          examples: ["Frage eins?", "Frage zwei?", "Frage drei?", "Frage vier?"],
        }}
      />,
    );
    expect(
      screen.getByText(dict.notEligiblePage.exampleQuestionsHeading.replace("{topic}", "Schlaf & Regeneration")),
    ).toBeInTheDocument();
    expect(screen.getByText("Frage eins?")).toBeInTheDocument();
    expect(screen.getByText("Frage zwei?")).toBeInTheDocument();
    expect(screen.getByText("Frage drei?")).toBeInTheDocument();
    expect(screen.queryByText("Frage vier?")).not.toBeInTheDocument();
  });

  it("does not render an example-questions section when exampleTopic is null", () => {
    render(<NotEligibleNotice dict={dict} locale="de" exampleTopic={null} />);
    expect(screen.queryByText(/exampleQuestionsHeading/)).not.toBeInTheDocument();
  });

  it("does not render an example-questions section when examples is empty", () => {
    render(<NotEligibleNotice dict={dict} locale="de" exampleTopic={{ name: "X", examples: [] }} />);
    expect(
      screen.queryByText(dict.notEligiblePage.exampleQuestionsHeading.replace("{topic}", "X")),
    ).not.toBeInTheDocument();
  });

  it("acknowledges a submitted seed study was found and read (LAUNCH_V2_QUALITY_AUDIT.md §3.1: DOI-entry expectation management)", () => {
    const study = makeRecord({ title: "A Submitted Study About Learning" });
    render(<NotEligibleNotice dict={dict} locale="de" seedStudy={study} />);
    expect(screen.getByText(dict.notEligiblePage.seedStudyAcknowledgment)).toBeInTheDocument();
    expect(screen.getByText("A Submitted Study About Learning")).toBeInTheDocument();
  });

  it("does not show the seed-study acknowledgment for the regular (non-DOI) search flow", () => {
    render(<NotEligibleNotice dict={dict} locale="de" />);
    expect(screen.queryByText(dict.notEligiblePage.seedStudyAcknowledgment)).not.toBeInTheDocument();
  });

  it("each example question links to /topics prefilled with that question", () => {
    render(
      <NotEligibleNotice
        dict={dict}
        locale="de"
        exampleTopic={{ name: "Schlaf & Regeneration", examples: ["Wirkt Melatonin?"] }}
      />,
    );
    const link = screen.getByRole("link", { name: "Wirkt Melatonin?" });
    expect(link).toHaveAttribute("href", expect.stringContaining(encodeURIComponent("Wirkt Melatonin?")));
  });
});
