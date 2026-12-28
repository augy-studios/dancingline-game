// Request plumbing shared by every endpoint: input, errors, replies.

import { configured, UpstreamError } from "./supabase.js";

export class HttpError extends Error {
  constructor(status, code, message) {
    super(message ?? code);
    this.status = status;
    this.code = code;
  }
}

// Always a plain object. Reading req.body can throw on Vercel for broken JSON.
function body(req) {
  let value;
  try {
    value = req.body;
    if (typeof value === "string" && value) value = JSON.parse(value);
  } catch {
    throw new HttpError(400, "bad_json");
  }
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

// Wraps a handler: method check, no caching of anything personal, and one
// shape for every error.
export function endpoint(method, handler) {
  return async (req, res) => {
    if (req.method !== method) {
      res.setHeader("Allow", method);
      res.status(405).json({ error: "method_not_allowed" });
      return;
    }
    if (!configured()) {
      res.status(503).json({ error: "not_configured" });
      return;
    }
    if (method !== "GET") res.setHeader("Cache-Control", "no-store");

    try {
      const result = await handler({ req, res, body: body(req) });
      if (!res.headersSent) res.status(200).json(result);
    } catch (err) {
      if (err instanceof HttpError) {
        res.status(err.status).json({ error: err.code, message: err.message !== err.code ? err.message : undefined });
        return;
      }
      console.error(err);
      const upstream = err instanceof UpstreamError;
      res.status(upstream ? 502 : 500).json({ error: upstream ? "upstream" : "server" });
    }
  };
}
