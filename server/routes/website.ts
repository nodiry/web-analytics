import { randomBytes } from "crypto";
import { Elysia, status, t } from "elysia";
import { env } from "../config/env";
import { withAuth } from "../middleware/auth";
import { updateStats } from "../middleware/metric";
import { Metric } from "../models/metric";
import { Track } from "../models/track";
import { Website } from "../models/website";

const Key = t.String({ maxLength: 40 });
const Details = { url: t.String({ minLength: 1, maxLength: 200 }), desc: t.Optional(t.String({ maxLength: 200 })) };
const HOST = /^[a-z0-9.-]+(:\d+)?$/i;

// Only http links are kept, the dashboard turns this into an href
function cleanUrl(input: string) {
  const text = input.trim();
  const url = URL.parse(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`);
  if (!url || !/^https?:$/.test(url.protocol) || !HOST.test(url.host)) return null;
  return (url.origin + url.pathname).replace(/\/$/, "");
}

export default new Elysia({ prefix: "/web" })
  .use(withAuth)
  .get("/", async ({ user }) => ({ web: await Website.find({ dev: user._id }) }))
  .post(
    "/",
    async ({ user, body }) => {
      const url = cleanUrl(body.url);
      if (!url) return status(400, { error: "invalid-url" });
      if (await Website.exists({ dev: user._id, url })) return status(409, { error: "website-exists" });
      if ((await Website.countDocuments({ dev: user._id })) >= env.MAX_WEBSITES)
        return status(403, { error: "too-many-websites" });
      const unique_key = randomBytes(8).toString("hex");
      return status(201, { website: await Website.create({ dev: user._id, url, desc: body.desc, unique_key }) });
    },
    { body: t.Object(Details) },
  )
  .put(
    "/",
    async ({ user, body }) => {
      const url = cleanUrl(body.url);
      if (!url) return status(400, { error: "invalid-url" });
      const website = await Website.findOneAndUpdate(
        { unique_key: body.unique_key, dev: user._id },
        { url, desc: body.desc ?? "", modified_at: new Date() },
        { new: true },
      );
      return website ? { website } : status(404, { error: "not-found" });
    },
    { body: t.Object({ unique_key: Key, ...Details }) },
  )
  .put(
    "/renew",
    async ({ user, body }) => {
      if (!(await Website.exists({ unique_key: body.unique_key, dev: user._id }))) return status(404, { error: "not-found" });
      return { website: await updateStats(body.unique_key) };
    },
    { body: t.Object({ unique_key: Key }) },
  )
  .delete(
    "/",
    async ({ user, body: { unique_key } }) => {
      if (!(await Website.findOneAndDelete({ unique_key, dev: user._id }))) return status(404, { error: "not-found" });
      await Promise.all([Metric.deleteMany({ unique_key }), Track.deleteMany({ unique_key })]);
      return { ok: true };
    },
    { body: t.Object({ unique_key: Key }) },
  );
