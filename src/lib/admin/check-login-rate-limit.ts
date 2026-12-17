import "server-only";
import { dailyWindowKey, hashRateLimitKey } from "@/lib/security/rate-limit-key";
import { getRateLimiter } from "@/lib/security/get-rate-limiter";
import type { RateLimiter } from "@/lib/security/rate-limiter";
import { ADMIN_LOGIN_DAILY_LIMIT } from "@/lib/security/limits";

export interface AdminLoginRateLimitResult {
  allowed: boolean;
}

/**
 * LAUNCH_V2_PLAN.md PKG-9 red-team finding: admin login had no rate limit
 * at all — the credential check itself is timing-safe, but nothing
 * bounded how many guesses a script could make against the shared
 * ADMIN_AUTH_SECRET. Same per-IP daily-window pattern as every other
 * rate-limited endpoint; fails open without RATE_LIMIT_SECRET.
 */
export async function checkAdminLoginRateLimit(
  rawIdentifier: string,
  rateLimiter: RateLimiter = getRateLimiter(),
): Promise<AdminLoginRateLimitResult> {
  const hashed = hashRateLimitKey(`admin-login:${rawIdentifier}`);
  if (!hashed) {
    return { allowed: true };
  }
  const result = await rateLimiter.consume(dailyWindowKey(hashed), ADMIN_LOGIN_DAILY_LIMIT);
  return { allowed: result.allowed };
}
