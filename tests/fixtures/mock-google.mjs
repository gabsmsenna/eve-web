const originalFetch = globalThis.fetch;
const scope = "https://www.googleapis.com/auth/calendar.events.readonly";
const refreshToken = "test-refresh-token";
const chatGptRefreshToken = "test-chatgpt-refresh-token";

globalThis.fetch = async (input, options) => {
  const url = new URL(input);
  if (url.origin === "https://auth.openai.com" && url.pathname === "/api/accounts/oauth/token") {
    const params = new URLSearchParams(options?.body);
    if (params.get("grant_type") === "authorization_code"
      && params.get("client_id") === "oaiapp_test_client"
      && params.get("code") === "test-chatgpt-code"
      && params.get("code_verifier")
      && params.get("redirect_uri") === process.env.EVE_CHATGPT_ORIGIN + "/api/eve/auth/callback") {
      return Response.json({
        access_token: "test-chatgpt-access-token",
        refresh_token: chatGptRefreshToken,
        expires_in: 3600,
      });
    }
    if (params.get("grant_type") === "refresh_token" && params.get("refresh_token") === chatGptRefreshToken) {
      return Response.json({
        access_token: "test-chatgpt-access-token",
        expires_in: 3600,
      });
    }
    return Response.json({ error: "invalid_grant" }, { status: 400 });
  }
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
    const event = { id: day, summary: `Compromisso de ${day}`, start: { date: day }, end: { date: end } };
    if (day === "2026-01-15") {
      const fields = url.searchParams.get("fields") ?? "";
      if (fields.includes("description")) event.description = "<p>Levar <strong>documentos</strong> &amp; crachá.<br>Chegar mais cedo.</p>";
      if (fields.includes("location")) event.location = "Sala 12";
      if (fields.includes("htmlLink")) event.htmlLink = "https://calendar.google.com/calendar/event?eid=teste";
      if (fields.includes("conferenceData(entryPoints(entryPointType,uri))")) {
        event.conferenceData = { entryPoints: [
          { entryPointType: "phone", uri: "tel:+551100000000" },
          { entryPointType: "video", uri: "https://meet.google.com/teste" },
        ] };
      }
    }
    return Response.json({ items: [event] });
  }
  return originalFetch(input, options);
};
