import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/get-dictionary";
import type { CanonicalQuestionStatus } from "./types";

/**
 * The only wording a visitor ever sees for a catalogue question's status —
 * verbatim from Auftrag F5's own list of permitted phrases ("Wissenschaftlich
 * präzisierte Fragestellung", "Vorab auf wissenschaftliche Bearbeitbarkeit
 * geprüft", "Relevante Studien identifiziert", "Report auf Quellenbasis
 * geprüft und aktualisiert am …"), never a stronger claim than the status
 * actually reached. CANDIDATE/REVIEW_REQUIRED/SUSPENDED (any status the
 * public catalogue isn't expected to show, since inclusion already
 * requires scientificApproved — but an admin could still approve one for
 * transparency per the concept's Scientific Red Team note) fall back to a
 * neutral "still being checked" label rather than a status string that
 * would look like an error.
 */
export function catalogueStatusLabel(
  dict: Dictionary,
  status: CanonicalQuestionStatus,
  lastEvidenceCheckAt: string | null,
  locale: Locale,
): string {
  const v = dict.questionCataloguePage;
  switch (status) {
    case "QUESTION_STRUCTURED":
      return v.statusLabelQuestionStructured;
    case "PREFLIGHTED":
      return v.statusLabelPreflighted;
    case "EVIDENCE_READY":
      return v.statusLabelEvidenceReady;
    case "REPORT_VERIFIED": {
      const date = lastEvidenceCheckAt
        ? new Date(lastEvidenceCheckAt).toLocaleDateString(locale === "de" ? "de-CH" : locale)
        : "—";
      return v.statusLabelReportVerified.replace("{date}", date);
    }
    default:
      return v.statusLabelFallback;
  }
}
