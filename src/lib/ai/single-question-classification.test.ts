import { describe, expect, it, vi } from "vitest";
import { classifySingleQuestion } from "./single-question-classification";
import type { AiMessagesClient } from "./study-extraction";

function fakeClient(
  input:
    | { isSingleQuestion: true }
    | { isSingleQuestion: false; bundledQuestions?: string[] }
    | "no-tool-use"
    | "malformed",
): AiMessagesClient {
  if (input === "no-tool-use") {
    return {
      create: vi.fn().mockResolvedValue({ content: [{ type: "text", text: "no tool use" }] }),
    } as unknown as AiMessagesClient;
  }
  if (input === "malformed") {
    return {
      create: vi.fn().mockResolvedValue({
        content: [{ type: "tool_use", id: "t1", name: "classify_single_question", input: {} }],
      }),
    } as unknown as AiMessagesClient;
  }
  return {
    create: vi.fn().mockResolvedValue({
      content: [{ type: "tool_use", id: "t1", name: "classify_single_question", input }],
    }),
  } as unknown as AiMessagesClient;
}

describe("classifySingleQuestion", () => {
  it("returns isSingleQuestion true with no bundledQuestions for a coherent question", async () => {
    const client = fakeClient({ isSingleQuestion: true });
    const result = await classifySingleQuestion(
      "Hilft Vitamin D gegen Erkältungen und Grippe?",
      "de",
      client,
    );
    expect(result).toEqual({ isSingleQuestion: true, bundledQuestions: null });
  });

  it("returns the bundled questions when the model finds independent topics", async () => {
    const client = fakeClient({
      isSingleQuestion: false,
      bundledQuestions: [
        "Hilft Kreatin beim Muskelaufbau?",
        "Schadet Alkohol der Leber?",
      ],
    });
    const result = await classifySingleQuestion(
      "Hilft Kreatin beim Muskelaufbau und schadet Alkohol der Leber?",
      "de",
      client,
    );
    expect(result).toEqual({
      isSingleQuestion: false,
      bundledQuestions: ["Hilft Kreatin beim Muskelaufbau?", "Schadet Alkohol der Leber?"],
    });
  });

  it("truncates bundledQuestions beyond the defensive cap", async () => {
    const client = fakeClient({
      isSingleQuestion: false,
      bundledQuestions: ["Q1?", "Q2?", "Q3?", "Q4?", "Q5?", "Q6?", "Q7?"],
    });
    const result = await classifySingleQuestion("Q1? Q2? Q3? Q4? Q5? Q6? Q7?", "de", client);
    expect(result?.bundledQuestions).toHaveLength(5);
  });

  it("treats isSingleQuestion:false with fewer than 2 actual bundled questions as untrustworthy (returns null)", async () => {
    const client = fakeClient({ isSingleQuestion: false, bundledQuestions: ["Only one?"] });
    const result = await classifySingleQuestion("Some question", "de", client);
    expect(result).toBeNull();
  });

  it("returns null when the response has no tool_use block", async () => {
    const client = fakeClient("no-tool-use");
    const result = await classifySingleQuestion("Some question", "en", client);
    expect(result).toBeNull();
  });

  it("returns null instead of a malformed result when the model omits the required field", async () => {
    const client = fakeClient("malformed");
    const result = await classifySingleQuestion("Some question", "en", client);
    expect(result).toBeNull();
  });
});
