import maxmind, { type CountryResponse } from "maxmind";
import { MongoClient } from "mongodb";

const PORT = Number(process.env.PORT || 3001);
const MAX_PER_DAY = Number(process.env.MAX_VISITS_PER_DAY || 10_000);
const SITE_TTL_MS = 60_000;
const MAX_CACHED_SITES = 10_000;

const client = await new MongoClient(process.env.DB || "mongodb://localhost/Analytics").connect();
const db = client.db();
const geo = await maxmind.open<CountryResponse>("./geoip.mmdb");

// A random key costs one lookup, then the answer is remembered for a minute
const sites = new Map<string, { exists: boolean; until: number }>();
async function siteExists(unique_key: string) {
  const cached = sites.get(unique_key);
  if (cached && cached.until > Date.now()) return cached.exists;
  const exists = Boolean(await db.collection("websites").findOne({ unique_key }, { projection: { _id: 1 } }));
  if (sites.size >= MAX_CACHED_SITES) sites.clear();
  sites.set(unique_key, { exists, until: Date.now() + SITE_TTL_MS });
  return exists;
}

let day = "";
const visits = new Map<string, number>();
function underDailyLimit(key: string) {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) {
    day = today;
    visits.clear();
  }
  const n = (visits.get(key) ?? 0) + 1;
  visits.set(key, n);
  return n <= MAX_PER_DAY;
}

const deviceOf = (ua: string) => (/Tablet|iPad/i.test(ua) ? "tablet" : /Mobi|Android/i.test(ua) ? "mobile" : "desktop");
const countryOf = (ip: string | null | undefined) =>
  (ip && maxmind.validate(ip) && geo.get(ip)?.country?.names?.en) || "Unknown";
const text = (v: unknown, max: number, fallback: string) => (typeof v === "string" && v ? v.slice(0, max) : fallback);

// Query strings can hold tokens and emails, so only the page address is kept
function pageOf(v: unknown, fallback: string) {
  const url = typeof v === "string" ? URL.parse(v) : null;
  return url && /^https?:$/.test(url.protocol) ? (url.origin + url.pathname).slice(0, 300) : fallback;
}

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });

Bun.serve({
  port: PORT,
  maxRequestBodySize: 4096,
  routes: {
    "/health": async () => json({ ok: Boolean(await db.command({ ping: 1 })) }),
    "/embed.js": new Response(await Bun.file("./embed.js").text(), {
      headers: { "Content-Type": "text/javascript; charset=utf-8", "Cache-Control": "public, max-age=3600" },
    }),
    "/:key": {
      OPTIONS: () => new Response(null, { status: 204, headers: cors }),
      POST: async (req, server) => {
        const { key } = req.params;
        const data = (await req.json().catch(() => null)) as Record<string, unknown> | null;
        if (!data || typeof data !== "object") return json({ error: "invalid" }, 400);
        if (!/^[0-9a-f]{16}$/.test(key) || !(await siteExists(key))) return json({ error: "not-found" }, 404);
        if (!underDailyLimit(key)) return json({ error: "too-many" }, 429);

        const loadTime = Number(data.loadTime);
        await db.collection("tracks").insertOne({
          unique_key: key,
          url: pageOf(data.url, "unknown"),
          referrer: pageOf(data.referrer, "direct"),
          loadTime: loadTime > 0 && loadTime < 600_000 ? loadTime : 0,
          session_id: text(data.session_id, 40, "unknown-session"),
          deviceType: deviceOf(req.headers.get("user-agent") ?? ""),
          country: countryOf(req.headers.get("x-real-ip") ?? server.requestIP(req)?.address),
          timestamp: new Date(),
        });
        return json({ ok: true });
      },
    },
  },
  fetch: () => json({ error: "not-found" }, 404),
  error(e) {
    console.error(e);
    return json({ error: "server" }, 500);
  },
});

console.log(`traffic on :${PORT}`);
