import { handleReportChatRequest } from "@/lib/ai/report-chat-route-handler";

// Same reasoning as /admin/report-preview and the other AI-calling routes:
// a real Anthropic call, now with AI_TIMEOUT_MS/AI_MAX_RETRIES actually
// wired in (LAUNCH_V2_PLAN.md PKG-7), can take longer than the platform's
// default serverless function budget.
export const maxDuration = 60;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  const { token } = await params;
  return handleReportChatRequest(token, request);
}
