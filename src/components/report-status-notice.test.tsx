import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ReportStatusNotice } from "./report-status-notice";

describe("ReportStatusNotice", () => {
  it("shows the branded TEKMESIS spinner (not the old generic grey ring) while a report is still processing (Erwin, 2026-12-23: seen live on a real paid checkout)", () => {
    const { container } = render(
      <ReportStatusNotice heading="Wird erstellt" body="Bitte warten." pending />,
    );
    expect(screen.getByText("Wird erstellt")).toBeInTheDocument();
    expect(container.querySelector(".animate-spin")).toBeInTheDocument();
    // TekmesisSpinner renders the TEKMESIS shield mark as an svg on top of the
    // ring; the old implementation was a single bare animate-spin span with
    // no mark at all.
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("shows the plain info icon, not a spinner, for a non-pending status", () => {
    const { container } = render(
      <ReportStatusNotice heading="Nicht gefunden" body="Dieser Link ist ungültig." />,
    );
    expect(container.querySelector(".animate-spin")).not.toBeInTheDocument();
  });
});
