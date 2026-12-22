import { describe, expect, it } from "vitest";
import {
  adminOnlyTransitionsFrom,
  applyAdminTransition,
  applyCronTransition,
  approveForMarketing,
  approveScientifically,
  isAdminOnlyTransition,
  isCronSafeTransition,
} from "./status-transitions";
import { InMemoryCanonicalQuestionRepository } from "./in-memory-canonical-question-repository";
import type { CreateCanonicalQuestionInput } from "./types";

const BASE_INPUT: CreateCanonicalQuestionInput = {
  topicSlug: "ernaehrung-supplements",
  questionDe: "Hilft Kreatin beim Muskelaufbau?",
  questionEn: "Does creatine help with muscle building?",
  questionFr: "x",
  questionType: "intervention",
};

describe("isCronSafeTransition / isAdminOnlyTransition", () => {
  it("treats CANDIDATE -> QUESTION_STRUCTURED as cron-safe", () => {
    expect(isCronSafeTransition("CANDIDATE", "QUESTION_STRUCTURED")).toBe(true);
    expect(isAdminOnlyTransition("CANDIDATE", "QUESTION_STRUCTURED")).toBe(false);
  });

  it("treats REVIEW_REQUIRED -> anything as admin-only, never cron-safe", () => {
    for (const to of ["QUESTION_STRUCTURED", "PREFLIGHTED", "EVIDENCE_READY", "REPORT_VERIFIED", "SUSPENDED"] as const) {
      expect(isCronSafeTransition("REVIEW_REQUIRED", to)).toBe(false);
      expect(isAdminOnlyTransition("REVIEW_REQUIRED", to)).toBe(true);
    }
  });

  it("treats EVIDENCE_READY -> REPORT_VERIFIED as admin-only (Model B is never automatic)", () => {
    expect(isCronSafeTransition("EVIDENCE_READY", "REPORT_VERIFIED")).toBe(false);
    expect(isAdminOnlyTransition("EVIDENCE_READY", "REPORT_VERIFIED")).toBe(true);
  });

  it("treats SUSPENDED -> CANDIDATE as admin-only (no automatic reactivation)", () => {
    expect(isCronSafeTransition("SUSPENDED", "CANDIDATE")).toBe(false);
    expect(isAdminOnlyTransition("SUSPENDED", "CANDIDATE")).toBe(true);
  });

  it("recognizes an unlisted pair as neither", () => {
    expect(isCronSafeTransition("SUSPENDED", "REPORT_VERIFIED")).toBe(false);
    expect(isAdminOnlyTransition("SUSPENDED", "REPORT_VERIFIED")).toBe(false);
  });
});

describe("adminOnlyTransitionsFrom", () => {
  it("lists CANDIDATE as the only target for a SUSPENDED row (the admin-cockpit recovery path)", () => {
    expect(adminOnlyTransitionsFrom("SUSPENDED")).toEqual(["CANDIDATE"]);
  });

  it("lists all 5 admin-only targets for a REVIEW_REQUIRED row", () => {
    expect(adminOnlyTransitionsFrom("REVIEW_REQUIRED")).toEqual([
      "QUESTION_STRUCTURED",
      "PREFLIGHTED",
      "EVIDENCE_READY",
      "REPORT_VERIFIED",
      "SUSPENDED",
    ]);
  });

  it("lists REPORT_VERIFIED as the only admin-only target for EVIDENCE_READY", () => {
    expect(adminOnlyTransitionsFrom("EVIDENCE_READY")).toEqual(["REPORT_VERIFIED"]);
  });

  it("returns an empty list for a status with no admin-only transitions", () => {
    expect(adminOnlyTransitionsFrom("CANDIDATE")).toEqual([]);
    expect(adminOnlyTransitionsFrom("REPORT_VERIFIED")).toEqual([]);
  });
});

