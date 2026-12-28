// Supabase REST, server side only. SUPABASE_SERVICE_KEY bypasses RLS and
// must never reach a browser.

const TIMEOUT_MS = 8000;

export class UpstreamError extends Error {}

export function configured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY);
}

export async function rest(path, { method = "GET", body } = {}) {
  const key = process.env.SUPABASE_SERVICE_KEY;
  try {
    const res = await fetch(`${process.env.SUPABASE_URL}/rest/v1/${path}`, {
      method,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    if (!res.ok) throw new UpstreamError(`supabase ${res.status}: ${text.slice(0, 200)}`);
    return text ? JSON.parse(text) : null;
  } catch (err) {
    // Network failures, timeouts and unreadable replies are upstream faults too.
    throw err instanceof UpstreamError ? err : new UpstreamError(`supabase: ${err.message}`);
  }
}

export function rpc(name, args) {
  return rest(`rpc/${name}`, { method: "POST", body: args });
}
