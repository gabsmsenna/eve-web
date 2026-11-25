import type { NextRequest } from "next/server";
import { sameOriginConfig, startCalendarAuthorization } from "@/lib/google-calendar-oauth";

export function POST(request: NextRequest) {
  const config = sameOriginConfig(request);
  if (!config) return new Response(null, { status: 403 });
  return startCalendarAuthorization(config);
}
