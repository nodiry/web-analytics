import { randomInt } from "crypto";
import { Elysia, status, t } from "elysia";
import { env } from "../config/env";
import { endSession, hash, newToken, startSession, withAuth } from "../middleware/auth";
import { sendCode } from "../middleware/mail";
import { Dev } from "../models/dev";
import { Code, Session } from "../models/login";
import { Metric } from "../models/metric";
import { Track } from "../models/track";
import { Website } from "../models/website";

const HOUR_MS = 3_600_000;
const CODE_MINUTES = 10;
const CODE_TRIES = 5;
const CODES_PER_HOUR = { email: 5, ip: 15 };

const Email = t.String({ format: "email", maxLength: 200 });
const Username = t.String({ pattern: "^[A-Za-z][A-Za-z0-9_]{2,19}$" });

type Server = { requestIP(request: Request): { address: string } | null } | null;
const ipOf = (request: Request, server: Server) =>
  request.headers.get("x-real-ip") ?? server?.requestIP(request)?.address ?? "unknown";

async function startCode(ip: string, email: string, username?: string) {
  const hour = { $gt: new Date(Date.now() - HOUR_MS) };
  const [byEmail, byIp, today] = await Promise.all([
    Code.countDocuments({ email, created_at: hour }),
    Code.countDocuments({ ip, created_at: hour }),
    Code.countDocuments({ created_at: { $gt: new Date(Date.now() - 24 * HOUR_MS) } }),
  ]);
  if (byEmail >= CODES_PER_HOUR.email || byIp >= CODES_PER_HOUR.ip || today >= env.MAX_CODES_PER_DAY)
    return status(429, { error: "too-many", retryAfter: 3600 });

  const ticket = newToken();
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  await Code.create({
    _id: hash(ticket),
    code_hash: hash(ticket + code),
    email,
    username,
    ip,
    expires_at: new Date(Date.now() + CODE_MINUTES * 60_000),
  });
  if (!(await sendCode(email, code, CODE_MINUTES))) return status(502, { error: "mail-failed" });
  return { ticket, minutes: CODE_MINUTES };
}

const isDuplicate = (e: unknown) => (e as { code?: number }).code === 11000;

export default new Elysia({ prefix: "/auth" })
  .post(
    "/signup",
    async ({ body, request, server }) => {
      const email = body.email.toLowerCase();
      const username = body.username.toLowerCase();
      if (await Dev.exists({ email })) return status(409, { error: "email-taken" });
      if (await Dev.exists({ username })) return status(409, { error: "username-taken" });
      return startCode(ipOf(request, server), email, username);
    },
    { body: t.Object({ email: Email, username: Username }) },
  )
  .post(
    "/signin",
    async ({ body, request, server }) => {
      const email = body.email.toLowerCase();
      if (!(await Dev.exists({ email }))) return status(404, { error: "no-account" });
      return startCode(ipOf(request, server), email);
    },
    { body: t.Object({ email: Email }) },
  )
  .post(
    "/verify",
    async ({ body, set }) => {
      const _id = hash(body.ticket);
      const row = await Code.findOneAndUpdate(
        { _id, used: false, tries: { $lt: CODE_TRIES }, expires_at: { $gt: new Date() } },
        { $inc: { tries: 1 } },
        { new: true },
      );
      if (!row) return status(410, { error: "expired" });
      if (row.code_hash !== hash(body.ticket + body.code))
        return status(401, { error: "wrong-code", left: CODE_TRIES - row.tries });
      // Only one of two parallel requests with the right code gets past this line
      if (!(await Code.updateOne({ _id, used: false }, { used: true })).modifiedCount)
        return status(410, { error: "expired" });

      if (row.username)
        await Dev.create({ email: row.email, username: row.username }).catch((e) => {
          if (!isDuplicate(e)) throw e;
        });
      const user = await Dev.findOne({ email: row.email });
      if (!user) return status(409, { error: "username-taken" });
      await startSession(user._id, set.headers);
      return { user, web: await Website.find({ dev: user._id }) };
    },
    { body: t.Object({ ticket: t.String({ maxLength: 100 }), code: t.String({ pattern: "^[0-9]{6}$" }) }) },
  )
  .post("/logout", async ({ request, set }) => {
    await endSession(request, set.headers);
    return { ok: true };
  })
  .use(withAuth)
  .put(
    "/user",
    async ({ user, body }) => {
      user.set({ ...body, modified_at: new Date() });
      await user.save();
      return { user };
    },
    { body: t.Object({ firstname: t.String({ maxLength: 50 }), lastname: t.String({ maxLength: 50 }) }) },
  )
  .delete("/user", async ({ user, request, set }) => {
    const unique_key = { $in: await Website.distinct("unique_key", { dev: user._id }) };
    await Promise.all([Metric.deleteMany({ unique_key }), Track.deleteMany({ unique_key })]);
    await Website.deleteMany({ dev: user._id });
    await Session.deleteMany({ dev: user._id });
    await user.deleteOne();
    await endSession(request, set.headers);
    return { ok: true };
  });
