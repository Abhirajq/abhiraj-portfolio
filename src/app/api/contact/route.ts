import { rateLimitKey } from "@/lib/contact/client-ip";
import { createRateLimiter } from "@/lib/contact/rate-limit";
import { getMailConfig, sendContactEmail } from "@/lib/contact/send";
import { MAX_BODY_BYTES, validateContact } from "@/lib/contact/validate";

/**
 * POST /api/contact. See docs/ARCHITECTURE.md ("Contact endpoint") for the contract.
 * Only POST is exported, so other methods get 405 from the framework.
 */

const MIN_ELAPSED_MS = 3000;

const limiter = createRateLimiter({ limit: 5, windowMs: 10 * 60 * 1000 });

const NO_STORE = { "Cache-Control": "no-store" } as const;

function json(body: unknown, status: number, extraHeaders: Record<string, string> = {}) {
  return Response.json(body, { status, headers: { ...NO_STORE, ...extraHeaders } });
}

/** Same-origin check: the browser-supplied Origin must match the host this request was sent to. */
function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host.toLowerCase() === host.split(",")[0].trim().toLowerCase();
  } catch {
    return false;
  }
}

/** Read the body as text without ever buffering more than `limit` bytes. Returns null when too large. */
async function readBodyWithLimit(request: Request, limit: number): Promise<string | null> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read(); // throws if the client aborts; handled by the caller
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

export async function POST(request: Request): Promise<Response> {
  // 1. JSON only, and refuse declared oversize bodies before reading anything.
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return json({ error: "unsupported_media_type" }, 415);
  }
  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return json({ error: "payload_too_large" }, 413);
  }

  // 2. Same-origin only.
  if (!isSameOrigin(request)) {
    return json({ error: "forbidden" }, 403);
  }

  // 3. Rate limit per client.
  const limit = limiter.check(rateLimitKey(request.headers));
  if (!limit.allowed) {
    return json({ error: "rate_limited" }, 429, {
      "Retry-After": String(Math.ceil(limit.retryAfterMs / 1000)),
    });
  }

  // Read with a hard cap, even when Content-Length is missing or wrong.
  let raw: string | null;
  try {
    raw = await readBodyWithLimit(request, MAX_BODY_BYTES);
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  if (raw === null) return json({ error: "payload_too_large" }, 413);

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return json({ error: "invalid_json" }, 400);
  }
  const body = payload as Record<string, unknown>;

  // 4. Bot traps: filled honeypot, or submitted faster than a person can type. Drop silently.
  const honeypot = typeof body.website === "string" ? body.website.trim() : "";
  const elapsed = typeof body.elapsedMs === "number" && Number.isFinite(body.elapsedMs) ? body.elapsedMs : -1;
  if (honeypot !== "" || elapsed < MIN_ELAPSED_MS) {
    return json({ ok: true }, 200);
  }

  // 5. Validate and normalize.
  const result = validateContact(body);
  if (!result.ok) {
    return json({ error: "validation", fields: result.errors }, 422);
  }

  // 6. Sending not configured.
  const config = getMailConfig();
  if (!config) {
    return json({ error: "unavailable" }, 503);
  }

  // 7. Send.
  const sent = await sendContactEmail(result.data, config);
  if (!sent.ok) {
    console.error(`[contact] email provider request failed (status ${sent.status})`);
    return json({ error: "send_failed" }, 502);
  }
  return json({ ok: true }, 200);
}
