import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env/server", () => ({
  serverEnv: {
    ANTHROPIC_API_KEY: "test-key",
    CLAIM_AUDITOR_ENABLED: true,
    AI_MODEL: "test-model",
  },
}));

import { handleClaimAuditRequest } from "./claim-decomposition-route-handler";
import type { ClaimDecomposition } from "./claim-decomposition";

function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/claim-audit", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

const SAMPLE: ClaimDecomposition = {
  isCheckable: true,
  subClaims: ["Kreatin verbessert das Gedächtnis."],
  unclearTerms: ["verbessert"],
  derivedQuestion: "Verbessert Kreatin die Gedächtnisleistung?",
};

describe("handleClaimAuditRequest", () => {
  it("returns 400 for a malformed JSON body", async () => {
    const request = new Request("http://localhost/api/claim-audit", {
      method: "POST",
      body: "not json",
    });
    const response = await handleClaimAuditRequest(request);
    expect(response.status).toBe(400);
  });

  it("returns 400 when the body fails schema validation", async () => {
    const response = await handleClaimAuditRequest(jsonRequest({}));
    expect(response.status).toBe(400);
  });

  it("returns 400 when the claim exceeds the length cap", async () => {
    const response = await handleClaimAuditRequest(jsonRequest({ claim: "a".repeat(1000) }));
    expect(response.status).toBe(400);
  });

  it("returns the decomposition on success", async () => {
    const decomposeClaimFn = vi.fn().mockResolvedValue(SAMPLE);
    const response = await handleClaimAuditRequest(jsonRequest({ claim: "X" }), decomposeClaimFn);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(SAMPLE);
  });

  it("returns 502 when the AI call returns null", async () => {
    const decomposeClaimFn = vi.fn().mockResolvedValue(null);
    const response = await handleClaimAuditRequest(jsonRequest({ claim: "X" }), decomposeClaimFn);
    expect(response.status).toBe(502);
  });

  it("returns 502 when the AI call throws", async () => {
    const decomposeClaimFn = vi.fn().mockRejectedValue(new Error("network error"));
    const response = await handleClaimAuditRequest(jsonRequest({ claim: "X" }), decomposeClaimFn);
    expect(response.status).toBe(502);
  });
});
