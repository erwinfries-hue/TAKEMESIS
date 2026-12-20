import { describe, expect, it, vi } from "vitest";
import { engineerScientificQuestions, type StructuredQuestionCandidate } from "./question-engineering";
import type { AiMessagesClient } from "./study-extraction";

type RawInput = { structuredQuestions: Partial<StructuredQuestionCandidate>[] };

function fakeClient(input: RawInput | "no-tool-use" | "malformed"): AiMessagesClient {
  if (input === "no-tool-use") {
    return {
      create: vi.fn().mockResolvedValue({ content: [{ type: "text", text: "no tool use" }] }),
    } as unknown as AiMessagesClient;
  }
  if (input === "malformed") {
    return {
      create: vi.fn().mockResolvedValue({
        content: [{ type: "tool_use", id: "t1", name: "engineer_scientific_questions", input: {} }],
      }),
    } as unknown as AiMessagesClient;
  }
  return {
    create: vi.fn().mockResolvedValue({
      content: [{ type: "tool_use", id: "t1", name: "engineer_scientific_questions", input }],
    }),
  } as unknown as AiMessagesClient;
}

const CREATINE_QUESTION = {
  questionType: "intervention" as const,
  questionDe: "Hilft Kreatin beim Muskelaufbau?",
  questionEn: "Does creatine help with muscle building?",
  questionFr: "La créatine aide-t-elle à développer la masse musculaire ?",
  population: "Healthy adults",
  interventionOrExposure: "Creatine supplementation",
  comparator: "Placebo",
  outcome: "Lean muscle mass",
};

describe("engineerScientificQuestions", () => {
  it("returns a single structured question for an already well-scoped market phrasing", async () => {
    const client = fakeClient({ structuredQuestions: [CREATINE_QUESTION] });
    const result = await engineerScientificQuestions("Macht Kreatin Muskeln?", "Ernährung & Supplements", client);

    expect(result).toHaveLength(1);
    expect(result?.[0]).toMatchObject({
      questionType: "intervention",
      questionEn: "Does creatine help with muscle building?",
      population: "Healthy adults",
    });
  });

  it("returns several structured questions when the model splits an over-broad market phrasing", async () => {
    const client = fakeClient({
      structuredQuestions: [
        { ...CREATINE_QUESTION, outcome: "Attention" },
        { ...CREATINE_QUESTION, questionType: "association", outcome: "Sleep quality" },
      ],
    });
    const result = await engineerScientificQuestions("Hilft Koffein beim Lernen?", "Lernen & Bildung", client);
    expect(result).toHaveLength(2);
  });

  it("normalizes missing optional fields to null rather than undefined", async () => {
    const client = fakeClient({
      structuredQuestions: [
        {
          questionType: "association",
          questionDe: "Frage?",
          questionEn: "Question?",
          questionFr: "Question ?",
        },
      ],
    });
    const result = await engineerScientificQuestions("Frage?", "Thema", client);
    expect(result?.[0]).toMatchObject({
      population: null,
      interventionOrExposure: null,
      comparator: null,
      outcome: null,
      context: null,
    });
  });

  it("truncates beyond the defensive cap of 5 structured questions", async () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ ...CREATINE_QUESTION, questionEn: `Question ${i}?` }));
    const client = fakeClient({ structuredQuestions: many });
    const result = await engineerScientificQuestions("Broad phrasing", "Thema", client);
    expect(result).toHaveLength(5);
  });

  it("returns null when the model returns an empty list", async () => {
    const client = fakeClient({ structuredQuestions: [] });
    const result = await engineerScientificQuestions("Unanswerable gibberish", "Thema", client);
    expect(result).toBeNull();
  });

  it("returns null when the response has no tool_use block", async () => {
    const client = fakeClient("no-tool-use");
    const result = await engineerScientificQuestions("Some phrasing", "Thema", client);
    expect(result).toBeNull();
  });

  it("returns null instead of a malformed result when the model omits required fields", async () => {
    const client = fakeClient("malformed");
    const result = await engineerScientificQuestions("Some phrasing", "Thema", client);
    expect(result).toBeNull();
  });
});
