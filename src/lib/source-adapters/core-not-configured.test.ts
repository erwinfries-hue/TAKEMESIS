import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env/server", () => ({
  serverEnv: { CORE_BASE_URL: "https://api.core.ac.uk/v3", CORE_API_KEY: undefined },
}));

import { coreAdapter } from "./core";

describe("coreAdapter without a configured API key", () => {
  it("throws immediately, without ever calling fetch, instead of sending a doomed unauthenticated request", async () => {
    const fetchImpl = vi.fn();
    vi.stubGlobal("fetch", fetchImpl);

    await expect(coreAdapter.search({ query: "x" })).rejects.toMatchObject({
      source: "core",
      message: expect.stringContaining("CORE_API_KEY"),
    });
    expect(fetchImpl).not.toHaveBeenCalled();

    vi.unstubAllGlobals();
  });

  it("checkStatus reports not ok, the same as any other unavailable source", async () => {
    vi.stubGlobal("fetch", vi.fn());
    const status = await coreAdapter.checkStatus();
    expect(status.ok).toBe(false);
    expect(status.error).toContain("CORE_API_KEY");
    vi.unstubAllGlobals();
  });
});
