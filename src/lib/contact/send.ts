import { profile } from "@/content";
import type { ContactInput } from "./validate";

export const RESEND_ENDPOINT = "https://api.resend.com/emails";
export const DEFAULT_FROM = "Portfolio <onboarding@resend.dev>";

export interface MailConfig {
  apiKey: string;
  to: string;
  from: string;
}

type Env = Record<string, string | undefined>;

/** Mail settings from the environment, or null when sending is not configured. */
export function getMailConfig(env: Env = process.env): MailConfig | null {
  const apiKey = env.RESEND_API_KEY?.trim();
  if (!apiKey) return null;
  return {
    apiKey,
    to: env.CONTACT_TO_EMAIL?.trim() || profile.email,
    from: env.CONTACT_FROM_EMAIL?.trim() || DEFAULT_FROM,
  };
}

/** Strip anything that could break out of a header-like field (subject), and cap its length. */
export function sanitizeHeaderText(value: string, max = 80): string {
  // Control characters become spaces; \s also matches the U+2028/U+2029 line separators.
  const clean = value.replace(/[\x00-\x1F\x7F]/g, " ").replace(/\s+/g, " ").trim();
  return Array.from(clean).slice(0, max).join("");
}

export interface ResendPayload {
  from: string;
  to: string[];
  reply_to: string;
  subject: string;
  text: string;
}

/**
 * Build the Resend request body. The visitor's address only ever appears as reply_to,
 * never as the sender, and all visitor text goes into the plain-text body (no HTML).
 */
export function buildEmail(input: ContactInput, config: MailConfig): ResendPayload {
  const name = sanitizeHeaderText(input.name);
  return {
    from: config.from,
    to: [config.to],
    reply_to: input.email,
    subject: `Portfolio message from ${name}`,
    text: [
      `Name: ${name}`,
      `Email: ${input.email}`,
      "",
      input.message,
      "",
      "Sent from the contact form on the portfolio site. Reply to this email to answer directly.",
    ].join("\n"),
  };
}

export type SendResult = { ok: true } | { ok: false; status: number };

export async function sendContactEmail(
  input: ContactInput,
  config: MailConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<SendResult> {
  try {
    const response = await fetchImpl(RESEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(buildEmail(input, config)),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return { ok: false, status: response.status };
    return { ok: true };
  } catch {
    // Network failure or timeout. Status 0 means "no response".
    return { ok: false, status: 0 };
  }
}
