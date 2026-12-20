import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env/server", () => ({
  serverEnv: {
    QUESTION_ENGINEERING_AI_ENABLED: true,
    AI_EXTRACTION_ENABLED: true,
    ANTHROPIC_API_KEY: "test-key",
    RATE_LIMIT_SECRET: "test-secret",
  },
}));

import { checkQuestionEngineering } from "./question-engineering-check";
import type { RateLimiter } from "@/lib/security/rate-limiter";

const CREATINE_QUESTION = {
  questionType: "intervention" as const,
  questionDe: "Hilft Kreatin beim Muskelaufbau?",
  questionEn: "Does creatine help with muscle building?",
  questionFr: "La créatine aide-t-elle à développer la masse musculaire ?",
  population: null,
  interventionOrExposure: "Creatine supplementation",
  comparator: null,
  outcome: "Muscle mass",
  context: null,
};

describe("checkQuestionEngineering", () => {
  it("returns ai_unavailable (fails open) without calling the AI module when the flag is off", async () => {
    vi.resetModules();
    vi.doMock("@/lib/env/server", () => ({
      serverEnv: {
        QUESTION_ENGINEERING_AI_ENABLED: false,
        AI_EXTRACTION_ENABLED: true,
        ANTHROPIC_API_KEY: "test-key",
        RATE_LIMIT_SECRET: "test-secret",
      },
    }));
    const { checkQuestionEngineering: checkWithFlagOff } = await import("./question-engineering-check");
    const engineerScientificQuestions = vi.fn();
    const result = await checkWithFlagOff("Macht Kreatin Muskeln?", "Ernährung & Supplements", {
      engineerScientificQuestions,
    });
    expect(result).toEqual({ structuredQuestions: null, source: "ai_unavailable" });
    expect(engineerScientificQuestions).not.toHaveBeenCalled();
    vi.doUnmock("@/lib/env/server");
  });

  it("calls the AI module and returns its structured questions", async () => {
    const engineerScientificQuestions = vi.fn().mockResolvedValue([CREATINE_QUESTION]);
    const result = await checkQuestionEngineering("Macht Kreatin Muskeln?", "Ernährung & Supplements", {
      engineerScientificQuestions,
    });
    expect(result).toEqual({ structuredQuestions: [CREATINE_QUESTION], source: "ai" });
    expect(engineerScientificQuestions).toHaveBeenCalledTimes(1);
  });

  it("fails open when the AI module returns null", async () => {
    const engineerScientificQuestions = vi.fn().mockResolvedValue(null);
    const result = await checkQuestionEngineering("Some phrasing", "Thema", { engineerScientificQuestions });
    expect(result).toEqual({ structuredQuestions: null, source: "ai_unavailable" });
  });

  it("fails open when the AI module throws", async () => {
    const engineerScientificQuestions = vi.fn().mockRejectedValue(new Error("network down"));
    const result = await checkQuestionEngineering("Some phrasing", "Thema", { engineerScientificQuestions });
    expect(result).toEqual({ structuredQuestions: null, source: "ai_unavailable" });
  });

  it("fails open when the job-level rate limit is exhausted, without calling the AI module", async () => {
    const engineerScientificQuestions = vi.fn();
    const rateLimiter: RateLimiter = { consume: vi.fn().mockResolvedValue({ allowed: false }) };
    const result = await checkQuestionEngineering("Some phrasing", "Thema", {
      engineerScientificQuestions,
      rateLimiter,
    });
    expect(result).toEqual({ structuredQuestions: null, source: "ai_rate_limited" });
    expect(engineerScientificQuestions).not.toHaveBeenCalled();
  });
});
