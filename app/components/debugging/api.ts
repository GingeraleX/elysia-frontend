import { DebugResponse } from "./types";

/**
 * Fetch the raw turn debug payload for a conversation.
 *
 * Raw `fetch` on purpose, and the ONLY remaining one in the app:
 *
 * `POST /api/get_debug` is not registered by the backend. It is absent from the
 * route registry, absent from `createApp().routes`, and there is no Next route file
 * serving it either — so the request below answers 404. Eden cannot express it for
 * exactly that reason: the typed client is derived from the App type, and there is
 * no such route in it, so an Eden call would not compile.
 *
 * This is therefore a dead dependency rather than an unexpressible endpoint. It is
 * kept (with an explicit status error instead of a JSON parse failure) until the
 * debugging panel is either given a backend route or removed; deleting the feature
 * is a product decision, not an API-migration one.
 */
export async function getDebug(user_id: string, conversation_id: string) {
  const res = await fetch(`/api/get_debug`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ user_id, conversation_id }),
  });
  if (!res.ok) {
    // Without this the caller saw `Unexpected token '<'` from parsing the 404 page.
    throw new Error(
      `Debug API unavailable (HTTP ${res.status}) — /api/get_debug is not registered`,
    );
  }
  const data: DebugResponse = await res.json();
  if (typeof data.error === "string" && data.error) {
    throw new Error(data.error);
  }
  return data;
}
