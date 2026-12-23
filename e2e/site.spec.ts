import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const contentPages = [
  { path: "/topics", heading: "Themen entdecken" },
  { path: "/example-report", heading: "Beispiel-Report" },
  { path: "/methodology", heading: "Methodik" },
  { path: "/sources", heading: "Quellen & Datenbanken" },
  { path: "/privacy", heading: "Datenschutz" },
  { path: "/legal", heading: "Impressum & AGB" },
  { path: "/about", heading: "Über TEKMESIS" },
  { path: "/checkout/success", heading: "Danke für deine Zahlung" },
  { path: "/checkout/cancel", heading: "Zahlung abgebrochen" },
  // No SUPABASE_URL/SUPABASE_SERVICE_ROLE_KEY in the e2e webServer env
  // (playwright.config.ts), so this exercises the fail-soft "database
  // unreachable" branch (a graceful notice, not a 500) rather than the
  // "token genuinely doesn't exist" branch, which has its own heading.
  { path: "/report/some-random-token", heading: "Report nicht verfügbar" },
  { path: "/this-page-does-not-exist", heading: "Diese Seite konnten wir nicht finden" },
  // LAUNCH_V2_PLAN.md PKG-12. Locale-prefixed (unlike the legacy bare paths
  // above): /evidence never existed before path-based i18n, so it gets no
  // legacy redirect in middleware.ts — every internal link to it is
  // already locale-prefixed.
  { path: "/de/evidence", heading: "Evidence Library" },
  // First real entry, added 2026-12-19 (docs/LAUNCH_V2_READINESS.md).
  { path: "/de/evidence/kreatin-muskelaufbau", heading: "Hilft Kreatin beim Muskelaufbau?" },
  // 5 more real entries, added 2026-12-19 — one spot-checked here for
  // heading render + a11y; the others get their own content assertions
  // below rather than duplicating this loop for all six.
  { path: "/de/evidence/omega3-herzinfarkt", heading: "Senkt Omega-3 das Risiko für Herzinfarkt?" },
  // docs/EVIDENCE_QUESTION_ENGINE_PLAN.md P0.6. No SUPABASE_URL/
  // SUPABASE_SERVICE_ROLE_KEY in the e2e webServer env, same as the
  // report-token case above — exercises the fail-soft "no approved
  // questions" empty state, which is also the real, honest state until
  // the P0 pilot approves its first candidates.
  { path: "/de/questions", heading: "Fragenkatalog" },
];

