import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env/server", () => ({
  serverEnv: { ANTHROPIC_API_KEY: undefined, CLAIM_AUDITOR_ENABLED: false },
}));

import { handleClaimAuditRequest } from "./claim-decomposition-route-handler";

describe("handleClaimAuditRequest (Claim Auditor not configured)", () => {
  it("returns 503 without touching the request body", async () => {
    const request = new Request("http://localhost/api/claim-audit", { method: "POST" });
    const response = await handleClaimAuditRequest(request);
    expect(response.status).toBe(503);
  });
});
