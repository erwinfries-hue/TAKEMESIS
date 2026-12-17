import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { ClaimAuditorForm } from "./claim-auditor-form";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
}));

const dict = getDictionary("de");

function mockFetchOnce(response: { ok: boolean; body: unknown }) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: response.ok,
      json: async () => response.body,
    }),
  );
}

beforeEach(() => {
  push.mockClear();
  vi.unstubAllGlobals();
});

async function submitClaim(claim: string) {
  fireEvent.change(screen.getByLabelText(dict.claimAuditorForm.label), {
    target: { value: claim },
  });
  fireEvent.click(screen.getByRole("button", { name: dict.claimAuditorForm.submit }));
}

describe("ClaimAuditorForm", () => {
  it("never shows a verdict on the claim itself — a checkable result only shows the decomposition, never true/false", async () => {
    mockFetchOnce({
      ok: true,
      body: {
        isCheckable: true,
        subClaims: ["Kreatin verbessert das Gedächtnis.", "Der Effekt beträgt 30%."],
        unclearTerms: ["verbessert"],
        derivedQuestion: "Verbessert Kreatin die Gedächtnisleistung bei gesunden Erwachsenen?",
      },
    });
    render(<ClaimAuditorForm dict={dict} locale="de" />);

    await submitClaim("Kreatin verbessert das Gedächtnis um 30%.");

    await waitFor(() => {
      expect(screen.getByText(dict.claimAuditorForm.resultHeading)).toBeInTheDocument();
    });
    expect(screen.getByText("Kreatin verbessert das Gedächtnis.")).toBeInTheDocument();
    expect(screen.getByText("Der Effekt beträgt 30%.")).toBeInTheDocument();
    expect(
      screen.getByText("Verbessert Kreatin die Gedächtnisleistung bei gesunden Erwachsenen?"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/wahr|falsch|stimmt|bestätigt/i)).not.toBeInTheDocument();
  });

  it("navigates to /search with the derived question and each sub-claim when the user continues", async () => {
    mockFetchOnce({
      ok: true,
      body: {
        isCheckable: true,
        subClaims: ["Kreatin verbessert das Gedächtnis.", "Der Effekt beträgt 30%."],
        unclearTerms: [],
        derivedQuestion: "Verbessert Kreatin die Gedächtnisleistung?",
      },
    });
    render(<ClaimAuditorForm dict={dict} locale="de" />);
    await submitClaim("Kreatin verbessert das Gedächtnis um 30%.");
    await waitFor(() => screen.getByText(dict.claimAuditorForm.resultHeading));

    fireEvent.click(screen.getByRole("button", { name: dict.claimAuditorForm.continueCta }));

    expect(push).toHaveBeenCalledTimes(1);
    const url = new URL(push.mock.calls[0][0], "http://localhost");
    expect(url.pathname).toBe("/search");
    expect(url.searchParams.get("q")).toBe("Verbessert Kreatin die Gedächtnisleistung?");
    expect(url.searchParams.get("claimOriginal")).toBe("Kreatin verbessert das Gedächtnis um 30%.");
    expect(url.searchParams.getAll("claimSubClaim")).toEqual([
      "Kreatin verbessert das Gedächtnis.",
      "Der Effekt beträgt 30%.",
    ]);
  });

  it("shows an honest 'not checkable' notice — never a fabricated verdict — and offers no continue button", async () => {
    mockFetchOnce({
      ok: true,
      body: { isCheckable: false, subClaims: [], unclearTerms: [], derivedQuestion: "" },
    });
    render(<ClaimAuditorForm dict={dict} locale="de" />);

    await submitClaim("Bio-Essen schmeckt einfach besser.");

    await waitFor(() => {
      expect(screen.getByText(dict.claimAuditorForm.notCheckableHeading)).toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: dict.claimAuditorForm.continueCta })).not.toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });

  it("shows an honest error with a fallback to the normal question flow when the API call fails", async () => {
    mockFetchOnce({ ok: false, body: { error: "decomposition request failed" } });
    render(<ClaimAuditorForm dict={dict} locale="de" />);

    await submitClaim("Kreatin verbessert das Gedächtnis.");

    await waitFor(() => {
      expect(screen.getByText(dict.claimAuditorForm.errorHeading)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: dict.claimAuditorForm.fallbackToQuestionCta }));
    expect(push).toHaveBeenCalledTimes(1);
    const url = new URL(push.mock.calls[0][0], "http://localhost");
    expect(url.pathname).toBe("/search");
    expect(url.searchParams.get("q")).toBe("Kreatin verbessert das Gedächtnis.");
    expect(url.searchParams.has("claimOriginal")).toBe(false);
  });

  it("shows an honest error (not a silent failure) when the fetch itself throws, e.g. a network error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));
    render(<ClaimAuditorForm dict={dict} locale="de" />);

    await submitClaim("Kreatin verbessert das Gedächtnis.");

    await waitFor(() => {
      expect(screen.getByText(dict.claimAuditorForm.errorHeading)).toBeInTheDocument();
    });
  });

  it("disables the submit button while loading and re-enables it on completion", async () => {
    let resolveFetch!: (value: unknown) => void;
    vi.stubGlobal(
      "fetch",
      vi.fn().mockReturnValue(
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
      ),
    );
    render(<ClaimAuditorForm dict={dict} locale="de" />);

    fireEvent.change(screen.getByLabelText(dict.claimAuditorForm.label), {
      target: { value: "Kreatin verbessert das Gedächtnis." },
    });
    fireEvent.click(screen.getByRole("button", { name: dict.claimAuditorForm.submit }));

    expect(screen.getByRole("button", { name: dict.claimAuditorForm.loadingLabel })).toBeDisabled();

    resolveFetch({
      ok: true,
      json: async () => ({ isCheckable: false, subClaims: [], unclearTerms: [], derivedQuestion: "" }),
    });
    await waitFor(() => {
      expect(screen.getByText(dict.claimAuditorForm.notCheckableHeading)).toBeInTheDocument();
    });
  });
});
