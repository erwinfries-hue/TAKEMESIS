import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { PendingAiNotice } from "./pending-ai-notice";

const dict = getDictionary("de");

describe("PendingAiNotice", () => {
  it("blames a missing AI connection by default (full variant)", () => {
    render(<PendingAiNotice dict={dict} />);
    expect(screen.getByText(dict.premiumReportPage.pendingAiNote)).toBeInTheDocument();
  });

  it("does not blame a missing AI connection when no studies were included — there is nothing to synthesize either way (Final-Launch-Audit finding, 2026-12-23)", () => {
    render(<PendingAiNotice dict={dict} noStudiesIncluded />);
    expect(screen.getByText(dict.premiumReportPage.pendingAiNoteNoStudies)).toBeInTheDocument();
    expect(screen.queryByText(dict.premiumReportPage.pendingAiNote)).not.toBeInTheDocument();
  });

  it("ignores noStudiesIncluded in the short variant — its copy never names a cause, so it's already accurate either way", () => {
    render(<PendingAiNotice dict={dict} variant="short" noStudiesIncluded />);
    expect(screen.getByText(dict.premiumReportPage.pendingAiShort)).toBeInTheDocument();
  });
});