for (const { path, heading } of contentPages) {
  test(`${path} renders its heading`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  });

  test(`${path} has no critical accessibility violations @a11y`, async ({ page }) => {
    await page.goto(path);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
}

test("an unknown URL returns a real 404 status with a branded not-found page", async ({
  page,
}) => {
  const response = await page.goto("/this-page-does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByText("Fehler 404")).toBeVisible();
  await page.getByRole("link", { name: "Zur Startseite" }).click();
  await expect(page).toHaveURL(/\/de$/);
});

test("an unknown evidence-check slug returns a real 404, not a fabricated page (LAUNCH_V2_PLAN.md PKG-12)", async ({
  page,
}) => {
  const response = await page.goto("/de/evidence/this-check-does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.getByText("Fehler 404")).toBeVisible();
});

test("the evidence library lists the real published check with its real verdict and sources, not fabricated content (LAUNCH_V2_PLAN.md PKG-12)", async ({
  page,
}) => {
  await page.goto("/de/evidence");
  const kreatinCard = page.getByRole("link", { name: /Hilft Kreatin beim Muskelaufbau\?/ });
  await expect(kreatinCard).toBeVisible();
  // Scoped to this one card: "Teilweise unterstützt" is no longer unique
  // on the index page once more than one entry shares a verdict (5 more
  // real entries added 2026-12-19).
  await expect(kreatinCard.getByText("Teilweise unterstützt")).toBeVisible();
  // A different real entry (added the same day) must show its own,
  // different verdict — proof the index renders each entry's real data,
  // not a copy-pasted placeholder.
  await expect(
    page.getByRole("link", { name: /Senkt Omega-3 das Risiko für Herzinfarkt\?/ }),
  ).toBeVisible();
  await expect(page.getByText("Widersprüchliche Ergebnisse")).toBeVisible();

  await page.goto("/de/evidence/kreatin-muskelaufbau");
  await expect(
    page.getByRole("link", { name: /Creatine Supplementation for Muscle Growth/ }),
  ).toHaveAttribute("href", "https://doi.org/10.3390/nu14061255");
  // The "get the full report" CTA sends the visitor straight into a search
  // prefilled with this exact question, not the bare homepage (red-team/UX
  // review, 2026-12-19) — a real missed-conversion bug otherwise. It also
  // carries the locale explicitly (Final-Launch-Audit L-05/BUG fix,
  // 2026-12-23) — see the next test for why that matters.
  await expect(page.getByRole("link", { name: "Eigene Frage stellen" })).toHaveAttribute(
    "href",
    "/search?q=Hilft%20Kreatin%20beim%20Muskelaufbau%3F&locale=de",
  );
});

test("the evidence check CTA keeps a first-time EN visitor in English on /search (Final-Launch-Audit L-05/BUG, 2026-12-23)", async ({
  browser,
}) => {
  // A fresh context with no cookies — simulates a visitor's very first
  // click in this browser (new tab, shared link, private window), before
  // middleware has ever set the tekmesis_locale cookie. Without the fix,
  // /search has no URL-derived locale signal in this situation and
  // silently falls back to German (the default) under an English
  // question — confirmed live against production before this fix.
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/en/evidence/johanniskraut-depression");
  const cta = page.getByRole("link", { name: "Ask your own question" });
  await expect(cta).toHaveAttribute(
    "href",
    "/search?q=Does%20St.%20John's%20Wort%20help%20with%20mild%20depression%3F&locale=en",
  );
  await cta.click();
  await expect(page).toHaveURL(/\/search\?/);
  // The page must render in English, not fall back to German.
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.getByText("Does St. John's Wort help with mild depression?"),
  ).toBeVisible();
  await context.close();
});

test("the evidence library has correct hreflang alternates for all three locales", async ({ page }) => {
  await page.goto("/de/evidence");
  await expect(page.locator('link[rel="alternate"][hreflang="de"]')).toHaveAttribute(
    "href",
    /\/de\/evidence$/,
  );
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
    "href",
    /\/en\/evidence$/,
  );
  await expect(page.locator('link[rel="alternate"][hreflang="fr"]')).toHaveAttribute(
    "href",
    /\/fr\/evidence$/,
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/de\/evidence$/);
});

test("main navigation links reach every content page", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Hauptnavigation" });
  await expect(nav.getByRole("link", { name: "Themen" })).toHaveAttribute("href", "/de/topics");
  await expect(nav.getByRole("link", { name: "Methodik" })).toHaveAttribute(
    "href",
    "/de/methodology",
  );
  // Added 2026-12-19 alongside the Evidence Library's first real entry —
  // previously reachable only via a direct URL or the sitemap, not from
  // main navigation.
  await expect(nav.getByRole("link", { name: "Evidence Library" })).toHaveAttribute(
    "href",
    "/de/evidence",
  );
});

test("topics page shows the elevated-risk badge for Gesundheit & Prävention", async ({
  page,
}) => {
  await page.goto("/topics");
  const section = page.locator("#gesundheit-praevention");
  await expect(section.getByText("Hochrisiko-Unterthemen eingeschränkt")).toBeVisible();
});

test("clicking an example-question chip prefills the own-question form", async ({ page }) => {
  await page.goto("/topics");
  const chip = page
    .locator("#lernen-bildung")
    .getByRole("link", { name: "Welche Lernmethode verbessert den Lernerfolg?" });
  await chip.click();
  await expect(page.getByLabel("Deine Frage")).toHaveValue(
    "Welche Lernmethode verbessert den Lernerfolg?",
  );
});

// Regression coverage (reported 2026-12-20) across all three locales — the
// fix itself (QuestionModeSelector resetting on a new ?q=) is locale-
// agnostic, but this also confirms the localized tab labels and example
// question text actually render and wire up correctly on each of
// /de/topics, /en/topics, /fr/topics, not just the default locale.
const chipTabSwitchCases = [
  {
    path: "/de/topics",
    templateTab: "Frage per Formular bauen",
    measureLabel: "Massnahme oder Mittel",
    ownQuestionTab: "Eigene Frage stellen",
    ownQuestionLabel: "Deine Frage",
    exampleQuestion: "Welche Effekte hat Intervallfasten?",
  },
  {
    path: "/en/topics",
    templateTab: "Build a question from a form",
    measureLabel: "Measure or intervention",
    ownQuestionTab: "Ask your own question",
    ownQuestionLabel: "Your question",
    exampleQuestion: "What effects does intermittent fasting have?",
  },
  {
    path: "/fr/topics",
    templateTab: "Construire une question via un formulaire",
    measureLabel: "Mesure ou intervention",
    ownQuestionTab: "Poser sa propre question",
    ownQuestionLabel: "Ta question",
    exampleQuestion: "Quels sont les effets du jeûne intermittent ?",
  },
];

