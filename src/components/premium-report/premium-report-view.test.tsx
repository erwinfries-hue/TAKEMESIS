import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("@/lib/env/server", () => ({
  serverEnv: { AI_EXTRACTION_ENABLED: true, ANTHROPIC_API_KEY: "test-key" },
}));

import { getDictionary } from "@/lib/i18n/get-dictionary";
import type { PremiumReportData } from "@/lib/reports/premium-report";
import { PremiumReportView } from "./premium-report-view";

const dict = getDictionary("de");

const REPORT: PremiumReportData = {
  originalQuestion: "Hilft Kreatin beim Muskelaufbau?",
  interpretedQuestion: null,
  locale: "de",
  reportVersion: "premium-v1",
  reportDate: new Date().toISOString(),
  searchDate: new Date().toISOString(),
  sourcesSearched: ["openalex"],
  sourcesUnavailable: [],
  candidateCount: 1,
  duplicatesRemoved: 0,
  includedCount: 1,
  studyTypeDistribution: [],
  publicationYearRange: { earliest: null, latest: null },
  confidenceLabel: "moderate",
  evidencePassport: {
    confidenceLabel: "moderate",
    studyTypeDistribution: [],
    analysisBasisDistribution: [],
    sourcesSearchedCount: 1,
    sourcesTotalCount: 1,
    publicationYearRange: { earliest: null, latest: null },
    correctedStudyCount: 0,
    unknownIntegrityCount: 0,
    includedCount: 1,
  },
  keyFindings: null,
  claimVerifications: null,
  comparison: [],
  profiles: [],
  aiSynthesisAttempted: false,
  synthesisAvailable: false,
  synthesisText: null,
  practicalInterpretationAvailable: false,
  practicalInterpretationText: null,
  sources: [],
};

describe("PremiumReportView — follow-up chat widget gating (red-team finding, 2026-12-19)", () => {
  it("renders the chat widget when AI is configured and a real report token is provided", () => {
    render(<PremiumReportView dict={dict} report={REPORT} token="real-report-token" />);
    expect(screen.getByText(dict.premiumReportPage.chatHeading)).toBeInTheDocument();
  });

  it("does NOT render the chat widget when no token is provided (no real, persisted report to chat about — e.g. /example-report, admin preview)", () => {
    render(<PremiumReportView dict={dict} report={REPORT} />);
    expect(screen.queryByText(dict.premiumReportPage.chatHeading)).not.toBeInTheDocument();
  });
});
