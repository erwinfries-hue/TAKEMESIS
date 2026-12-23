import "server-only";
import { getEmailClient } from "./client";
import { serverEnv } from "@/lib/env/server";
import type { EmailContent } from "./templates";

export interface SendEmailParams {
  to: string;
  content: EmailContent;
}

/**
 * Minimal slice of the Resend SDK this module needs — lets tests pass a
 * fake client instead of constructing a real one (which requires
 * EMAIL_API_KEY).
 *
 * Resend's `emails.send` does NOT throw on an API-side failure (bad
 * recipient, unverified sending domain for that address, rate limit,
 * etc.) — it resolves with `{ data: null, error: {...} }` instead (real
 * finding, 2026-12-23: all 3 of Erwin's real paid test reports had
 * `confirmationEmailSentAt` recorded as sent, but only 1 of the 3 emails
 * ever reached his inbox — the other 2 Resend calls almost certainly
 * resolved with an `error` that this code was silently discarding).
 */
export interface EmailSendingClient {
  emails: {
    send: (params: {
      from: string;
      to: string;
      subject: string;
      html: string;
      text: string;
    }) => Promise<{ error?: { name?: string; message?: string } | null }>;
  };
}

export async function sendEmail(
  params: SendEmailParams,
  client: EmailSendingClient = getEmailClient(),
): Promise<void> {
  if (!serverEnv.EMAIL_FROM) {
    throw new Error("Email is not configured: EMAIL_FROM must be set.");
  }
  const result = await client.emails.send({
    from: serverEnv.EMAIL_FROM,
    to: params.to,
    subject: params.content.subject,
    html: params.content.html,
    text: params.content.text,
  });
  if (result.error) {
    // Surface this as a thrown error so every caller's existing
    // catch-and-don't-mark-as-sent handling (generate-report-content.ts,
    // resend-confirmation-emails.ts) actually applies to a real send
    // failure, instead of a silently swallowed Resend-side error.
    throw new Error(
      `Resend API error (${result.error.name ?? "unknown"}): ${result.error.message ?? "no message"}`,
    );
  }
}