for (const { path, templateTab, measureLabel, ownQuestionTab, ownQuestionLabel, exampleQuestion } of chipTabSwitchCases) {
  test(`${path}: clicking an example-question chip switches back to the own-question tab even if the templated-form tab was active`, async ({
    page,
  }) => {
    await page.goto(path);
    await page.getByRole("tab", { name: templateTab }).click();
    await expect(page.getByLabel(measureLabel)).toBeVisible();

    const chip = page.locator("#ernaehrung-supplements").getByRole("link", { name: exampleQuestion });
    await chip.click();

    await expect(page.getByRole("tab", { name: ownQuestionTab })).toHaveAttribute("aria-selected", "true");
    // getByRole("textbox", ...) rather than getByLabel: in English, "Your
    // question" is also a substring of the voice-dictation button's own
    // accessible name ("Dictate your question by voice"), so getByLabel's
    // substring matching resolves to both and fails strict mode.
    await expect(page.getByRole("textbox", { name: ownQuestionLabel })).toHaveValue(exampleQuestion);
  });
}

test("templated question form assembles a question from two keyword fields and submits it to /search", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("tab", { name: "Frage per Formular bauen" }).click();
  await page.getByLabel("Massnahme oder Mittel").fill("regelmässige Bewegung");
  await page.getByLabel("Wirkung oder Ziel").fill("das allgemeine Erkrankungsrisiko");
  await expect(
    page.getByText("Welchen Effekt hat regelmässige Bewegung auf das allgemeine Erkrankungsrisiko?"),
  ).toBeVisible();

  await page.getByRole("button", { name: "Frage einordnen" }).click();
  await expect(page).toHaveURL(
    /\/search\?q=.*Welchen(%20|\+)Effekt.*regelm/,
  );
});

test("example-report preview renders all 9 premium report sections with real, DOI-backed sources", async ({
  page,
}) => {
  await page.goto("/example-report");

  // Real-data switch, 2026-12-20: the demo used to show fictional
  // "Platzhalter Autor:in" studies; it now shows the same curated, real
  // sources as the "kreatin-muskelaufbau" Evidence Library entry. The same
  // citation legitimately appears in several sections (comparison, profiles,
  // sources), so .first() rather than asserting a single match.
  await expect(
    page
      .getByText(
        "Creatine Supplementation for Muscle Growth: A Scoping Review of Randomized Clinical Trials from 2012 to 2021",
      )
      .first(),
  ).toBeVisible();
  await expect(page.getByText("Nutrients").first()).toBeVisible();

  for (const heading of [
    "Ergebnis auf einen Blick",
    "Evidenz-Profil",
    "Evidenz dafür und dagegen",
    "Warum widersprechen sich die Ergebnisse?",
    "Praktische Einordnung",
    "Wissenschaftliche Details",
    "Frage, Umfang & Methode",
    "Evidenzlandschaft",
    "Studienvergleich",
    "Detaillierte Studienprofile",
    "Integrierte Synthese",
    "Evidenzsicherheit",
    "Offene Fragen & Quellen",
  ]) {
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  }

  // AI-dependent sections must say so, never show fabricated content.
  await expect(page.getByText("Noch nicht verfügbar").first()).toBeVisible();

  await expect(page.getByRole("button", { name: "Als PDF speichern / drucken" })).toBeVisible();
});

// LAUNCH_V2_PLAN.md PKG-3 acceptance criterion: no horizontal scrollbar at
// the directive's 4 required breakpoints on the report's new structure.
const REPORT_BREAKPOINTS = [
  { name: "mobile 375px", width: 375, height: 800 },
  { name: "mobile 390px", width: 390, height: 844 },
  { name: "tablet 768px", width: 768, height: 1024 },
  { name: "desktop 1440px", width: 1440, height: 900 },
];

for (const { name, width, height } of REPORT_BREAKPOINTS) {
  test(`example-report has no horizontal overflow at ${name}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/example-report");
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  });
}
