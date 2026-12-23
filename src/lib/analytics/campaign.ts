/**
 * Validates a `?w=` marketing-link code (go-to-market test sprint,
 * 2026-12-23 — see ablage/vermarktung/test-sprint-konzept.md in
 * tekmesis-agenten) before it's allowed anywhere near analytics metadata
 * or a database column: an arbitrary query-string value must never reach
 * either unchecked. Matches the codes already in use on drafted posts
 * (e.g. "forum-kreatin-a", "linkedin-kaffee-a").
 */
const CAMPAIGN_PATTERN = /^[a-z0-9-]{1,40}$/;

export function sanitizeCampaignParam(value: string | string[] | undefined | null): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !CAMPAIGN_PATTERN.test(raw)) {
    return null;
  }
  return raw;
}
