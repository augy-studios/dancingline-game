// Request plumbing shared by every endpoint: input, errors, replies.

import { createHash } from "node:crypto";
import { configured, rpc, UpstreamError } from "./supabase.js";

export class HttpError extends Error {
  constructor(status, code, message, extra) {
    super(message ?? code);
    this.status = status;
    this.code = code;
    this.extra = extra;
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

const short = (text) => createHash("sha256").update(text).digest("hex").slice(0, 20);

// At most `max` tries per window, by address or by `who`. Only a hash is kept.
export async function limit(req, name, seconds, max, who, message = "Too many tries. Wait a few minutes, then try again.") {
  const from = who ?? String(req.headers?.["x-forwarded-for"] ?? "").split(",")[0].trim();
  const allowed = await rpc("dancingline_hit", { p_bucket: `${name}:${short(from)}`, p_window_seconds: seconds, p_max: max });
  if (allowed === false) throw new HttpError(429, "slow_down", message);
}

// Wraps a handler, or one for each method: method check, no caching of anything personal, and one
// shape for every error.
export function endpoint(method, handler) {
  const handlers = typeof method === "string" ? { [method]: handler } : method;
  return async (req, res) => {
    const run = Object.hasOwn(handlers, req.method) ? handlers[req.method] : null;
    if (!run) {
      res.setHeader("Allow", Object.keys(handlers).join(", "));
      res.status(405).json({ error: "method_not_allowed" });
      return;
    }
    if (!configured()) {
      res.status(503).json({ error: "not_configured" });
      return;
    }
    if (req.method !== "GET") res.setHeader("Cache-Control", "no-store");

    try {
      const result = await run({ req, res, body: body(req) });
      if (!res.headersSent) res.status(200).json(result);
    } catch (err) {
      if (err instanceof HttpError) {
        res.status(err.status).json({ error: err.code, message: err.message !== err.code ? err.message : undefined, ...err.extra });
        return;
      }
      console.error(err);
      const upstream = err instanceof UpstreamError;
      res.status(upstream ? 502 : 500).json({ error: upstream ? "upstream" : "server" });
    }
  };
}
