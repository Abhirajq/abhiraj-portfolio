// Technical SEO checks against the running server (no browser).
// Usage: node tests/a11y/seo.mjs → results/seo.json
import { BASE, PAGES, save } from "./lib.mjs";

const out = { pages: {}, assets: {}, crawl: {} };
const decode = (s) => s?.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const attr = (tag, name) => decode(tag.match(new RegExp(`${name}="([^"]*)"`, "i"))?.[1]);

function head(html) {
  const h = html.split("</head>")[0];
  const metas = [...h.matchAll(/<meta [^>]*>/gi)].map((m) => m[0]);
  const links = [...h.matchAll(/<link [^>]*>/gi)].map((m) => m[0]);
  const meta = (key) => metas.filter((m) => attr(m, "name") === key || attr(m, "property") === key).map((m) => attr(m, "content"));
  const og = {};
  for (const m of metas) {
    const p = attr(m, "property") ?? attr(m, "name");
    if (p && /^(og:|twitter:|profile:|article:)/.test(p)) og[p] = og[p] ? [].concat(og[p], attr(m, "content")) : attr(m, "content");
  }
  const jsonld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => {
    try {
      return { ok: true, data: JSON.parse(m[1]) };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  });
  const body = html.split("<body")[1] ?? "";
  const h1 = [...body.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map((m) => decode(m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()));
  const hrefs = [...body.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => decode(m[1]));
  return {
    title: decode(h.match(/<title>([^<]*)<\/title>/)?.[1]),
    description: meta("description")[0],
    robots: meta("robots"),
    canonical: links.filter((l) => attr(l, "rel") === "canonical").map((l) => attr(l, "href")),
    alternates: links.filter((l) => attr(l, "rel") === "alternate").map((l) => attr(l, "href")),
    authorLink: links.filter((l) => attr(l, "rel") === "author").map((l) => attr(l, "href")),
    icons: links.filter((l) => /icon/.test(attr(l, "rel") ?? "")).map((l) => `${attr(l, "rel")} ${attr(l, "href")} ${attr(l, "sizes") ?? ""}`),
    manifest: links.filter((l) => attr(l, "rel") === "manifest").map((l) => attr(l, "href")),
    lang: html.match(/<html[^>]*lang="([^"]+)"/)?.[1],
    og,
    jsonld,
    h1,
    hrefs,
  };
}

function pngSize(buf) {
  if (buf.slice(1, 4).toString() !== "PNG") return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const get = async (url, opts = {}) => {
  const r = await fetch(url, { redirect: "manual", ...opts });
  const buf = Buffer.from(await r.arrayBuffer());
  return { status: r.status, type: r.headers.get("content-type"), location: r.headers.get("location"), xRobots: r.headers.get("x-robots-tag"), cache: r.headers.get("cache-control"), buf };
};

// Pages
const allHrefs = new Set();
for (const p of PAGES) {
  const r = await get(BASE + p.path);
  const hd = head(r.buf.toString("utf8"));
  hd.hrefs.forEach((h) => allHrefs.add(h));
  out.pages[p.name] = { path: p.path, status: r.status, type: r.type, xRobots: r.xRobots, cache: r.cache, ...hd, hrefs: hd.hrefs.length, titleLength: hd.title?.length, descriptionLength: hd.description?.length };
  const o = out.pages[p.name];
  console.log(`\n[${p.name}] ${p.path} → ${r.status} ${r.type}`);
  console.log(`  title (${o.titleLength}): ${o.title}`);
  console.log(`  description (${o.descriptionLength}): ${o.description}`);
  console.log(`  robots: ${o.robots.join(" | ") || "(none)"}  x-robots-tag: ${o.xRobots ?? "(none)"}`);
  console.log(`  canonical: ${o.canonical.join(" | ") || "(none)"}`);
  console.log(`  og:url ${o.og["og:url"]} | og:type ${o.og["og:type"]} | og:image ${o.og["og:image"] ?? "(none)"} | twitter:image ${o.og["twitter:image"] ?? "(none)"} | twitter:card ${o.og["twitter:card"]}`);
  console.log(`  og:title ${o.og["og:title"]} | og:description ${(o.og["og:description"] ?? "").slice(0, 60)}`);
  console.log(`  h1: ${o.h1.join(" || ")}`);
  console.log(`  json-ld blocks: ${o.jsonld.length} parsed: ${o.jsonld.map((j) => j.ok).join(",")} | lang=${o.lang}`);
}

// Metadata routes and assets.
const ogPath = new URL(out.pages.home.og["og:image"]).pathname + new URL(out.pages.home.og["og:image"]).search;
const appleHref = out.pages.home.icons.find((i) => i.startsWith("apple-touch-icon"))?.split(" ")[1];
const iconHref = out.pages.home.icons.find((i) => i.startsWith("icon "))?.split(" ")[1];
for (const path of ["/opengraph-image", ogPath, "/apple-icon", appleHref, "/icon.svg", iconHref, "/sitemap.xml", "/robots.txt", "/manifest.webmanifest", "/Abhiraj_Govind_Resume.pdf", "/favicon.ico", "/work/proving-ground/opengraph-image"]) {
  if (!path) continue;
  const r = await get(BASE + path);
  const entry = { status: r.status, type: r.type, bytes: r.buf.length, cache: r.cache };
  if (r.type?.includes("png")) entry.size = pngSize(r.buf);
  if (r.type?.includes("svg")) {
    const s = r.buf.toString("utf8");
    entry.svg = { viewBox: s.match(/viewBox="([^"]+)"/)?.[1], width: s.match(/<svg[^>]*width="([^"]+)"/)?.[1], height: s.match(/<svg[^>]*height="([^"]+)"/)?.[1] };
  }
  if (/xml|text\/plain|json/.test(r.type ?? "")) entry.body = r.buf.toString("utf8");
  out.assets[path] = entry;
  console.log(`\n${path} → ${r.status} ${r.type} ${r.buf.length}B ${entry.size ? JSON.stringify(entry.size) : ""}${entry.svg ? JSON.stringify(entry.svg) : ""}`);
  if (entry.body) console.log(entry.body.slice(0, 1200));
}

// Is the host that every absolute URL points at reachable?
try {
  const r = await fetch(out.pages.home.og["og:image"], { signal: AbortSignal.timeout(3000) });
  out.ogImageAbsoluteReachable = r.status;
} catch (e) {
  out.ogImageAbsoluteReachable = `unreachable (${e.cause?.code ?? e.message})`;
}
console.log("\nog:image absolute URL as published:", out.pages.home.og["og:image"], "→", out.ogImageAbsoluteReachable);

// Sitemap
const sm = out.assets["/sitemap.xml"].body;
const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
out.sitemap = { wellFormed: sm.startsWith("<?xml") && sm.includes("<urlset") && sm.trim().endsWith("</urlset>"), locs, lastmod: [...sm.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]) };
out.sitemap.statusViaLocalServer = {};
for (const l of locs) {
  const u = new URL(l);
  out.sitemap.statusViaLocalServer[u.pathname] = (await get(BASE + u.pathname)).status;
}
console.log("\nsitemap:", JSON.stringify(out.sitemap));

