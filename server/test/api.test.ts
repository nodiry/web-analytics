import { afterAll, beforeAll, expect, test } from "bun:test";
import mongoose from "mongoose";

const ORIGIN = "http://localhost:5173";
const db = `analytics_test_${crypto.randomUUID().slice(0, 8)}`;
const DB = `${process.env.TEST_MONGO ?? "mongodb://127.0.0.1:27017"}/${db}`;
process.env.DB = DB;

let api: ReturnType<typeof Bun.spawn>;
let log = "";
const PORT = 20_000 + Math.floor(Math.random() * 10_000);
const BASE = `http://127.0.0.1:${PORT}`;

beforeAll(async () => {
  api = Bun.spawn(["bun", "index.ts"], {
    cwd: `${import.meta.dir}/..`,
    env: { ...process.env, DB, PORT: String(PORT), ORIGIN, NODE_ENV: "test", RESEND_API_KEY: "", MAX_WEBSITES: "2", MAX_CODES_PER_DAY: "30" },
    stdout: "pipe",
    stderr: "inherit",
  });
  void (async () => {
    for await (const chunk of api.stdout as ReadableStream<Uint8Array>) log += new TextDecoder().decode(chunk);
  })();
  for (let i = 0; i < 100 && !(await fetch(`${BASE}/health`).catch(() => null))?.ok; i++) await Bun.sleep(100);
  await mongoose.connect(DB);
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  api.kill();
});

let ip = 0;
async function call(method: string, path: string, body?: unknown, cookie = "", from = `10.0.0.${++ip}`) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "content-type": "application/json", origin: ORIGIN, "x-real-ip": from, cookie },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json().catch(() => null)) as any, headers: res.headers };
}
const codeFor = (email: string) => log.split("\n").findLast((l) => l.includes(`for ${email}:`))!.slice(-6);
const wrong = (code: string) => (code === "000000" ? "111111" : "000000");

async function account(name: string) {
  const email = `${name}@example.com`;
  const { body } = await call("POST", "/auth/signup", { email, username: name });
  const res = await call("POST", "/auth/verify", { ticket: body.ticket, code: codeFor(email) });
  expect(res.status).toBe(200);
  return { email, cookie: res.headers.get("set-cookie")!.split(";")[0]!, user: res.body.user };
}

test("signs up, signs out and signs in with a code", async () => {
  const a = await account("alice");
  expect(a.user.username).toBe("alice");
  expect((await call("GET", "/web/", undefined, a.cookie)).status).toBe(200);
  await call("POST", "/auth/logout", {}, a.cookie);
  expect((await call("GET", "/web/", undefined, a.cookie)).status).toBe(401);
  const { body } = await call("POST", "/auth/signin", { email: "ALICE@example.com" });
  expect((await call("POST", "/auth/verify", { ticket: body.ticket, code: codeFor(a.email) })).status).toBe(200);
});

test("a code works once, and dies after five wrong tries", async () => {
  const b = await account("bob");
  const first = (await call("POST", "/auth/signin", { email: b.email })).body;
  const code = codeFor(b.email);
  const both = await Promise.all([1, 2].map(() => call("POST", "/auth/verify", { ticket: first.ticket, code })));
  expect(both.map((r) => r.status).sort()).toEqual([200, 410]);

  const second = (await call("POST", "/auth/signin", { email: b.email })).body;
  const good = codeFor(b.email);
  for (let left = 4; left >= 0; left--) {
    const res = await call("POST", "/auth/verify", { ticket: second.ticket, code: wrong(good) });
    expect([res.status, res.body.left]).toEqual([401, left]);
  }
  expect((await call("POST", "/auth/verify", { ticket: second.ticket, code: good })).status).toBe(410);
});

test("an expired code is refused", async () => {
  const c = await account("carol");
  const { body } = await call("POST", "/auth/signin", { email: c.email });
  await mongoose.connection.collection("codes").updateMany({ email: c.email }, { $set: { expires_at: new Date(0) } });
  expect((await call("POST", "/auth/verify", { ticket: body.ticket, code: codeFor(c.email) })).status).toBe(410);
});

test("no account is created before the code is confirmed", async () => {
  await call("POST", "/auth/signup", { email: "ghost@example.com", username: "ghost" });
  expect((await call("POST", "/auth/signin", { email: "ghost@example.com" })).body.error).toBe("no-account");
});

test("limits codes per email and per address", async () => {
  const d = await account("dave");
  const statuses = [];
  for (let i = 0; i < 5; i++) statuses.push((await call("POST", "/auth/signin", { email: d.email })).status);
  expect(statuses).toEqual([200, 200, 200, 200, 429]);
});

