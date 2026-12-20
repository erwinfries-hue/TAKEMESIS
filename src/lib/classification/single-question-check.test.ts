import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env/server", () => ({
  serverEnv: {
    SINGLE_QUESTION_CHECK_ENABLED: true,
    AI_EXTRACTION_ENABLED: true,
    ANTHROPIC_API_KEY: "test-key",
    RATE_LIMIT_SECRET: "test-secret",
  },
}));

import { checkSingleQuestion } from "./single-question-check";
import type { RateLimiter } from "@/lib/security/rate-limiter";

const TEST_IP = "203.0.113.1";

describe("checkSingleQuestion", () => {
  it("returns ai_unavailable (fails open) without calling the classifier when the flag is off", async () => {
    vi.resetModules();
    vi.doMock("@/lib/env/server", () => ({
      serverEnv: {
        SINGLE_QUESTION_CHECK_ENABLED: false,
        AI_EXTRACTION_ENABLED: true,
        ANTHROPIC_API_KEY: "test-key",
        RATE_LIMIT_SECRET: "test-secret",
      },
    }));
    const { checkSingleQuestion: checkWithFlagOff } = await import("./single-question-check");
    const classifySingleQuestion = vi.fn();
    const result = await checkWithFlagOff("Any question", "de", TEST_IP, { classifySingleQuestion });
    expect(result).toEqual({ isSingleQuestion: true, bundledQuestions: null, source: "ai_unavailable" });
    expect(classifySingleQuestion).not.toHaveBeenCalled();
    vi.doUnmock("@/lib/env/server");
  });

  it("calls the AI classifier and returns a single-question verdict", async () => {
    const classifySingleQuestion = vi
      .fn()
      .mockResolvedValue({ isSingleQuestion: true, bundledQuestions: null });
    const result = await checkSingleQuestion(
      "Hilft Vitamin D gegen Erkältungen und Grippe?",
      "de",
      TEST_IP,
      { classifySingleQuestion },
    );
    expect(result).toEqual({ isSingleQuestion: true, bundledQuestions: null, source: "ai" });
    expect(classifySingleQuestion).toHaveBeenCalledTimes(1);
  });

  it("calls the AI classifier and returns a bundled-questions verdict", async () => {
    const classifySingleQuestion = vi.fn().mockResolvedValue({
      isSingleQuestion: false,
      bundledQuestions: ["Hilft Kreatin beim Muskelaufbau?", "Schadet Alkohol der Leber?"],
    });
    const result = await checkSingleQuestion(
      "Hilft Kreatin beim Muskelaufbau und schadet Alkohol der Leber?",
      "de",
      TEST_IP,
      { classifySingleQuestion },
    );
    expect(result).toEqual({
      isSingleQuestion: false,
      bundledQuestions: ["Hilft Kreatin beim Muskelaufbau?", "Schadet Alkohol der Leber?"],
      source: "ai",
    });
  });

  it("fails open when the AI classifier returns null", async () => {
    const classifySingleQuestion = vi.fn().mockResolvedValue(null);
    const result = await checkSingleQuestion("Some question", "de", TEST_IP, {
      classifySingleQuestion,
    });
    expect(result).toEqual({ isSingleQuestion: true, bundledQuestions: null, source: "ai_unavailable" });
  });

  it("fails open when the AI classifier throws", async () => {
    const classifySingleQuestion = vi.fn().mockRejectedValue(new Error("network down"));
    const result = await checkSingleQuestion("Some question", "de", TEST_IP, {
      classifySingleQuestion,
    });
    expect(result).toEqual({ isSingleQuestion: true, bundledQuestions: null, source: "ai_unavailable" });
  });

  it("fails open when the rate limit is exhausted, without calling the classifier", async () => {
    const classifySingleQuestion = vi.fn();
    const rateLimiter: RateLimiter = { consume: vi.fn().mockResolvedValue({ allowed: false }) };
    const result = await checkSingleQuestion("Some question", "de", TEST_IP, {
      classifySingleQuestion,
      rateLimiter,
    });
    expect(result).toEqual({ isSingleQuestion: true, bundledQuestions: null, source: "ai_rate_limited" });
    expect(classifySingleQuestion).not.toHaveBeenCalled();
  });
});
