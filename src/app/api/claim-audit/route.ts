import { handleClaimAuditRequest } from "@/lib/ai/claim-decomposition-route-handler";

// Same reasoning as /api/report-chat: a real Anthropic call can take
// longer than the platform's default serverless function budget.
export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  return handleClaimAuditRequest(request);
}
