import type { Metadata } from "next";
import Link from "next/link";
import { requireAdminSession } from "@/lib/admin/require-admin-session";
import { describeUnknownError } from "@/lib/errors/describe-unknown-error";
import { SupabaseCanonicalQuestionRepository } from "@/lib/questions/supabase-canonical-question-repository";
import type { CanonicalQuestion, CanonicalQuestionStatus } from "@/lib/questions/types";
import { CANONICAL_QUESTION_STATUSES, QUESTION_TYPES } from "@/lib/questions/types";
import { topics } from "@/content/topics";
import { adminOnlyTransitionsFrom } from "@/lib/questions/status-transitions";
import {
  approveMarketingAction,
  approveScientificAction,
  createCandidateAction,
  runPreflightAction,
  transitionCandidateAction,
} from "./actions";

export const metadata: Metadata = {
  title: "Admin — Fragenkatalog-Kandidaten — TEKMESIS",
  robots: { index: false, follow: false },
};

const STATUS_LABEL: Record<CanonicalQuestionStatus, string> = {
  CANDIDATE: "Kandidat",
  QUESTION_STRUCTURED: "Strukturiert",
  PREFLIGHTED: "Vorgeprüft",
  EVIDENCE_READY: "Evidenz bereit",
  REPORT_VERIFIED: "Report verifiziert",
  REVIEW_REQUIRED: "Review nötig",
  SUSPENDED: "Gesperrt",
};

