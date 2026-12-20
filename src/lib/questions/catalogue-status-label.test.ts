import { describe, expect, it } from "vitest";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { catalogueStatusLabel } from "./catalogue-status-label";

const dict = getDictionary("de");

describe("catalogueStatusLabel", () => {
  it("uses the permitted phrasing for QUESTION_STRUCTURED", () => {
    expect(catalogueStatusLabel(dict, "QUESTION_STRUCTURED", null, "de")).toBe(
      "Wissenschaftlich präzisierte Fragestellung",
    );
  });

  it("uses the permitted phrasing for PREFLIGHTED", () => {
    expect(catalogueStatusLabel(dict, "PREFLIGHTED", null, "de")).toBe(
      "Vorab auf wissenschaftliche Bearbeitbarkeit geprüft",
    );
  });

  it("uses the permitted phrasing for EVIDENCE_READY", () => {
    expect(catalogueStatusLabel(dict, "EVIDENCE_READY", null, "de")).toBe("Relevante Studien identifiziert");
  });

  it("substitutes the real check date for REPORT_VERIFIED", () => {
    const label = catalogueStatusLabel(dict, "REPORT_VERIFIED", "2026-12-01T00:00:00.000Z", "de");
    expect(label).toContain("Report auf Quellenbasis geprüft und aktualisiert am");
    expect(label).not.toContain("{date}");
  });

  it("falls back to a neutral label for a status the public catalogue should not normally show", () => {
    expect(catalogueStatusLabel(dict, "REVIEW_REQUIRED", null, "de")).toBe("Wird derzeit geprüft");
    expect(catalogueStatusLabel(dict, "SUSPENDED", null, "de")).toBe("Wird derzeit geprüft");
    expect(catalogueStatusLabel(dict, "CANDIDATE", null, "de")).toBe("Wird derzeit geprüft");
  });

  it("never claims a check date it does not have", () => {
    const label = catalogueStatusLabel(dict, "REPORT_VERIFIED", null, "de");
    expect(label).toContain("—");
  });
});