// Every page's social image as published (absolute URL), fetched as-is.
out.socialImages = {};
for (const [name, p] of Object.entries(out.pages)) {
  const row = {};
  for (const key of ["og:image", "twitter:image"]) {
    const url = [].concat(p.og[key] ?? [])[0];
    if (!url) {
      row[key] = "(none)";
      continue;
    }
    try {
      const r = await get(url);
      const size = r.type?.includes("png") ? pngSize(r.buf) : null;
      row[key] = `${url} → ${r.status} ${r.type} ${size ? size.width + "×" + size.height : ""}`;
    } catch (e) {
      row[key] = `${url} → unreachable (${e.cause?.code ?? e.message})`;
    }
  }
  row.alt = p.og["og:image:alt"] ?? "(none)";
  row.twitterCard = p.og["twitter:card"] ?? "(none)";
  out.socialImages[name] = row;
}
console.log("\nsocial images:", JSON.stringify(out.socialImages, null, 1));

// First request for slugs this server has never seen (soft-404 check), then a repeat.
out.freshSlugs = {};
const nonce = Date.now().toString(36);
for (const path of [`/work/probe-${nonce}`, `/work/probe-${nonce}`, `/work/AGENT-EVAL-HARNESS-${nonce}`, "/work/AGENT-EVAL-HARNESS", "/work/Proving-Ground", `/work/task-triad-${nonce}/`]) {
  const r = await get(BASE + path);
  const html = r.buf.toString("utf8");
  out.freshSlugs[`${path}${out.freshSlugs[path] ? " (repeat)" : ""}`] = `${r.status}${r.location ? " → " + r.location : ""} ${/__next_error__/.test(html) ? "error-shell" : "full-html"} lang=${html.match(/<html[^>]*lang="([^"]+)"/)?.[1] ?? "-"} title=${html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "-"} robots=${html.match(/<meta name="robots" content="([^"]+)"/)?.[1] ?? "-"}`;
}
console.log("\nfresh slugs:", JSON.stringify(out.freshSlugs, null, 1));

// Status codes / redirects
out.status = {};
for (const path of ["/work/does-not-exist", "/nope", "/work/proving-ground/", "/work/PROVING-GROUND", "/work/multimodal-rag", "/api/contact", "/#work"]) {
  const r = await get(BASE + path);
  out.status[path] = `${r.status}${r.location ? " → " + r.location : ""}`;
}
console.log("\nstatus:", JSON.stringify(out.status));

// Internal link crawl (every href found on the five pages).
for (const h of allHrefs) {
  if (/^(mailto:|https?:\/\/(?!localhost))/.test(h)) {
    out.crawl[h] = "external";
    continue;
  }
  const u = new URL(h, BASE + "/");
  if (u.hash && (u.pathname === "/" || h.startsWith("#"))) {
    const id = u.hash.slice(1);
    const html = (await get(BASE + u.pathname)).buf.toString("utf8");
    out.crawl[h] = html.includes(`id="${id}"`) ? "anchor ok" : "ANCHOR MISSING";
    continue;
  }
  out.crawl[h] = String((await get(BASE + u.pathname)).status);
}
console.log("\ncrawl:", JSON.stringify(out.crawl, null, 1));
save("seo.json", out);
