"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { ADMIN_SESSION_COOKIE, createAdminSessionValue, verifyAdminCredentials } from "@/lib/admin/auth";
import { checkAdminLoginRateLimit } from "@/lib/admin/check-login-rate-limit";

export async function adminLoginAction(formData: FormData): Promise<void> {
  const email = String(formData.get("email") ?? "").trim();
  const secret = String(formData.get("secret") ?? "");

  // See src/lib/ai/claim-decomposition-route-handler.ts for why this is
  // trustworthy specifically on Vercel (overwrites x-forwarded-for below
  // Enterprise's paid Trusted Proxy feature) — re-verify before hosting
  // elsewhere or adding a proxy in front of Vercel.
  const clientIdentifier =
    (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const { allowed } = await checkAdminLoginRateLimit(clientIdentifier);
  if (!allowed) {
    redirect("/admin/login?error=1");
  }

  if (!verifyAdminCredentials(email, secret)) {
    redirect("/admin/login?error=1");
  }

  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, createAdminSessionValue(email), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8,
  });

  redirect("/admin");
}

export async function adminLogoutAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_SESSION_COOKIE);
  redirect("/admin/login");
}
