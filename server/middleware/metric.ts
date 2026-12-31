import cron from "node-cron";
import { Metric } from "../models/metric";
import { Track } from "../models/track";
import { Website } from "../models/website";

const TOP = 20;

const top = (match: object, field: string, name: string) =>
  Track.aggregate<{ _id: string; rows: Record<string, string | number>[] }>([
    { $match: match },
    { $group: { _id: { key: "$unique_key", value: `$${field}` }, n: { $sum: 1 } } },
    { $sort: { n: -1 } },
    { $group: { _id: "$_id.key", rows: { $push: { [name]: "$_id.value", [name === "referrer" ? "count" : "visits"]: "$n" } } } },
    { $project: { rows: { $slice: ["$rows", TOP] } } },
  ]);

const deviceCount = (device: string) => ({ $sum: { $cond: [{ $eq: ["$device", device] }, 1, 0] } });

export async function computeMetrics() {
  const now = new Date();
  const match = { timestamp: { $lt: now } };
  const [sites, pages, referrers, countries] = await Promise.all([
    Track.aggregate([
      { $match: match },
      {
        $group: {
          _id: { key: "$unique_key", session: "$session_id" },
          start: { $min: "$timestamp" },
          end: { $max: "$timestamp" },
          device: { $first: "$deviceType" },
          events: { $sum: 1 },
          load: { $sum: "$loadTime" },
        },
      },
      {
        $group: {
          _id: "$_id.key",
          totalVisits: { $sum: "$events" },
          uniqueVisitors: { $sum: 1 },
          avgSessionDuration: { $avg: { $divide: [{ $subtract: ["$end", "$start"] }, 1000] } },
          bounced: { $sum: { $cond: [{ $eq: ["$events", 1] }, 1, 0] } },
          load: { $sum: "$load" },
          desktop: deviceCount("desktop"),
          mobile: deviceCount("mobile"),
          tablet: deviceCount("tablet"),
        },
      },
    ]),
    top(match, "url", "url"),
    top({ ...match, referrer: { $ne: "" } }, "referrer", "referrer"),
    top(match, "country", "country"),
  ]);

  const rowsOf = (list: typeof pages, key: string) => list.find((d) => d._id === key)?.rows ?? [];
  await Metric.insertMany(
    sites.map((s) => ({
      unique_key: s._id,
      timestamp: now,
      totalVisits: s.totalVisits,
      uniqueVisitors: s.uniqueVisitors,
      avgSessionDuration: s.avgSessionDuration,
      bounceRate: (s.bounced / s.uniqueVisitors) * 100,
      avgLoadTime: s.load / s.totalVisits,
      pages: rowsOf(pages, s._id),
      referrers: rowsOf(referrers, s._id),
      geoDistribution: rowsOf(countries, s._id),
      deviceStats: { desktop: s.desktop, mobile: s.mobile, tablet: s.tablet },
    })),
  );
  await Track.deleteMany(match);
  for (const s of sites) await updateStats(s._id);
}

const DAY_MS = 86_400_000;

export async function updateStats(unique_key: string) {
  const metrics = await Metric.find({ unique_key }).lean();
  const visitsSince = (days: number) =>
    metrics.reduce((n, m) => (m.timestamp.getTime() >= Date.now() - days * DAY_MS ? n + m.totalVisits : n), 0);
  const sum = (pick: (m: (typeof metrics)[number]) => number) => metrics.reduce((n, m) => n + pick(m), 0);
  const count = metrics.length || 1;

  const pages = new Map<string, number>();
  const referrers = new Map<string, number>();
  for (const m of metrics) {
    for (const p of m.pages) if (p.url) pages.set(p.url, (pages.get(p.url) ?? 0) + (p.visits ?? 0));
    for (const r of m.referrers) if (r.referrer) referrers.set(r.referrer, (referrers.get(r.referrer) ?? 0) + (r.count ?? 0));
  }
  const ranked = (map: Map<string, number>) => [...map].sort((a, b) => b[1] - a[1]).slice(0, TOP);

  return Website.findOneAndUpdate(
    { unique_key },
    {
      modified_at: new Date(),
      stats: {
        total_visits: sum((m) => m.totalVisits),
        monthly_visits: visitsSince(30),
        daily_visits: visitsSince(1),
        unique_visitors: sum((m) => m.uniqueVisitors),
        avg_session_duration: sum((m) => m.avgSessionDuration) / count,
        bounce_rate: sum((m) => m.bounceRate) / count,
        top_referrers: ranked(referrers).map(([referrer, count]) => ({ referrer, count })),
        device_distribution: {
          desktop: sum((m) => m.deviceStats?.desktop ?? 0),
          mobile: sum((m) => m.deviceStats?.mobile ?? 0),
          tablet: sum((m) => m.deviceStats?.tablet ?? 0),
        },
        pages: ranked(pages).map(([path, visits]) => ({ path, visits })),
      },
    },
    { new: true },
  );
}

export const startSchedule = () =>
  cron.schedule("*/15 * * * *", () => computeMetrics().catch((e) => console.error("metrics", e)));
