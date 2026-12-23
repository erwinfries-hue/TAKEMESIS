import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env/server", () => ({
  serverEnv: { SUPPORT_EMAIL: "support@tekmesis.com" },
}));
vi.mock("@/lib/env/client", () => ({
  clientEnv: { NEXT_PUBLIC_APP_BASE_URL: "https://tekmesis.com" },
}));

import { generateReportContent } from "./generate-report-content";
import { InMemoryReportRepository } from "./in-memory-report-repository";
import { transitionReportStatus } from "./report-service";
import { buildPremiumReportData } from "./premium-report";
import type { SearchRunResult } from "@/lib/search/run-search";
import type { EligibilityAssessment } from "@/lib/eligibility/eligibility";

const FAKE_SEARCH_STATS = {
  query: "q",
  searchDate: new Date().toISOString(),
  screeningVersion: "screening-v2",
  candidateCount: 1,
  duplicatesRemoved: 0,
  includedCount: 1,
  excludedByReason: { retracted: 0, protocol_only: 0, insufficient_detail: 0, not_relevant: 0, animal_production_context: 0 },
  perSource: [],
};

const FAKE_TEASER = {
  query: "q",
  searchDate: new Date().toISOString(),
  candidateCount: 1,
  duplicatesRemoved: 0,
  includedCount: 1,
  studyTypeDistribution: [],
  topStudies: [],
  confidenceLabel: "moderate" as const,
  sourcesUnavailable: [],
  filtersApplied: { maxAgeYears: null, studyTypes: null, studyRegions: null },
  excludedByFilterCount: 0,
};

async function setUpPaidReport(reportRepository: InMemoryReportRepository = new InMemoryReportRepository()) {
  const report = await reportRepository.create({
    tokenHash: `hash-${Math.random()}`,
    originalQuestion: "Hilft Kreatin beim Muskelaufbau?",
    locale: "de",
    domainSlug: "fitness-leistungsfaehigkeit",
    sourceRoute: null,
    eligibility: "eligible",
    priceVersion: "MVP-01",
    searchStats: FAKE_SEARCH_STATS,
    previewPayload: FAKE_TEASER,
  });
  await transitionReportStatus(reportRepository, report.id, "preview_ready");
  await transitionReportStatus(reportRepository, report.id, "checkout_started");
  await transitionReportStatus(reportRepository, report.id, "paid", { email: "buyer@example.com" });
  return { reportRepository, report };
}

const FAKE_SEARCH_RESULT: SearchRunResult = {
  query: "kreatin muskelaufbau",
  topicSlug: "fitness-leistungsfaehigkeit",
  searchDate: new Date().toISOString(),
  screeningVersion: "screening-v2",
  candidateCount: 1,
  duplicatesRemoved: 0,
  includedCount: 1,
  excludedByReason: { retracted: 0, protocol_only: 0, insufficient_detail: 0, not_relevant: 0, animal_production_context: 0 },
  filtersApplied: { maxAgeYears: null, studyTypes: null, studyRegions: null },
  excludedByFilterCount: 0,
  perSource: [{ source: "openalex", ok: true, recordCount: 1 }],
  rankedIncluded: [],
  detailed: [],
};

const FAKE_ELIGIBILITY: EligibilityAssessment = {
  status: "eligible",
  includedCount: 5,
  resultBearingCount: 5,
  reviewOrMetaCount: 0,
  estimatedReportDepthSections: 9,
};

/** A real, correctly-typed PremiumReportData for report-reuse tests — not a hand-rolled partial. */
function buildFakeFinalPayload(overrides: Partial<ReturnType<typeof buildPremiumReportData>> = {}) {
  return {
    ...buildPremiumReportData({
      searchResult: { ...FAKE_SEARCH_RESULT, query: "Hilft Kreatin beim Muskelaufbau?" },
      eligibility: FAKE_ELIGIBILITY,
      locale: "de",
    }),
    originalQuestion: "Hilft Kreatin beim Muskelaufbau?",
    interpretedQuestion: null,
    ...overrides,
  };
}

