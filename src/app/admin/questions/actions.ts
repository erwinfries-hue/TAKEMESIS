"use server";

import { revalidatePath } from "next/cache";
import { requireAdminSession } from "@/lib/admin/require-admin-session";
import { SupabaseAuditLogRepository } from "@/lib/admin/supabase-audit-log-repository";
import { SupabaseCanonicalQuestionRepository } from "@/lib/questions/supabase-canonical-question-repository";
import {
  approveQuestionForMarketing,
  approveQuestionScientifically,
  createCandidateManually,
  runPreflightForCandidate,
  type CandidateActionDeps,
} from "@/lib/questions/candidate-actions";
import { QUESTION_TYPES, type QuestionType } from "@/lib/questions/types";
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
  const created = await createCandidateManually(deps, {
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
