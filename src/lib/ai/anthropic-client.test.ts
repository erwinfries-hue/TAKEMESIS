import { describe, expect, it, vi, beforeEach } from "vitest";

const AnthropicConstructor = vi.fn();

vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    constructor(options: unknown) {
      AnthropicConstructor(options);
    }
  },
}));

vi.mock("@/lib/env/server", () => ({
  serverEnv: {
    ANTHROPIC_API_KEY: "test-key",
    AI_TIMEOUT_MS: 12345,
    AI_MAX_RETRIES: 3,
  },
}));

describe("getAnthropicClient", () => {
  beforeEach(() => {
    vi.resetModules();
    AnthropicConstructor.mockClear();
  });

  it("passes AI_TIMEOUT_MS/AI_MAX_RETRIES through to the SDK client (LAUNCH_V2_PLAN.md PKG-7 — these were previously defined but never wired in)", async () => {
    const { getAnthropicClient } = await import("./anthropic-client");
    getAnthropicClient();
    expect(AnthropicConstructor).toHaveBeenCalledWith(
      expect.objectContaining({ apiKey: "test-key", timeout: 12345, maxRetries: 3 }),
    );
  });
});
