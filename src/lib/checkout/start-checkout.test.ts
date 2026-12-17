import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/pricing/price-config", () => ({
  getPriceConfig: () => ({ amountMinor: 990, currency: "CHF", version: "MVP-01" }),
}));

import { startCheckoutForReport, ReportNotCheckoutableError, ReportTokenMismatchError } from "./start-checkout";
import { InMemoryReportRepository } from "@/lib/reports/in-memory-report-repository";
import { InMemoryPaymentRepository } from "@/lib/payments/in-memory-payment-repository";
import { transitionReportStatus } from "@/lib/reports/report-service";
import { FAKE_SEARCH_STATS_FIXTURE, FAKE_TEASER_FIXTURE } from "@/lib/reports/report-test-fixtures";
import { hashReportToken } from "@/lib/reports/token";

const RAW_TOKEN = "raw-token";

async function setUpPreviewReadyReport() {
  const reportRepository = new InMemoryReportRepository();
  const paymentRepository = new InMemoryPaymentRepository();
  const report = await reportRepository.create({
    tokenHash: hashReportToken(RAW_TOKEN),
    originalQuestion: "q",
    locale: "de",
    domainSlug: "lernen-bildung",
    sourceRoute: null,
    eligibility: "eligible",
    priceVersion: "MVP-01",
    searchStats: FAKE_SEARCH_STATS_FIXTURE,
    previewPayload: FAKE_TEASER_FIXTURE,
  });
  await transitionReportStatus(reportRepository, report.id, "preview_ready");
  return { reportRepository, paymentRepository, report };
}

describe("startCheckoutForReport", () => {
  it("creates a Stripe Checkout session, moves the report to checkout_started, and returns the session URL", async () => {
    const { reportRepository, paymentRepository, report } = await setUpPreviewReadyReport();
    const createCheckoutSession = vi.fn().mockResolvedValue({
      id: "cs_test_123",
      url: "https://checkout.stripe.com/cs_test_123",
    });

    const result = await startCheckoutForReport(
      { reportRepository, paymentRepository, createCheckoutSession },
      report.id,
      "raw-token",
    );

    expect(result.url).toBe("https://checkout.stripe.com/cs_test_123");
    expect(createCheckoutSession).toHaveBeenCalledWith(
      expect.objectContaining({
        reportId: report.id,
        reportToken: "raw-token",
        priceVersion: "MVP-01",
        amountMinor: 990,
        currency: "CHF",
        locale: "de",
      }),
    );
    const updated = await reportRepository.findById(report.id);
    expect(updated?.status).toBe("checkout_started");
    expect(updated?.stripeCheckoutSessionId).toBe("cs_test_123");

    const payment = await paymentRepository.findByCheckoutSessionId("cs_test_123");
    expect(payment).toMatchObject({
      reportId: report.id,
      stripeCheckoutSessionId: "cs_test_123",
      amountMinor: 990,
      currency: "CHF",
      priceVersion: "MVP-01",
      status: "pending",
    });
  });

  it("allows retrying checkout when already checkout_started (abandoned Stripe page) without an invalid lifecycle transition", async () => {
    const { reportRepository, paymentRepository, report } = await setUpPreviewReadyReport();
    const createCheckoutSession = vi.fn().mockResolvedValue({
      id: "cs_test_first",
      url: "https://checkout.stripe.com/cs_test_first",
    });
    await startCheckoutForReport(
      { reportRepository, paymentRepository, createCheckoutSession },
      report.id,
      "raw-token",
    );

    const retryCreateSession = vi.fn().mockResolvedValue({
      id: "cs_test_second",
      url: "https://checkout.stripe.com/cs_test_second",
    });
    const result = await startCheckoutForReport(
      { reportRepository, paymentRepository, createCheckoutSession: retryCreateSession },
      report.id,
      "raw-token",
    );

    expect(result.url).toBe("https://checkout.stripe.com/cs_test_second");
    const updated = await reportRepository.findById(report.id);
    expect(updated?.status).toBe("checkout_started");
    expect(updated?.stripeCheckoutSessionId).toBe("cs_test_second");

    // Each attempt gets its own Payment row (matching its own Stripe
    // session ID) — the abandoned first attempt stays "pending" rather
    // than being overwritten, so admin can still see it happened.
    const allPayments = await paymentRepository.listAll();
    expect(allPayments).toHaveLength(2);
    expect(await paymentRepository.findByCheckoutSessionId("cs_test_second")).not.toBeNull();
  });

  it("refuses to start checkout for a report that's already paid", async () => {
    const { reportRepository, paymentRepository, report } = await setUpPreviewReadyReport();
    await transitionReportStatus(reportRepository, report.id, "checkout_started");
    await transitionReportStatus(reportRepository, report.id, "paid");

    await expect(
      startCheckoutForReport(
        { reportRepository, paymentRepository, createCheckoutSession: vi.fn() },
        report.id,
        "raw-token",
      ),
    ).rejects.toThrow(ReportNotCheckoutableError);
  });

  it("throws ReportTokenMismatchError when the given token does not match the report's stored token (LAUNCH_V2_PLAN.md PKG-9 red-team finding)", async () => {
    const { reportRepository, paymentRepository, report } = await setUpPreviewReadyReport();

    await expect(
      startCheckoutForReport(
        { reportRepository, paymentRepository, createCheckoutSession: vi.fn() },
        report.id,
        "a-different-reports-token",
      ),
    ).rejects.toThrow(ReportTokenMismatchError);
  });

  it("throws if the report does not exist", async () => {
    const reportRepository = new InMemoryReportRepository();
    const paymentRepository = new InMemoryPaymentRepository();
    await expect(
      startCheckoutForReport(
        { reportRepository, paymentRepository, createCheckoutSession: vi.fn() },
        "missing-id",
        "raw-token",
      ),
    ).rejects.toThrow(/not found/);
  });
});
