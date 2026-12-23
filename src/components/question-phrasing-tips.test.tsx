import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { QuestionPhrasingTips } from "./question-phrasing-tips";

const dict = getDictionary("de").questionPhrasingTips;

describe("QuestionPhrasingTips", () => {
  it("renders the toggle label", () => {
    render(<QuestionPhrasingTips dict={dict} />);
    expect(screen.getByText(dict.toggleLabel)).toBeInTheDocument();
  });

  it("renders every tip", () => {
    render(<QuestionPhrasingTips dict={dict} />);
    for (const tip of dict.tips) {
      expect(screen.getByText(tip)).toBeInTheDocument();
    }
  });

  it("is collapsed by default again, but shows every tip in a hover tooltip on the toggle (Erwin, 2026-12-23: keep the card grid above it compact, without reopening the LAUNCH_V2_QUALITY_AUDIT.md §1.6 discoverability gap)", () => {
    render(<QuestionPhrasingTips dict={dict} />);
    const toggle = screen.getByText(dict.toggleLabel);
    const details = toggle.closest("details");
    expect(details).not.toHaveAttribute("open");
    expect(toggle.closest("summary")).toHaveAttribute("title", dict.tips.join("\n"));
  });
});
