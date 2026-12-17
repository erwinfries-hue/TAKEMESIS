import { describe, expect, it, vi } from "vitest";

vi.mock("@sentry/nextjs", () => ({
  addBreadcrumb: () => {
    throw new Error("sentry down");
  },
}));

import { recordAiCallMetric, timeAiCall } from "./ai-call-metrics";

describe("recordAiCallMetric", () => {
  it("never throws, even if Sentry's breadcrumb call fails", () => {
    expect(() =>
      recordAiCallMetric({ call: "study_extraction", durationMs: 10, outcome: "success" }),
    ).not.toThrow();
  });
});

describe("timeAiCall", () => {
  it("returns the result and a non-negative duration on success", async () => {
    const { response, durationMs } = await timeAiCall("report_synthesis", async () => "ok");
    expect(response).toBe("ok");
    expect(durationMs).toBeGreaterThanOrEqual(0);
  });

  it("records an error metric and rethrows on failure, without swallowing the error", async () => {
    await expect(
      timeAiCall("claim_verification", async () => {
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
  });
});
