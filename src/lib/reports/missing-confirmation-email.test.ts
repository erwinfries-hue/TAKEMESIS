import { describe, expect, it } from "vitest";
import { isMissingConfirmationEmail } from "./missing-confirmation-email";
import type { Report } from "./types";

function makeReport(overrides: Partial<Report> = {}): Pick<
  Report,
  "status" | "email" | "confirmationEmailSentAt" | "updatedAt"
> {
  return {
    status: "ready",
    email: "user@example.com",
    confirmationEmailSentAt: null,
    updatedAt: new Date(0).toISOString(),
    ...overrides,
  };
}

describe("isMissingConfirmationEmail", () => {
  const now = new Date("2026-01-02T00:00:00.000Z");

  it("flags a ready report with an email that's still unconfirmed after the threshold", () => {
    const report = makeReport({
      updatedAt: new Date(now.getTime() - 27 * 60 * 60 * 1000).toISOString(),
    });
    expect(isMissingConfirmationEmail(report, now)).toBe(true);
  });

  it("does not flag a report still within the daily sweep's margin", () => {
    const report = makeReport({
      updatedAt: new Date(now.getTime() - 1 * 60 * 60 * 1000).toISOString(),
    });
    expect(isMissingConfirmationEmail(report, now)).toBe(false);
  });

  it("does not flag once confirmationEmailSentAt is set", () => {
    const report = makeReport({
      updatedAt: new Date(now.getTime() - 48 * 60 * 60 * 1000).toISOString(),
      confirmationEmailSentAt: new Date(now.getTime() - 40 * 60 * 60 * 1000).toISOString(),
    });
    expect(isMissingConfirmationEmail(report, now)).toBe(false);
  });

  it("does not flag a report with no email on file", () => {
    const report = makeReport({
      email: null,
      updatedAt: new Date(now.getTime() - 48 * 60 * 60 * 1000).toISOString(),
    });
    expect(isMissingConfirmationEmail(report, now)).toBe(false);
  });

  it("does not flag a report that isn't ready yet", () => {
    const report = makeReport({
      status: "processing",
      updatedAt: new Date(now.getTime() - 48 * 60 * 60 * 1000).toISOString(),
    });
    expect(isMissingConfirmationEmail(report, now)).toBe(false);
  });
});
