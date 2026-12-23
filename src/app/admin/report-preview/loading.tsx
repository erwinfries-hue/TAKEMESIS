import { TekmesisSpinner } from "@/components/brand/tekmesis-spinner";

/**
 * Next.js automatically wraps this route segment's page.tsx in a Suspense
 * boundary keyed to this file — shown while the server component's real
 * async work (the real search + real AI extraction/synthesis, when
 * configured) is in flight after clicking "Report generieren". Same
 * TEKMESIS-branded spinner and pattern as the public search page's own
 * loading.tsx — Erwin asked (2026-12-23) for a visible loading/done state
 * on this button, since a full report run can take a while and the plain
 * GET-form reload otherwise gives no feedback that anything is happening.
 */
export default function AdminReportPreviewLoading() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-24 text-center sm:px-10">
      <TekmesisSpinner size="md" />
      <p role="status" className="text-brand-navy-900 font-medium">
        Report wird generiert …
      </p>
      <p className="max-w-sm text-sm text-brand-neutral-600">
        Echte Suche und echte KI-Extraktion/Synthese laufen gerade. Das kann einen Moment dauern.
      </p>
    </main>
  );
}
