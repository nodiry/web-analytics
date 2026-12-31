import mongoose from "mongoose";
import { env } from "../config/env";

// Metric Schema: Stores aggregated data at 15-minute intervals
const metricSchema = new mongoose.Schema({
    unique_key: { type: String, required: true }, // Matches website's unique key
    timestamp: { type: Date, required: true, expires: env.DATA_DAYS * 86_400 }, // 15-min interval start time
    totalVisits: { type: Number, default: 0 },
    uniqueVisitors: { type: Number, default: 0 },
    avgSessionDuration: { type: Number, default: 0 }, // New: Average session duration in seconds
    bounceRate: { type: Number, default: 0 }, // New: Bounce rate percentage
    avgLoadTime: { type: Number, default: 0 },
    pages: [{ url: String, visits: Number }],
    referrers: [{ referrer: String, count: Number }],
    deviceStats: {
      desktop: { type: Number, default: 0 }, // New: Desktop users count
      mobile: { type: Number, default: 0 }, // New: Mobile users count
      tablet: { type: Number, default: 0 }, // New: Tablet users count
    },
    geoDistribution: [{ country: String, visits: Number }], // New: Visitors per country
  });

metricSchema.index({ unique_key: 1, timestamp: 1 });

export const Metric = mongoose.model("Metric", metricSchema);