describe("generateReportContent", () => {
  it("builds the report and transitions paid → processing → ready", async () => {
    const { reportRepository, report } = await setUpPaidReport();
    const sendEmail = vi.fn().mockResolvedValue(undefined);

    await generateReportContent(
      {
        reportRepository,
        runSearch: vi.fn().mockResolvedValue(FAKE_SEARCH_RESULT),
        assessEligibility: vi.fn().mockReturnValue(FAKE_ELIGIBILITY),
        enrichPremiumReportWithAi: vi.fn().mockImplementation(async ({ report: baseReport }) => baseReport),
        sendEmail,
        reportUrlFor: (token) => `https://tekmesis.com/report/${token}`,
      },
      report.id,
      "raw-token-123",
    );

    const updated = await reportRepository.findById(report.id);
    expect(updated?.status).toBe("ready");
    expect(updated?.finalPayload).not.toBeNull();
    expect(updated?.reportVersion).toBe("premium-v1");
  });

  it("emails the buyer the report link once ready", async () => {
    const { reportRepository, report } = await setUpPaidReport();
    const sendEmail = vi.fn().mockResolvedValue(undefined);

    await generateReportContent(
      {
        reportRepository,
        runSearch: vi.fn().mockResolvedValue(FAKE_SEARCH_RESULT),
        assessEligibility: vi.fn().mockReturnValue(FAKE_ELIGIBILITY),
        enrichPremiumReportWithAi: vi.fn().mockImplementation(async ({ report: baseReport }) => baseReport),
        sendEmail,
        reportUrlFor: (token) => `https://tekmesis.com/report/${token}`,
      },
      report.id,
      "raw-token-123",
    );

    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "buyer@example.com",
        content: expect.objectContaining({ subject: expect.any(String) }),
      }),
    );
  });

  it("records confirmationEmailSentAt once the email is sent, so the resend sweep never double-sends", async () => {
    const { reportRepository, report } = await setUpPaidReport();

    await generateReportContent(
      {
        reportRepository,
        runSearch: vi.fn().mockResolvedValue(FAKE_SEARCH_RESULT),
        assessEligibility: vi.fn().mockReturnValue(FAKE_ELIGIBILITY),
        enrichPremiumReportWithAi: vi.fn().mockImplementation(async ({ report: baseReport }) => baseReport),
        sendEmail: vi.fn().mockResolvedValue(undefined),
        reportUrlFor: (token) => `https://tekmesis.com/report/${token}`,
      },
      report.id,
      "raw-token-123",
    );

    const updated = await reportRepository.findById(report.id);
    expect(updated?.confirmationEmailSentAt).not.toBeNull();
  });

  it("leaves confirmationEmailSentAt unset when the email send itself fails", async () => {
    const { reportRepository, report } = await setUpPaidReport();

    await generateReportContent(
      {
        reportRepository,
        runSearch: vi.fn().mockResolvedValue(FAKE_SEARCH_RESULT),
        assessEligibility: vi.fn().mockReturnValue(FAKE_ELIGIBILITY),
        enrichPremiumReportWithAi: vi.fn().mockImplementation(async ({ report: baseReport }) => baseReport),
        sendEmail: vi.fn().mockRejectedValue(new Error("resend API down")),
        reportUrlFor: (token) => `https://tekmesis.com/report/${token}`,
      },
      report.id,
      "raw-token-123",
    );

    const updated = await reportRepository.findById(report.id);
    expect(updated?.status).toBe("ready");
    expect(updated?.confirmationEmailSentAt).toBeNull();
  });

  it("transitions to failed (not stuck in processing) when the search throws, and never fabricates a report", async () => {
    const { reportRepository, report } = await setUpPaidReport();

    await generateReportContent(
      {
        reportRepository,
        runSearch: vi.fn().mockRejectedValue(new Error("all sources unreachable")),
        sendEmail: vi.fn().mockResolvedValue(undefined),
      },
      report.id,
      "raw-token-123",
    );

    const updated = await reportRepository.findById(report.id);
    expect(updated?.status).toBe("failed");
    expect(updated?.finalPayload).toBeNull();
    expect(updated?.failureCode).toBe("generation_failed");
  });

  it("does not throw even if the report has no domainSlug — fails the report instead", async () => {
    const reportRepository = new InMemoryReportRepository();
    const report = await reportRepository.create({
      tokenHash: "hash",
      originalQuestion: "q",
      locale: "de",
      // @ts-expect-error — domainSlug is required by the type but the DB column is nullable; this exercises the defensive runtime check.
      domainSlug: null,
      sourceRoute: null,
      eligibility: "eligible",
      priceVersion: "MVP-01",
      searchStats: FAKE_SEARCH_STATS,
      previewPayload: FAKE_TEASER,
    });
    await transitionReportStatus(reportRepository, report.id, "preview_ready");
    await transitionReportStatus(reportRepository, report.id, "checkout_started");
    await transitionReportStatus(reportRepository, report.id, "paid");

    await expect(
      generateReportContent({ reportRepository, sendEmail: vi.fn() }, report.id, null),
    ).resolves.toBeUndefined();

    const updated = await reportRepository.findById(report.id);
    expect(updated?.status).toBe("failed");
  });

  describe("Claim Auditor reports (LAUNCH_V2_PLAN.md PKG-10)", () => {
    async function setUpClaimAuditorReport() {
      const reportRepository = new InMemoryReportRepository();
      const report = await reportRepository.create({
        tokenHash: "hash",
        originalQuestion: "Kreatin verbessert das Gedächtnis um 30%.",
        interpretedQuestion: "Verbessert Kreatin die Gedächtnisleistung bei gesunden Erwachsenen?",
        locale: "de",
        domainSlug: "lernen-bildung",
        sourceRoute: null,
        eligibility: "eligible",
        priceVersion: "MVP-01",
        searchStats: FAKE_SEARCH_STATS,
        previewPayload: FAKE_TEASER,
        claimAuditorSubClaims: ["Kreatin verbessert das Gedächtnis.", "Der Effekt beträgt 30%."],
      });
      await transitionReportStatus(reportRepository, report.id, "preview_ready");
      await transitionReportStatus(reportRepository, report.id, "checkout_started");
      await transitionReportStatus(reportRepository, report.id, "paid", { email: "buyer@example.com" });
      return { reportRepository, report };
    }

    it("searches on the derived research question, not the user's raw claim text", async () => {
      const { reportRepository, report } = await setUpClaimAuditorReport();
      const runSearch = vi.fn().mockResolvedValue(FAKE_SEARCH_RESULT);

      await generateReportContent(
        {
          reportRepository,
          runSearch,
          assessEligibility: vi.fn().mockReturnValue(FAKE_ELIGIBILITY),
          enrichPremiumReportWithAi: vi.fn().mockImplementation(async ({ report: baseReport }) => baseReport),
          sendEmail: vi.fn().mockResolvedValue(undefined),
          reportUrlFor: (token) => `https://tekmesis.com/report/${token}`,
        },
        report.id,
        "raw-token-123",
      );

      expect(runSearch).toHaveBeenCalledWith(
        "Verbessert Kreatin die Gedächtnisleistung bei gesunden Erwachsenen?",
        "lernen-bildung",
        "de",
      );
    });

    it("keeps the user's own claim as originalQuestion and the derived question as interpretedQuestion in the finished report, instead of buildPremiumReportData's default of echoing back whatever was searched", async () => {
      const { reportRepository, report } = await setUpClaimAuditorReport();

      await generateReportContent(
        {
          reportRepository,
          runSearch: vi.fn().mockResolvedValue(FAKE_SEARCH_RESULT),
          assessEligibility: vi.fn().mockReturnValue(FAKE_ELIGIBILITY),
          enrichPremiumReportWithAi: vi.fn().mockImplementation(async ({ report: baseReport }) => baseReport),
          sendEmail: vi.fn().mockResolvedValue(undefined),
          reportUrlFor: (token) => `https://tekmesis.com/report/${token}`,
        },
        report.id,
        "raw-token-123",
      );

      const updated = await reportRepository.findById(report.id);
      expect(updated?.finalPayload?.originalQuestion).toBe("Kreatin verbessert das Gedächtnis um 30%.");
      expect(updated?.finalPayload?.interpretedQuestion).toBe(
        "Verbessert Kreatin die Gedächtnisleistung bei gesunden Erwachsenen?",
      );
    });

    it("passes the stored sub-claims through to enrichPremiumReportWithAi", async () => {
      const { reportRepository, report } = await setUpClaimAuditorReport();
      const enrichPremiumReportWithAi = vi
        .fn()
        .mockImplementation(async ({ report: baseReport }) => baseReport);

      await generateReportContent(
        {
          reportRepository,
          runSearch: vi.fn().mockResolvedValue(FAKE_SEARCH_RESULT),
          assessEligibility: vi.fn().mockReturnValue(FAKE_ELIGIBILITY),
          enrichPremiumReportWithAi,
          sendEmail: vi.fn().mockResolvedValue(undefined),
          reportUrlFor: (token) => `https://tekmesis.com/report/${token}`,
        },
        report.id,
        "raw-token-123",
      );

      expect(enrichPremiumReportWithAi).toHaveBeenCalledWith(
        expect.objectContaining({
          claimAuditorSubClaims: ["Kreatin verbessert das Gedächtnis.", "Der Effekt beträgt 30%."],
        }),
      );
    });

    it("behaves exactly as the normal question flow when interpretedQuestion/claimAuditorSubClaims are null", async () => {
      const { reportRepository, report } = await setUpPaidReport();
      const runSearch = vi.fn().mockResolvedValue(FAKE_SEARCH_RESULT);
      const enrichPremiumReportWithAi = vi
        .fn()
        .mockImplementation(async ({ report: baseReport }) => baseReport);

      await generateReportContent(
        {
          reportRepository,
          runSearch,
          assessEligibility: vi.fn().mockReturnValue(FAKE_ELIGIBILITY),
          enrichPremiumReportWithAi,
          sendEmail: vi.fn().mockResolvedValue(undefined),
          reportUrlFor: (token) => `https://tekmesis.com/report/${token}`,
        },
        report.id,
        "raw-token-123",
      );

      expect(runSearch).toHaveBeenCalledWith("Hilft Kreatin beim Muskelaufbau?", "fitness-leistungsfaehigkeit", "de");
      expect(enrichPremiumReportWithAi).toHaveBeenCalledWith(
        expect.objectContaining({ claimAuditorSubClaims: null }),
      );
      const updated = await reportRepository.findById(report.id);
      expect(updated?.finalPayload?.originalQuestion).toBe("Hilft Kreatin beim Muskelaufbau?");
      expect(updated?.finalPayload?.interpretedQuestion).toBeNull();
    });
  });

  describe("report reuse (REPORT_REUSE_TTL_DAYS, Erwin 2026-12-23)", () => {
    it("reuses a matching prior ready report's finalPayload instead of re-searching/re-synthesizing", async () => {
      const reportRepository = new InMemoryReportRepository();
      const { report: firstReport } = await setUpPaidReport(reportRepository);
      const priorFinalPayload = buildFakeFinalPayload({
        searchDate: "2026-11-01T00:00:00.000Z",
        reportDate: "2026-11-01T00:00:00.000Z",
        keyFindings: ["Dieser Befund stammt aus dem wiederverwendeten Report."],
      });
      await transitionReportStatus(reportRepository, firstReport.id, "processing");
      await transitionReportStatus(reportRepository, firstReport.id, "ready", {
        finalPayload: priorFinalPayload,
        reportVersion: priorFinalPayload.reportVersion,
      });

      const { report: secondReport } = await setUpPaidReport(reportRepository);
      const runSearch = vi.fn();
      const enrichPremiumReportWithAi = vi.fn();

      await generateReportContent(
        {
          reportRepository,
          runSearch,
          enrichPremiumReportWithAi,
          sendEmail: vi.fn().mockResolvedValue(undefined),
          reportUrlFor: (token) => `https://tekmesis.com/report/${token}`,
        },
        secondReport.id,
        "raw-token-456",
      );

      expect(runSearch).not.toHaveBeenCalled();
      expect(enrichPremiumReportWithAi).not.toHaveBeenCalled();
      const updatedSecond = await reportRepository.findById(secondReport.id);
      expect(updatedSecond?.status).toBe("ready");
      // The honest part: the reused payload's own searchDate (when the
      // evidence was actually gathered) is preserved, not replaced with now.
      expect(updatedSecond?.finalPayload?.searchDate).toBe("2026-11-01T00:00:00.000Z");
      expect(updatedSecond?.finalPayload?.keyFindings).toEqual([
        "Dieser Befund stammt aus dem wiederverwendeten Report.",
      ]);
    });

    it("falls back to a full regeneration when the only matching prior report is older than the TTL", async () => {
      const reportRepository = new InMemoryReportRepository();
      const { report: firstReport } = await setUpPaidReport(reportRepository);
      await transitionReportStatus(reportRepository, firstReport.id, "processing");
      await transitionReportStatus(reportRepository, firstReport.id, "ready", {
        finalPayload: buildFakeFinalPayload(),
        reportVersion: "premium-v1",
      });
      // Back-date the prior report's createdAt past the 30-day TTL window —
      // bypasses the repository API deliberately, there is no public setter
      // for createdAt (immutable by design), to simulate real elapsed time.
      const stale = await reportRepository.findById(firstReport.id);
      // @ts-expect-error — reaching into the private in-memory store for this one test's time-travel setup.
      reportRepository["reports"].set(firstReport.id, { ...stale, createdAt: "2026-01-01T00:00:00.000Z" });

      const { report: secondReport } = await setUpPaidReport(reportRepository);
      const runSearch = vi.fn().mockResolvedValue(FAKE_SEARCH_RESULT);
      const enrichPremiumReportWithAi = vi.fn().mockImplementation(async ({ report: baseReport }) => baseReport);

      await generateReportContent(
        {
          reportRepository,
          runSearch,
          assessEligibility: vi.fn().mockReturnValue(FAKE_ELIGIBILITY),
          enrichPremiumReportWithAi,
          sendEmail: vi.fn().mockResolvedValue(undefined),
          reportUrlFor: (token) => `https://tekmesis.com/report/${token}`,
          now: () => new Date("2026-12-23T00:00:00.000Z"),
        },
        secondReport.id,
        "raw-token-456",
      );

      expect(runSearch).toHaveBeenCalled();
      expect(enrichPremiumReportWithAi).toHaveBeenCalled();
    });

    it("falls back to a full regeneration when the prior ready report was built under a different reportVersion", async () => {
      const reportRepository = new InMemoryReportRepository();
      const { report: firstReport } = await setUpPaidReport(reportRepository);
      await transitionReportStatus(reportRepository, firstReport.id, "processing");
      await transitionReportStatus(reportRepository, firstReport.id, "ready", {
        finalPayload: buildFakeFinalPayload(),
        reportVersion: "premium-v0-old",
      });

      const { report: secondReport } = await setUpPaidReport(reportRepository);
      const runSearch = vi.fn().mockResolvedValue(FAKE_SEARCH_RESULT);
      const enrichPremiumReportWithAi = vi.fn().mockImplementation(async ({ report: baseReport }) => baseReport);

      await generateReportContent(
        {
          reportRepository,
          runSearch,
          assessEligibility: vi.fn().mockReturnValue(FAKE_ELIGIBILITY),
          enrichPremiumReportWithAi,
          sendEmail: vi.fn().mockResolvedValue(undefined),
          reportUrlFor: (token) => `https://tekmesis.com/report/${token}`,
        },
        secondReport.id,
        "raw-token-456",
      );

      expect(runSearch).toHaveBeenCalled();
      expect(enrichPremiumReportWithAi).toHaveBeenCalled();
    });

    it("never reuses a Claim Auditor report, even with matching text, and never considers a Claim Auditor purchase for reuse either", async () => {
      const reportRepository = new InMemoryReportRepository();
      const claimReport = await reportRepository.create({
        tokenHash: "hash-claim",
        originalQuestion: "Hilft Kreatin beim Muskelaufbau?",
        locale: "de",
        domainSlug: "fitness-leistungsfaehigkeit",
        sourceRoute: null,
        eligibility: "eligible",
        priceVersion: "MVP-01",
        searchStats: FAKE_SEARCH_STATS,
        previewPayload: FAKE_TEASER,
        claimAuditorSubClaims: ["Kreatin baut Muskeln auf."],
      });
      await transitionReportStatus(reportRepository, claimReport.id, "preview_ready");
      await transitionReportStatus(reportRepository, claimReport.id, "checkout_started");
      await transitionReportStatus(reportRepository, claimReport.id, "paid", { email: "buyer@example.com" });
      await transitionReportStatus(reportRepository, claimReport.id, "processing");
      await transitionReportStatus(reportRepository, claimReport.id, "ready", {
        finalPayload: buildFakeFinalPayload(),
        reportVersion: "premium-v1",
      });

      const { report: secondReport } = await setUpPaidReport(reportRepository);
      const runSearch = vi.fn().mockResolvedValue(FAKE_SEARCH_RESULT);
      const enrichPremiumReportWithAi = vi.fn().mockImplementation(async ({ report: baseReport }) => baseReport);

      await generateReportContent(
        {
          reportRepository,
          runSearch,
          assessEligibility: vi.fn().mockReturnValue(FAKE_ELIGIBILITY),
          enrichPremiumReportWithAi,
          sendEmail: vi.fn().mockResolvedValue(undefined),
          reportUrlFor: (token) => `https://tekmesis.com/report/${token}`,
        },
        secondReport.id,
        "raw-token-456",
      );

      // The Claim Auditor "ready" report must never be picked up as a reuse source.
      expect(runSearch).toHaveBeenCalled();
      expect(enrichPremiumReportWithAi).toHaveBeenCalled();
    });

    it("does not reuse across different domains/locales, only an exact match", async () => {
      const reportRepository = new InMemoryReportRepository();
      const { report: firstReport } = await setUpPaidReport(reportRepository);
      await transitionReportStatus(reportRepository, firstReport.id, "processing");
      await transitionReportStatus(reportRepository, firstReport.id, "ready", {
        finalPayload: buildFakeFinalPayload(),
        reportVersion: "premium-v1",
      });

      const secondReport = await reportRepository.create({
        tokenHash: "hash-other-locale",
        originalQuestion: "Hilft Kreatin beim Muskelaufbau?",
        locale: "en", // different locale — must not match the German prior report
        domainSlug: "fitness-leistungsfaehigkeit",
        sourceRoute: null,
        eligibility: "eligible",
        priceVersion: "MVP-01",
        searchStats: FAKE_SEARCH_STATS,
        previewPayload: FAKE_TEASER,
      });
      await transitionReportStatus(reportRepository, secondReport.id, "preview_ready");
      await transitionReportStatus(reportRepository, secondReport.id, "checkout_started");
      await transitionReportStatus(reportRepository, secondReport.id, "paid", { email: "buyer2@example.com" });

      const runSearch = vi.fn().mockResolvedValue(FAKE_SEARCH_RESULT);
      const enrichPremiumReportWithAi = vi.fn().mockImplementation(async ({ report: baseReport }) => baseReport);

      await generateReportContent(
        {
          reportRepository,
          runSearch,
          assessEligibility: vi.fn().mockReturnValue(FAKE_ELIGIBILITY),
          enrichPremiumReportWithAi,
          sendEmail: vi.fn().mockResolvedValue(undefined),
          reportUrlFor: (token) => `https://tekmesis.com/report/${token}`,
        },
        secondReport.id,
        "raw-token-456",
      );

      expect(runSearch).toHaveBeenCalled();
      expect(enrichPremiumReportWithAi).toHaveBeenCalled();
    });
  });
});
