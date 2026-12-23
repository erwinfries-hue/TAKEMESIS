import { describe, expect, it } from "vitest";
import { sanitizeCampaignParam } from "./campaign";

describe("sanitizeCampaignParam", () => {
  it("accepts a lowercase alphanumeric-hyphen code", () => {
    expect(sanitizeCampaignParam("forum-kreatin-a")).toBe("forum-kreatin-a");
  });

  it("returns null for undefined/null/empty", () => {
    expect(sanitizeCampaignParam(undefined)).toBeNull();
    expect(sanitizeCampaignParam(null)).toBeNull();
    expect(sanitizeCampaignParam("")).toBeNull();
  });

  it("takes the first value when given an array (repeated query param)", () => {
    expect(sanitizeCampaignParam(["linkedin-kaffee-a", "other"])).toBe("linkedin-kaffee-a");
  });

  it("rejects anything that isn't a short lowercase alnum-hyphen token", () => {
    expect(sanitizeCampaignParam("<script>alert(1)</script>")).toBeNull();
    expect(sanitizeCampaignParam("Has Uppercase")).toBeNull();
    expect(sanitizeCampaignParam("has_underscore")).toBeNull();
    expect(sanitizeCampaignParam("a".repeat(41))).toBeNull();
  });
});
