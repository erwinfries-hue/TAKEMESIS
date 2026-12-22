import { notFound } from "next/navigation";
import { locales, isLocale } from "@/lib/i18n/config";

/**
 * Prepared for static generation of the 3 locale shells, but NOT yet
 * sufficient on its own (2026-12-22, load-time investigation): the shared
 * root layout (src/app/layout.tsx) calls getLocale(), which reads
 * headers()/cookies() unconditionally — since root layout wraps every
 * route in the app, including [locale]/*, that one call forces full
 * per-request dynamic rendering everywhere, overriding this and every
 * per-page fix below it. Confirmed empirically: even a bare test page
 * under [locale] with its own generateStaticParams and no other imports
 * stayed dynamic. A real fix needs root layout split into route groups
 * (a locale-aware root layout for [locale]/* vs. the current cookie-
 * fallback one for search/checkout/report/admin) — a materially larger
 * change, not done here without discussing the trade-offs first. Left in
 * place as correct, harmless groundwork for when that happens.
 */
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

/**
 * Pass-through layout — the root layout (src/app/layout.tsx) already owns
 * <html>/<body>; this only exists to reject an invalid locale segment
 * (e.g. /xx/topics) with a real 404 instead of silently rendering default
 * content at every arbitrary prefix, which would otherwise create
 * unbounded duplicate-content URLs.
 */
export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }

  return children;
}
