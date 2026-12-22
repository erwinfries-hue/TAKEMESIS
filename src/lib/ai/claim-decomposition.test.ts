import { describe, expect, it, vi } from "vitest";
import { decomposeClaim, type ClaimDecomposition } from "./claim-decomposition";
import type { AiMessagesClient } from "./study-extraction";

function fakeClient(result: ClaimDecomposition | null): AiMessagesClient {
  return {
    create: vi.fn().mockResolvedValue({
      content: result
        ? [{ type: "tool_use", id: "t1", name: "record_claim_decomposition", input: result }]
        : [{ type: "text", text: "no tool use" }],
    }),
  } as unknown as AiMessagesClient;
}

const CHECKABLE: ClaimDecomposition = {
  isCheckable: true,
  subClaims: ["Kreatin verbessert das Gedächtnis.", "Der Effekt beträgt 30%."],
  unclearTerms: ["verbessert"],
  derivedQuestion: "Verbessert Kreatin die Gedächtnisleistung bei gesunden Erwachsenen?",
};

describe("decomposeClaim", () => {
  it("returns null without calling the AI client for an empty claim", async () => {
    const client = fakeClient(CHECKABLE);
    const result = await decomposeClaim("   ", client);
    expect(result).toBeNull();
    expect(client.create).not.toHaveBeenCalled();
  });

  it("returns the decomposition from the tool-use block for a checkable claim", async () => {
    const client = fakeClient(CHECKABLE);
    const result = await decomposeClaim("Kreatin verbessert das Gedächtnis um 30%.", client);
    expect(result).toEqual(CHECKABLE);
  });

  it("returns isCheckable: false with empty subClaims/derivedQuestion for an unanswerable claim, never a fabricated verdict", async () => {
    const notCheckable: ClaimDecomposition = {
      isCheckable: false,
      subClaims: [],
      unclearTerms: [],
      derivedQuestion: "",
    };
    const client = fakeClient(notCheckable);
    const result = await decomposeClaim("Bio-Essen schmeckt einfach besser.", client);
    expect(result).toEqual(notCheckable);
  });

  it("returns null (never a fabricated judgment) when the AI call returns no tool-use block", async () => {
    const client = fakeClient(null);
    const result = await decomposeClaim("Kreatin verbessert das Gedächtnis.", client);
    expect(result).toBeNull();
  });

  it("returns null instead of rendering leaked tool-call syntax in a free-text field (regression: 2026-12-22 live PKG-1 test)", async () => {
    const leaked: ClaimDecomposition = {
      ...CHECKABLE,
      derivedQuestion: "Verbessert Kreatin die Gedächtnisleistung?</derivedQuestion> </invoke>",
    };
    const client = fakeClient(leaked);
    const result = await decomposeClaim("Kreatin verbessert das Gedächtnis.", client);
    expect(result).toBeNull();
  });

  it("returns null when the response doesn't match the expected shape", async () => {
    const client = {
      create: vi.fn().mockResolvedValue({
        content: [
          { type: "tool_use", id: "t1", name: "record_claim_decomposition", input: { wrong: "shape" } },
        ],
      }),
    } as unknown as AiMessagesClient;
    const result = await decomposeClaim("Kreatin verbessert das Gedächtnis.", client);
    expect(result).toBeNull();
  });

  it("propagates a rejected AI call rather than swallowing it silently", async () => {
    const client = {
      create: vi.fn().mockRejectedValue(new Error("network down")),
    } as unknown as AiMessagesClient;
    await expect(decomposeClaim("Kreatin verbessert das Gedächtnis.", client)).rejects.toThrow(
      "network down",
    );
  });

  it("returns null (not a truncated result) when the AI returns an excessive number of sub-claims — a malformed response must never silently become oversized query params on the client", async () => {
    const tooManySubClaims: ClaimDecomposition = {
      ...CHECKABLE,
      subClaims: Array.from({ length: 50 }, (_, i) => `Teilaussage ${i}`),
    };
    const client = fakeClient(tooManySubClaims);
    const result = await decomposeClaim("Kreatin verbessert das Gedächtnis.", client);
    expect(result).toBeNull();
  });

  it("returns null when a single sub-claim is implausibly long", async () => {
    const oversizedSubClaim: ClaimDecomposition = {
      ...CHECKABLE,
      subClaims: ["a".repeat(1000)],
    };
    const client = fakeClient(oversizedSubClaim);
    const result = await decomposeClaim("Kreatin verbessert das Gedächtnis.", client);
    expect(result).toBeNull();
  });
});
