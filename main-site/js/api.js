// Requests to this site's API. The server does the checking; this only carries them.

const TIMEOUT_MS = 10000;

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message || "");
    this.status = status;
    this.code = code;
  }
}

export async function call(method, path, body, token, { headers, timeout = TIMEOUT_MS } = {}) {
  if (navigator.onLine === false) throw new ApiError(0, "offline");
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeout);
  let response;
  let data = null;
  try {
    response = await fetch(path, {
      method,
      headers: { ...(body && { "Content-Type": "application/json" }), ...(token && { Authorization: `Bearer ${token}` }), ...headers },
      body: body ? JSON.stringify(body) : undefined,
      signal: abort.signal,
    });
    // Not JSON means the platform's error page, not the API.
    data = await response.json().catch(() => null);
  } catch {
    throw new ApiError(0, abort.signal.aborted ? "timeout" : "offline");
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok || !data) {
    const error = new ApiError(response.status, data?.error || "server", data?.message);
    if (data?.beat != null) error.beat = data.beat; // where a shared level fails
    throw error;
  }
  return data;
}

export const api = {
  leaderboard: (board) => call("GET", `/api/leaderboard?board=${encodeURIComponent(board)}`),
  checkName: (name) => call("POST", "/api/leaderboard/name", { name }),
  submit: (name, report) => call("POST", "/api/leaderboard/submit", { name, report }),
};
