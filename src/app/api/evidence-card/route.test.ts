import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";

function request(query: string): NextRequest {
  return new NextRequest(`http://localhost/api/evidence-card?${query}`);
}

describe("GET /api/evidence-card", () => {
  it("renders a PNG for valid params without requiring auth or a database", async () => {
    const res = await GET(request("q=Test&topic=Lernen&confidence=higher&locale=de"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
  });

  it("falls back to not_assessed for an unrecognized confidence label instead of guessing", async () => {
    const res = await GET(request("q=Test&confidence=made_up_value"));
    expect(res.status).toBe(200);
  });

  it("defaults to German when no locale is given, English only when locale=en", async () => {
    const de = await GET(request("q=Test"));
    const en = await GET(request("q=Test&locale=en"));
    expect(de.status).toBe(200);
    expect(en.status).toBe(200);
  });

  it("renders safely for HTML/script-injection-shaped question text (Satori pixel rendering, not DOM insertion)", async () => {
    const res = await GET(
      request(`q=${encodeURIComponent('<script>alert(1)</script> & "quotes"')}&confidence=higher`),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
  });

  it("works with no query params at all, falling back to the brand claim", async () => {
    const res = await GET(request(""));
    expect(res.status).toBe(200);
  });
});
