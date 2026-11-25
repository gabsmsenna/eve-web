const originalFetch = globalThis.fetch;
const scope = "https://www.googleapis.com/auth/calendar.events.readonly";
const refreshToken = "test-refresh-token";

globalThis.fetch = async (input, options) => {
  const url = new URL(input);
  if (url.origin === "https://oauth2.googleapis.com" && url.pathname === "/token") {
    const params = new URLSearchParams(options?.body);
    if (params.get("grant_type") === "authorization_code"
      && params.get("code") === "test-calendar-code"
      && params.get("code_verifier")
      && params.get("redirect_uri") === process.env.EVE_GOOGLE_CALENDAR_ORIGIN + "/api/google-calendar/callback") {
      return Response.json({ access_token: "test-access-token", refresh_token: refreshToken, scope });
    }
    if (params.get("grant_type") === "refresh_token" && params.get("refresh_token") === refreshToken) {
      return Response.json({ access_token: "test-access-token" });
    }
    return Response.json({ error: "invalid_grant" }, { status: 400 });
  }
  if (url.origin === "https://oauth2.googleapis.com" && url.pathname === "/revoke") {
    const params = new URLSearchParams(options?.body);
    return new Response(null, { status: params.get("token") === refreshToken ? 200 : 400 });
  }
  if (url.origin === "https://www.googleapis.com" && url.pathname === "/calendar/v3/calendars/primary/events") {
    if (new Headers(options?.headers).get("authorization") !== "Bearer test-access-token") {
      return new Response(null, { status: 401 });
    }
    const from = new Date(url.searchParams.get("timeMin"));
    const day = new Date(from.getTime() + 86_400_000).toISOString().slice(0, 10);
    const end = new Date(from.getTime() + 172_800_000).toISOString().slice(0, 10);
    return Response.json({
      items: [{ id: day, summary: `Compromisso de ${day}`, start: { date: day }, end: { date: end } }],
    });
  }
  return originalFetch(input, options);
};
