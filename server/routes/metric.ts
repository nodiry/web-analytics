import { Elysia, status, t } from "elysia";
import { withAuth } from "../middleware/auth";
import { Metric } from "../models/metric";
import { Website } from "../models/website";

const DAY_MS = 86_400_000;
const PERIOD_DAYS = { 1: 1, 2: 7, 3: 30, 4: null };

export default new Elysia({ prefix: "/metric" }).use(withAuth).get(
  "/:unique/:period",
  async ({ user, params }) => {
    if (!(await Website.exists({ unique_key: params.unique, dev: user._id }))) return status(404, { error: "not-found" });
    const days = PERIOD_DAYS[params.period];
    const since = days ? { timestamp: { $gte: new Date(Date.now() - days * DAY_MS) } } : {};
    return { metrics: await Metric.find({ unique_key: params.unique, ...since }).sort({ timestamp: 1 }).lean() };
  },
  {
    params: t.Object({
      unique: t.String({ maxLength: 40 }),
      period: t.Union([t.Literal("1"), t.Literal("2"), t.Literal("3"), t.Literal("4")]),
    }),
  },
);