export default async function AdminQuestionsPage({
  searchParams,
}: {
  searchParams: Promise<{ duplicatesOf?: string; duplicateIds?: string }>;
}) {
  const adminEmail = await requireAdminSession();
  const { duplicatesOf, duplicateIds } = await searchParams;

  let questions: CanonicalQuestion[] = [];
  let dbError: string | null = null;
  try {
    const repository = new SupabaseCanonicalQuestionRepository();
    const perStatus = await Promise.all(CANONICAL_QUESTION_STATUSES.map((status) => repository.listByStatus(status)));
    questions = perStatus.flat().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (error) {
    console.error("Admin questions: failed to load canonical_questions from Supabase", error);
    dbError = describeUnknownError(error);
  }

  const newlyCreated = duplicatesOf ? questions.find((q) => q.id === duplicatesOf) : undefined;
  const likelyDuplicateQuestions = duplicateIds
    ? duplicateIds
        .split(",")
        .map((id) => questions.find((q) => q.id === id))
        .filter((q): q is CanonicalQuestion => q !== undefined)
    : [];

  return (
    <main className="flex flex-1 flex-col gap-8 px-6 py-12 sm:px-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-brand-navy-900">Fragenkatalog-Kandidaten</h1>
        <div className="flex items-center gap-4 text-sm">
          <span className="text-brand-neutral-600">{adminEmail}</span>
          <Link href="/admin" className="text-brand-teal-700 hover:underline">
            Zurück zur Übersicht
          </Link>
        </div>
      </div>

      <p className="max-w-2xl text-sm text-brand-neutral-600">
        docs/EVIDENCE_QUESTION_ENGINE_PLAN.md P0.8. Solange kein Anthropic-Key für die
        automatisierte Fragestrukturierung (Komponente B) verfügbar ist, werden Kandidaten hier
        von Hand angelegt — das ist keine KI-generierte Frage, sondern die manuelle Variante
        derselben wissenschaftlichen Strukturierung. &quot;Preflight starten&quot; führt die echte
        Such-/Eignungsprüfung aus (Stufe 1+2, reuse der bestehenden Pipeline). Freigaben sind
        strikt getrennt (Auftrag F1) und niemals automatisch.
      </p>

      {dbError && (
        <div
          role="alert"
          className="rounded-lg border border-brand-warning-500 bg-brand-warning-100 p-4 text-sm text-brand-warning-600"
        >
          Datenbank nicht verbunden ({dbError}).
        </div>
      )}

      {likelyDuplicateQuestions.length > 0 && (
        <div
          role="alert"
          className="rounded-lg border border-brand-warning-500 bg-brand-warning-100 p-4 text-sm text-brand-warning-600"
        >
          <p className="font-medium">
            {newlyCreated ? `"${newlyCreated.questionEn}" ähnelt` : "Der neue Kandidat ähnelt"} bereits
            bestehenden Fragen im selben Thema (automatischer Hinweis, keine automatische
            Zusammenlegung — bitte manuell prüfen):
          </p>
          <ul className="mt-2 list-disc pl-5">
            {likelyDuplicateQuestions.map((duplicate) => (
              <li key={duplicate.id}>
                {duplicate.questionEn}{" "}
                <span className="text-xs">({STATUS_LABEL[duplicate.status]})</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <section className="rounded-xl border border-brand-neutral-200 bg-white p-6">
        <h2 className="mb-4 font-semibold text-brand-navy-900">Neuen Kandidaten manuell anlegen</h2>
        <form action={createCandidateAction} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm sm:col-span-1">
            <span className="font-medium text-brand-neutral-950">Thema</span>
            <select name="topicSlug" required defaultValue="" className="rounded-lg border border-brand-neutral-200 p-2">
              <option value="" disabled>
                Thema wählen …
              </option>
              {topics.map((topic) => (
                <option key={topic.slug} value={topic.slug}>
                  {topic.de.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-1">
            <span className="font-medium text-brand-neutral-950">Fragetyp</span>
            <select name="questionType" required defaultValue="" className="rounded-lg border border-brand-neutral-200 p-2">
              <option value="" disabled>
                Fragetyp wählen …
              </option>
              {QUESTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="font-medium text-brand-neutral-950">Ursprüngliche Marktformulierung (optional)</span>
            <input name="originalMarketPhrasing" type="text" className="rounded-lg border border-brand-neutral-200 p-2" />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="font-medium text-brand-neutral-950">Frage (Deutsch)</span>
            <input name="questionDe" required type="text" className="rounded-lg border border-brand-neutral-200 p-2" />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="font-medium text-brand-neutral-950">Question (Englisch — dient als Such-/Dedup-Schlüssel)</span>
            <input name="questionEn" required type="text" className="rounded-lg border border-brand-neutral-200 p-2" />
          </label>
          <label className="flex flex-col gap-1 text-sm sm:col-span-2">
            <span className="font-medium text-brand-neutral-950">Question (Französisch)</span>
            <input name="questionFr" required type="text" className="rounded-lg border border-brand-neutral-200 p-2" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-brand-neutral-950">Population (optional)</span>
            <input name="population" type="text" className="rounded-lg border border-brand-neutral-200 p-2" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-brand-neutral-950">Intervention/Exposition (optional)</span>
            <input name="interventionOrExposure" type="text" className="rounded-lg border border-brand-neutral-200 p-2" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-brand-neutral-950">Comparator (optional)</span>
            <input name="comparator" type="text" className="rounded-lg border border-brand-neutral-200 p-2" />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium text-brand-neutral-950">Outcome (optional)</span>
            <input name="outcome" type="text" className="rounded-lg border border-brand-neutral-200 p-2" />
          </label>
          <button
            type="submit"
            className="col-span-full w-fit rounded-full bg-brand-navy-900 px-5 py-2 text-sm font-medium text-white hover:bg-brand-navy-800"
          >
            Kandidat anlegen
          </button>
        </form>
      </section>

      <section>
        <h2 className="mb-3 font-semibold text-brand-navy-900">Kandidaten ({questions.length})</h2>
        <div className="overflow-x-auto rounded-xl border border-brand-neutral-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-brand-neutral-200 text-brand-neutral-600">
              <tr>
                <th className="px-3 py-2 font-semibold">Frage (EN)</th>
                <th className="px-3 py-2 font-semibold">Thema</th>
                <th className="px-3 py-2 font-semibold">Status</th>
                <th className="px-3 py-2 font-semibold">Evidenz</th>
                <th className="px-3 py-2 font-semibold">Freigaben</th>
                <th className="px-3 py-2 font-semibold">Aktionen</th>
              </tr>
            </thead>
            <tbody>
              {questions.map((question) => (
                <tr key={question.id} className="border-b border-brand-neutral-100 align-top last:border-0">
                  <td className="px-3 py-2 font-medium text-brand-navy-900">{question.questionEn}</td>
                  <td className="px-3 py-2 text-brand-neutral-600">{question.topicSlug}</td>
                  <td className="px-3 py-2 text-brand-neutral-600">{STATUS_LABEL[question.status]}</td>
                  <td className="px-3 py-2 text-brand-neutral-600">
                    {question.evidenceReadinessStatus}
                    {question.evidenceReadinessNotes && (
                      <span className="block text-xs text-brand-neutral-500">{question.evidenceReadinessNotes}</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-brand-neutral-600">
                    {question.scientificApproved ? "✅ wissenschaftlich" : "—"}
                    {question.marketingApproved ? " / ✅ Marketing" : ""}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-3 text-xs">
                      {question.status === "QUESTION_STRUCTURED" && (
                        <form action={runPreflightAction}>
                          <input type="hidden" name="id" value={question.id} />
                          <input type="hidden" name="locale" value="en" />
                          <button type="submit" className="text-brand-teal-700 hover:underline">
                            Preflight starten
                          </button>
                        </form>
                      )}
                      {(question.status === "EVIDENCE_READY" || question.status === "REPORT_VERIFIED") &&
                        !question.scientificApproved && (
                          <form action={approveScientificAction}>
                            <input type="hidden" name="id" value={question.id} />
                            <button type="submit" className="text-brand-teal-700 hover:underline">
                              Wissenschaftlich freigeben
                            </button>
                          </form>
                        )}
                      {question.scientificApproved && !question.marketingApproved && (
                        <form action={approveMarketingAction}>
                          <input type="hidden" name="id" value={question.id} />
                          <button type="submit" className="text-brand-teal-700 hover:underline">
                            Für Marketing freigeben
                          </button>
                        </form>
                      )}
                      {adminOnlyTransitionsFrom(question.status).map((to) => (
                        <form key={to} action={transitionCandidateAction}>
                          <input type="hidden" name="id" value={question.id} />
                          <input type="hidden" name="to" value={to} />
                          <button type="submit" className="text-brand-teal-700 hover:underline">
                            → {STATUS_LABEL[to]}
                          </button>
                        </form>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
              {questions.length === 0 && !dbError && (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-brand-neutral-600">
                    Noch keine Kandidaten.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
