import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env/server", () => ({
  serverEnv: { RATE_LIMIT_SECRET: "test-secret" },
}));

import { checkAdminLoginRateLimit } from "./check-login-rate-limit";
import type { RateLimiter } from "@/lib/security/rate-limiter";
import { ADMIN_LOGIN_DAILY_LIMIT } from "@/lib/security/limits";

describe("checkAdminLoginRateLimit", () => {
  it("is allowed while under the daily limit", async () => {
    const rateLimiter: RateLimiter = { consume: vi.fn().mockResolvedValue({ allowed: true, remaining: 5 }) };
    const result = await checkAdminLoginRateLimit("1.2.3.4", rateLimiter);
    expect(result.allowed).toBe(true);
  });

  it("is not allowed once the daily limit is exhausted", async () => {
    const rateLimiter: RateLimiter = { consume: vi.fn().mockResolvedValue({ allowed: false, remaining: 0 }) };
    const result = await checkAdminLoginRateLimit("1.2.3.4", rateLimiter);
    expect(result.allowed).toBe(false);
  });

  it("consumes against the configured daily limit", async () => {
    const rateLimiter: RateLimiter = { consume: vi.fn().mockResolvedValue({ allowed: true, remaining: 5 }) };
    await checkAdminLoginRateLimit("1.2.3.4", rateLimiter);
    expect(rateLimiter.consume).toHaveBeenCalledWith(expect.any(String), ADMIN_LOGIN_DAILY_LIMIT);
  });
});

describe("checkAdminLoginRateLimit — RATE_LIMIT_SECRET not configured", () => {
  it("fails open (allowed) without ever calling the rate limiter", async () => {
    vi.resetModules();
    vi.doMock("@/lib/env/server", () => ({ serverEnv: {} }));
    const { checkAdminLoginRateLimit: checkWithoutSecret } = await import("./check-login-rate-limit");
    const rateLimiter: RateLimiter = { consume: vi.fn() };
    const result = await checkWithoutSecret("1.2.3.4", rateLimiter);
    expect(result.allowed).toBe(true);
    expect(rateLimiter.consume).not.toHaveBeenCalled();
    vi.doUnmock("@/lib/env/server");
  });
});
