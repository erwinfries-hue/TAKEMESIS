import { getLocale } from "@/lib/i18n/locale";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { TekmesisSpinner } from "./tekmesis-spinner";

/**
 * Generic full-page loading state for route segments whose page.tsx does
 * real, potentially slow async work (AI enrichment, a DB lookup) — Next.js
 * wraps the segment's page.tsx in a Suspense boundary keyed to this file
 * automatically. Kept deliberately generic/reusable rather than copying the
 * same markup into every loading.tsx (the more specific search/loading.tsx
 * keeps its own copy, since it names what's actually happening).
 */
export async function PageLoading() {
  const locale = await getLocale();
  const dict = getDictionary(locale);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-24 text-center sm:px-10">
      <TekmesisSpinner size="md" />
      <p role="status" className="text-brand-navy-900 font-medium">
        {dict.pageLoading.heading}
      </p>
    </main>
  );
}