describe("applyCronTransition", () => {
  it("applies an allowed cron-safe transition", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const question = await repo.create(BASE_INPUT);
    const updated = await applyCronTransition(repo, question.id, "QUESTION_STRUCTURED", "engineered");
    expect(updated.status).toBe("QUESTION_STRUCTURED");
  });

  it("rejects an admin-only transition (REPORT_VERIFIED), even if called from a cron context", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const question = await repo.create(BASE_INPUT);
    await repo.transitionStatus(question.id, "QUESTION_STRUCTURED", "x");
    await repo.transitionStatus(question.id, "EVIDENCE_READY", "x");
    await expect(applyCronTransition(repo, question.id, "REPORT_VERIFIED", "auto-publish attempt")).rejects.toThrow(
      /not a cron-safe transition/,
    );
  });

  it("rejects reactivating a SUSPENDED candidate via a cron transition", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const question = await repo.create(BASE_INPUT);
    await repo.transitionStatus(question.id, "SUSPENDED", "x");
    await expect(applyCronTransition(repo, question.id, "CANDIDATE", "auto-reactivate attempt")).rejects.toThrow();
  });

  it("throws for an unknown id", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    await expect(applyCronTransition(repo, "nonexistent", "QUESTION_STRUCTURED", "x")).rejects.toThrow();
  });
});

describe("applyAdminTransition", () => {
  it("requires a non-empty actor", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const question = await repo.create(BASE_INPUT);
    await expect(
      applyAdminTransition(repo, question.id, "QUESTION_STRUCTURED", { actor: "" }, "x"),
    ).rejects.toThrow(/non-empty actor/);
  });

  it("resolves a REVIEW_REQUIRED row back to EVIDENCE_READY with an admin actor", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const question = await repo.create(BASE_INPUT);
    await repo.transitionStatus(question.id, "QUESTION_STRUCTURED", "x");
    await repo.transitionStatus(question.id, "EVIDENCE_READY", "x");
    await repo.transitionStatus(question.id, "REVIEW_REQUIRED", "new study found");

    const updated = await applyAdminTransition(repo, question.id, "EVIDENCE_READY", { actor: "erwin" }, "reviewed, still holds");
    expect(updated.status).toBe("EVIDENCE_READY");
    expect(updated.statusHistory.at(-1)?.reason).toContain("admin: erwin");
  });

  it("allows an admin to publish a Verified Report Asset (EVIDENCE_READY -> REPORT_VERIFIED)", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const question = await repo.create(BASE_INPUT);
    await repo.transitionStatus(question.id, "QUESTION_STRUCTURED", "x");
    await repo.transitionStatus(question.id, "EVIDENCE_READY", "x");

    const updated = await applyAdminTransition(repo, question.id, "REPORT_VERIFIED", { actor: "erwin" }, "selected for Model B");
    expect(updated.status).toBe("REPORT_VERIFIED");
  });

  it("rejects a transition that is not in either allowed graph", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const question = await repo.create(BASE_INPUT);
    await expect(
      applyAdminTransition(repo, question.id, "REPORT_VERIFIED", { actor: "erwin" }, "skip everything"),
    ).rejects.toThrow(/not an allowed transition/);
  });
});

describe("approveScientifically / approveForMarketing", () => {
  it("sets scientificApproved and its audit fields, independently of marketingApproved", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const question = await repo.create(BASE_INPUT);
    const updated = await approveScientifically(repo, question.id, { actor: "erwin" });
    expect(updated.scientificApproved).toBe(true);
    expect(updated.scientificApprovedBy).toBe("erwin");
    expect(updated.scientificApprovedAt).not.toBeNull();
    expect(updated.marketingApproved).toBe(false);
  });

  it("sets marketingApproved and its audit fields, independently of scientificApproved", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const question = await repo.create(BASE_INPUT);
    const updated = await approveForMarketing(repo, question.id, { actor: "erwin" });
    expect(updated.marketingApproved).toBe(true);
    expect(updated.marketingApprovedBy).toBe("erwin");
    expect(updated.scientificApproved).toBe(false);
  });

  it("both require a non-empty actor", async () => {
    const repo = new InMemoryCanonicalQuestionRepository();
    const question = await repo.create(BASE_INPUT);
    await expect(approveScientifically(repo, question.id, { actor: "  " })).rejects.toThrow(/non-empty actor/);
    await expect(approveForMarketing(repo, question.id, { actor: "  " })).rejects.toThrow(/non-empty actor/);
  });
});
