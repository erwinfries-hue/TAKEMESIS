"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdminSession } from "@/lib/admin/require-admin-session";
import { SupabaseAuditLogRepository } from "@/lib/admin/supabase-audit-log-repository";
import { SupabaseCanonicalQuestionRepository } from "@/lib/questions/supabase-canonical-question-repository";
import {
  approveQuestionForMarketing,
  approveQuestionScientifically,
  createCandidateManually,
  runPreflightForCandidate,
  transitionCandidateManually,
  type CandidateActionDeps,
} from "@/lib/questions/candidate-actions";
import { CANONICAL_QUESTION_STATUSES, QUESTION_TYPES, type CanonicalQuestionStatus, type QuestionType } from "@/lib/questions/types";
import { isLocale, defaultLocale, type Locale } from "@/lib/i18n/config";

async function actionDeps(): Promise<CandidateActionDeps> {
  const adminEmail = await requireAdminSession();
  return {
    repository: new SupabaseCanonicalQuestionRepository(),
    auditLogRepository: new SupabaseAuditLogRepository(),
    adminEmail,
  };
}

function requiredString(formData: FormData, field: string): string {
  const value = formData.get(field);
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Missing ${field}`);
  }
  return value.trim();
}

function optionalString(formData: FormData, field: string): string | undefined {
  const value = formData.get(field);
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function questionTypeFrom(formData: FormData): QuestionType {
  const value = formData.get("questionType");
  if (typeof value === "string" && (QUESTION_TYPES as readonly string[]).includes(value)) {
    return value as QuestionType;
  }
  throw new Error("Missing or invalid questionType");
}

export async function createCandidateAction(formData: FormData): Promise<void> {
  const deps = await actionDeps();
  const { question: created, likelyDuplicates } = await createCandidateManually(deps, {
    topicSlug: requiredString(formData, "topicSlug"),
    questionDe: requiredString(formData, "questionDe"),
    questionEn: requiredString(formData, "questionEn"),
    questionFr: requiredString(formData, "questionFr"),
    questionType: questionTypeFrom(formData),
    originalMarketPhrasing: optionalString(formData, "originalMarketPhrasing") ?? null,
    signalSource: "manual",
  });

  const population = optionalString(formData, "population");
  const interventionOrExposure = optionalString(formData, "interventionOrExposure");
  const comparator = optionalString(formData, "comparator");
  const outcome = optionalString(formData, "outcome");
  if (population || interventionOrExposure || comparator || outcome) {
    await deps.repository.update(created.id, {
      population: population ?? null,
      interventionOrExposure: interventionOrExposure ?? null,
      comparator: comparator ?? null,
      outcome: outcome ?? null,
    });
  }

  revalidatePath("/admin/questions");

  // Never blocks creation (Auftrag B5: likely duplicates are flagged for
  // admin review, never auto-merged or rejected) — only redirects with a
  // warning the page reads back out of the existing, already-loaded
  // question list, so no duplicate question text/IDs are ever exposed via
  // the URL beyond the IDs themselves.
  if (likelyDuplicates.length > 0) {
    const ids = likelyDuplicates.map((entry) => entry.question.id).join(",");
    redirect(`/admin/questions?duplicatesOf=${created.id}&duplicateIds=${ids}`);
  }
}

export async function runPreflightAction(formData: FormData): Promise<void> {
  const deps = await actionDeps();
  const id = requiredString(formData, "id");
  const rawLocale = formData.get("locale");
  const localeString = typeof rawLocale === "string" ? rawLocale : "";
  const locale: Locale = isLocale(localeString) ? localeString : defaultLocale;
  await runPreflightForCandidate(deps, id, locale);
  revalidatePath("/admin/questions");
}

export async function approveScientificAction(formData: FormData): Promise<void> {
  const deps = await actionDeps();
  await approveQuestionScientifically(deps, requiredString(formData, "id"));
  revalidatePath("/admin/questions");
}

export async function approveMarketingAction(formData: FormData): Promise<void> {
  const deps = await actionDeps();
  await approveQuestionForMarketing(deps, requiredString(formData, "id"));
  revalidatePath("/admin/questions");
}

function canonicalStatusFrom(formData: FormData, field: string): CanonicalQuestionStatus {
  const value = requiredString(formData, field);
  if ((CANONICAL_QUESTION_STATUSES as readonly string[]).includes(value)) {
    return value as CanonicalQuestionStatus;
  }
  throw new Error(`Invalid ${field}`);
}

/** The generic recovery path for SUSPENDED/REVIEW_REQUIRED rows — transitionCandidateManually rejects anything not in ADMIN_ONLY_TRANSITIONS, so the page only ever needs to render buttons for already-valid targets. */
export async function transitionCandidateAction(formData: FormData): Promise<void> {
  const deps = await actionDeps();
  const id = requiredString(formData, "id");
  const to = canonicalStatusFrom(formData, "to");
  await transitionCandidateManually(deps, id, to);
  revalidatePath("/admin/questions");
}
