// Supabase REST, server side only. SUPABASE_SERVICE_KEY bypasses RLS and
// must never reach a browser.

const TIMEOUT_MS = 8000;
const FILE_TIMEOUT_MS = 20000;
const PIECE = 256 * 1024;

export class UpstreamError extends Error {}

export function configured() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_KEY);
}

export async function rest(path, { method = "GET", body, prefer } = {}) {
  const key = process.env.SUPABASE_SERVICE_KEY;
  try {
    const res = await fetch(`${process.env.SUPABASE_URL}/rest/v1/${path}`, {
      method,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        ...(prefer && { Prefer: prefer }),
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

async function storage(path, body, headers, method = "POST") {
  const key = process.env.SUPABASE_SERVICE_KEY;
  try {
    const res = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/${path}`, {
      method,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new UpstreamError(`storage ${res.status}`);
    return await res.json();
  } catch (err) {
    throw err instanceof UpstreamError ? err : new UpstreamError(`storage: ${err.message}`);
  }
}

// Every file, a page at a time: shared levels add many.
export async function listFiles(bucket) {
  const all = [];
  for (let page = 0; page < 100; page++) {
    const some = await storage(`list/${bucket}`, { prefix: "", limit: 1000, offset: page * 1000 });
    all.push(...some);
    if (some.length < 1000) break;
  }
  return all;
}

// An address that takes one upload of this file for two hours, over the old one unless `replace` is false.
export async function uploadAddress(bucket, name, replace = true) {
  const { url } = await storage(`upload/sign/${bucket}/${encodeURIComponent(name)}`, {}, replace ? { "x-upsert": "true" } : undefined);
  if (typeof url !== "string" || !url.startsWith("/object/upload/sign/")) throw new UpstreamError("storage gave no address");
  return `${process.env.SUPABASE_URL}/storage/v1${url}`;
}

// An address that plays one file from a private bucket for a while.
export async function playAddress(bucket, name, seconds) {
  const { signedURL } = await storage(`sign/${bucket}/${encodeURIComponent(name)}`, { expiresIn: seconds });
  if (typeof signedURL !== "string" || !signedURL.startsWith("/object/sign/")) throw new UpstreamError("storage gave no address");
  return `${process.env.SUPABASE_URL}/storage/v1${signedURL}`;
}

export function deleteFile(bucket, name) {
  return storage(bucket, { prefixes: [name] }, undefined, "DELETE");
}

// One file from a private bucket, or null when it isn't there.
export async function readFile(bucket, name) {
  const key = process.env.SUPABASE_SERVICE_KEY;
  try {
    const res = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/${bucket}/${encodeURIComponent(name)}`, {
      signal: AbortSignal.timeout(FILE_TIMEOUT_MS),
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    // Storage answers 400 for a missing file.
    if (res.status === 400 || res.status === 404) return null;
    if (!res.ok) throw new UpstreamError(`storage ${res.status}`);
    return { data: Buffer.from(await res.arrayBuffer()), etag: res.headers.get("etag") };
  } catch (err) {
    throw err instanceof UpstreamError ? err : new UpstreamError(`storage: ${err.message}`);
  }
}

// Sends a file in pieces: a reply in one piece can't be bigger than 4.5 MB.
export async function sendFile(res, data) {
  res.status(200);
  for (let at = 0; at < data.length; at += PIECE) {
    if (res.destroyed) return;
    if (!res.write(data.subarray(at, at + PIECE))) {
      await new Promise((go) => {
        res.once("drain", go);
        res.once("close", go);
      });
    }
  }
  res.end();
}