test("every private route needs a session", async () => {
  for (const [method, path, body] of [
    ["GET", "/web/"], ["POST", "/web/", { url: "a.com" }], ["PUT", "/web/", { unique_key: "x", url: "a.com" }],
    ["PUT", "/web/renew", { unique_key: "x" }], ["DELETE", "/web/", { unique_key: "x" }], ["GET", "/metric/x/1"],
    ["PUT", "/auth/user", { firstname: "x", lastname: "y" }], ["DELETE", "/auth/user"],
  ] as const) expect([path, (await call(method, path, body)).status]).toEqual([path, 401]);
});

test("nobody can read or change someone else's website", async () => {
  const [e, m] = [await account("erin"), await account("mallory")];
  const { body } = await call("POST", "/web/", { url: "https://erin.com/?q=1" }, e.cookie);
  const { unique_key } = body.website;
  expect(body.website.url).toBe("https://erin.com");
  expect((await call("GET", `/metric/${unique_key}/1`, undefined, m.cookie)).status).toBe(404);
  expect((await call("PUT", "/web/", { unique_key, url: "evil.com" }, m.cookie)).status).toBe(404);
  expect((await call("PUT", "/web/renew", { unique_key }, m.cookie)).status).toBe(404);
  expect((await call("DELETE", "/web/", { unique_key }, m.cookie)).status).toBe(404);
  await call("DELETE", "/auth/user", undefined, m.cookie);
  expect((await call("GET", "/web/", undefined, e.cookie)).body.web).toHaveLength(1);
  expect((await call("GET", `/metric/${unique_key}/1`, undefined, e.cookie)).status).toBe(200);
});

test("refuses bad links, extra websites and injected queries", async () => {
  const f = await account("frank");
  expect((await call("POST", "/web/", { url: "javascript://x/%0aalert(1)" }, f.cookie)).body.error).toBe("invalid-url");
  expect((await call("POST", "/web/", { url: "one.com" }, f.cookie)).status).toBe(201);
  expect((await call("POST", "/web/", { url: "one.com" }, f.cookie)).status).toBe(409);
  expect((await call("POST", "/web/", { url: "two.com" }, f.cookie)).status).toBe(201);
  expect((await call("POST", "/web/", { url: "three.com" }, f.cookie)).body.error).toBe("too-many-websites");
  expect((await call("DELETE", "/web/", { unique_key: { $ne: "" } }, f.cookie)).status).toBe(400);
  expect((await call("POST", "/auth/signin", { email: { $ne: "" } })).status).toBe(400);
});

test("only the UI's own address may send cookies", async () => {
  const from = async (origin: string) =>
    (await fetch(`${BASE}/health`, { headers: { origin } })).headers.get("access-control-allow-origin");
  expect(await from(ORIGIN)).toBe(ORIGIN);
  expect(await from("https://evil.example")).not.toBe("https://evil.example");
});

test("turns visits into metrics and keeps the ones that arrive meanwhile", async () => {
  const g = await account("grace");
  const { unique_key } = (await call("POST", "/web/", { url: "grace.com" }, g.cookie)).body.website;
  const { computeMetrics } = await import("../middleware/metric");
  const visit = (session_id: string, url: string, ms: number) => ({
    unique_key, session_id, url, referrer: "direct", country: "South Korea", deviceType: "mobile", loadTime: 100, timestamp: new Date(Date.now() + ms),
  });
  await mongoose.connection.collection("tracks").insertMany([
    visit("a", "https://grace.com/", -30_000), visit("a", "https://grace.com/x", -10_000), visit("b", "https://grace.com/", -5_000), visit("c", "https://grace.com/", 60_000),
  ]);
  await computeMetrics();
  const { metrics } = (await call("GET", `/metric/${unique_key}/1`, undefined, g.cookie)).body;
  expect(metrics).toHaveLength(1);
  expect(metrics[0]).toMatchObject({ totalVisits: 3, uniqueVisitors: 2, avgSessionDuration: 10, bounceRate: 50, avgLoadTime: 100, deviceStats: { mobile: 2, desktop: 0 } });
  expect(metrics[0].pages[0]).toMatchObject({ url: "https://grace.com/", visits: 2 });
  expect(await mongoose.connection.collection("tracks").countDocuments({ unique_key })).toBe(1);
  expect((await call("GET", "/web/", undefined, g.cookie)).body.web[0].stats.total_visits).toBe(3);
});
