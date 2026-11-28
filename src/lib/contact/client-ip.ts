import { isIP } from "node:net";

/**
 * Rate-limit key for a request.
 *
 * On Vercel the platform overwrites x-forwarded-for and x-real-ip, so the first hop is the real
 * client. Elsewhere these headers can be spoofed (see docs/SECURITY.md). Only well-formed IPs are
 * used, which also bounds key length:
 * - IPv4: the address itself.
 * - IPv6: its /64 prefix, because a single client typically controls a whole /64 and could
 *   otherwise rotate addresses to reset its limit. Zone ids ("%eth0") are rejected.
 * Requests with no usable address share the "unknown" bucket.
 */
export function rateLimitKey(headers: Headers): string {
  const candidates = [headers.get("x-forwarded-for")?.split(",")[0]?.trim(), headers.get("x-real-ip")?.trim()];
  for (const candidate of candidates) {
    const key = candidate ? ipKey(candidate) : null;
    if (key) return key;
  }
  return "unknown";
}

/** Normalized key for one address, or null when it isn't a plain IPv4/IPv6 address. */
export function ipKey(raw: string): string | null {
  if (raw.length > 45 || raw.includes("%")) return null;
  const version = isIP(raw);
  if (version === 4) return raw;
  if (version !== 6) return null;

  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(raw);
  if (mapped) return mapped[1];

  const groups = expandIpv6(raw);
  return groups ? `${groups.slice(0, 4).join(":")}::/64` : null;
}

/** Expand an IPv6 address to 8 lowercase hex groups (an embedded IPv4 tail counts as two groups). */
function expandIpv6(ip: string): string[] | null {
  const halves = ip.split("::");
  if (halves.length > 2) return null;
  const toGroups = (part: string) => {
    if (!part) return [];
    return part.split(":").flatMap((g) => {
      if (!g.includes(".")) return [g];
      const [a, b, c, d] = g.split(".").map(Number);
      return [((a << 8) | b).toString(16), ((c << 8) | d).toString(16)];
    });
  };
  const head = toGroups(halves[0]);
  const tail = halves.length === 2 ? toGroups(halves[1]) : [];
  const fill = halves.length === 2 ? 8 - head.length - tail.length : 0;
  if (fill < 0) return null;
  const groups = [...head, ...Array<string>(fill).fill("0"), ...tail];
  if (groups.length !== 8) return null;
  return groups.map((g) => parseInt(g, 16).toString(16));
}
