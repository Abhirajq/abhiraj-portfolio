import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/contact/route";
import * as route from "@/app/api/contact/route";
import { RESEND_ENDPOINT } from "@/lib/contact/send";
import { LIMITS, MAX_BODY_BYTES } from "@/lib/contact/validate";

const HOST = "portfolio.test";
let ipCounter = 0;

/** Unique client IP per call, so the module-level rate limiter doesn't couple tests. */
/** A distinct, syntactically valid client IP per call (the route ignores non-IP header values). */
const freshIp = () => {
  ipCounter += 1;
  return `10.${(ipCounter >> 16) & 255}.${(ipCounter >> 8) & 255}.${ipCounter & 255}`;
};

const validBody = {
  name: "Ada Lovelace",
  email: "ada@example.com",
  message: "I'd like to talk about evaluation infrastructure.",
  website: "",
  elapsedMs: 8_000,
};

function makeRequest(
  body: unknown,
  { headers = {}, ip = freshIp(), raw }: { headers?: Record<string, string>; ip?: string; raw?: BodyInit } = {},
) {
  return new Request(`http://${HOST}/api/contact`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: `https://${HOST}`,
      host: HOST,
      "x-forwarded-for": `${ip}, 10.0.0.1`,
      ...headers,
    },
    body: raw ?? JSON.stringify(body),
    // @ts-expect-error -- `duplex` is required by Node for stream bodies but missing from the DOM RequestInit type.
    duplex: "half",
  });
}

function mockFetch(response: Response | Error = new Response(JSON.stringify({ id: "email_123" }), { status: 200 })) {
  const fn = vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response.clone();
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

beforeEach(() => {
  vi.stubEnv("RESEND_API_KEY", "re_test_key");
  vi.stubEnv("CONTACT_TO_EMAIL", "owner@example.com");
  vi.stubEnv("CONTACT_FROM_EMAIL", "Portfolio <hello@portfolio.test>");
});

describe("POST /api/contact", () => {
  it("only exports POST (other methods get 405 from the framework)", () => {
    const handlers = Object.keys(route).filter((k) => /^[A-Z]+$/.test(k));
    expect(handlers).toEqual(["POST"]);
  });

  it("sends a valid message through Resend with the visitor as reply_to", async () => {
    const fetchMock = mockFetch();
    const res = await POST(makeRequest({ ...validBody, name: "Ada\r\nBcc: x@y.z" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(res.headers.get("cache-control")).toBe("no-store");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(RESEND_ENDPOINT);
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer re_test_key");
    const payload = JSON.parse(init.body as string);
    expect(payload).toMatchObject({
      from: "Portfolio <hello@portfolio.test>",
      to: ["owner@example.com"],
      reply_to: "ada@example.com",
      subject: "Portfolio message from Ada Bcc: x@y.z",
    });
    expect(payload.subject).not.toMatch(/[\r\n]/);
    expect(payload.text).toContain(validBody.message);
    expect(payload).not.toHaveProperty("html");
  });

  it("rejects cross-origin requests with 403", async () => {
    const fetchMock = mockFetch();
    const res = await POST(makeRequest(validBody, { headers: { origin: "https://evil.example" } }));
    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects requests without an Origin header with 403", async () => {
    const req = makeRequest(validBody);
    const headers = new Headers(req.headers);
    headers.delete("origin");
    const res = await POST(new Request(req.url, { method: "POST", headers, body: JSON.stringify(validBody) }));
    expect(res.status).toBe(403);
  });

  it("accepts an Origin that matches X-Forwarded-Host behind a proxy", async () => {
    mockFetch();
    const res = await POST(
      makeRequest(validBody, { headers: { host: "internal:3000", "x-forwarded-host": HOST } }),
    );
    expect(res.status).toBe(200);
  });

  it("rejects non-JSON content types with 415", async () => {
    const res = await POST(
      makeRequest(null, { raw: "name=a&email=b", headers: { "content-type": "application/x-www-form-urlencoded" } }),
    );
    expect(res.status).toBe(415);
  });

  it("rejects malformed JSON with 400", async () => {
    const res = await POST(makeRequest(null, { raw: "{not json" }));
    expect(res.status).toBe(400);
  });

  it("rejects JSON that is not an object with 400", async () => {
    expect((await POST(makeRequest(null, { raw: "[1,2,3]" }))).status).toBe(400);
    expect((await POST(makeRequest(null, { raw: "null" }))).status).toBe(400);
  });

  it("rejects a declared oversize body with 413 before reading it", async () => {
    const res = await POST(makeRequest(validBody, { headers: { "content-length": String(MAX_BODY_BYTES + 1) } }));
    expect(res.status).toBe(413);
  });

  it("rejects an oversize streamed body with 413 even without Content-Length", async () => {
    const big = new TextEncoder().encode(JSON.stringify({ ...validBody, message: "x".repeat(MAX_BODY_BYTES) }));
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (let i = 0; i < big.length; i += 1024) controller.enqueue(big.subarray(i, i + 1024));
        controller.close();
      },
    });
    const res = await POST(makeRequest(null, { raw: stream }));
    expect(res.status).toBe(413);
  });

  it("accepts the largest valid payload (4-byte characters at every limit) under the body cap", async () => {
    const fetchMock = mockFetch();
    const fourByte = "\u{1F600}"; // one code point, 4 UTF-8 bytes
    const largest = {
      ...validBody,
      name: "Ad" + fourByte.repeat(LIMITS.name.max - 2),
      message: fourByte.repeat(LIMITS.message.max),
    };
    expect(new TextEncoder().encode(JSON.stringify(largest)).byteLength).toBeLessThan(MAX_BODY_BYTES);
    const res = await POST(makeRequest(largest));
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns 422 with per-field errors for invalid input", async () => {
    const fetchMock = mockFetch();
    const res = await POST(makeRequest({ ...validBody, email: "nope", message: "short" }));
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error).toBe("validation");
    expect(Object.keys(body.fields).sort()).toEqual(["email", "message"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("silently drops submissions with a filled honeypot", async () => {
    const fetchMock = mockFetch();
    const res = await POST(makeRequest({ ...validBody, website: "https://spam.example" }));
    expect(res.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("silently drops submissions made too fast or without timing", async () => {
    const fetchMock = mockFetch();
    expect((await POST(makeRequest({ ...validBody, elapsedMs: 900 }))).status).toBe(200);
    const { elapsedMs: _omit, ...noTiming } = validBody;
    void _omit;
    expect((await POST(makeRequest(noTiming))).status).toBe(200);
    expect((await POST(makeRequest({ ...validBody, elapsedMs: "9000" }))).status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 503 when email is not configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const fetchMock = mockFetch();
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "unavailable" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 502 without leaking provider details when Resend fails", async () => {
    mockFetch(new Response(JSON.stringify({ message: "secret upstream detail" }), { status: 500 }));
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await POST(makeRequest(validBody));
    expect(res.status).toBe(502);
    const text = await res.text();
    expect(text).not.toContain("secret upstream detail");
    expect(errorSpy).toHaveBeenCalled();
  });

  it("returns 502 on a network error", async () => {
    mockFetch(new TypeError("fetch failed"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await POST(makeRequest(validBody))).status).toBe(502);
  });

  it("rate limits a client after 5 requests in the window", async () => {
    mockFetch();
    const ip = "198.51.100.77";
    for (let i = 0; i < 5; i++) {
      expect((await POST(makeRequest(validBody, { ip }))).status).toBe(200);
    }
    const blocked = await POST(makeRequest(validBody, { ip }));
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("retry-after"))).toBeGreaterThan(0);
    // A different client is unaffected.
    expect((await POST(makeRequest(validBody))).status).toBe(200);
  });
});
