import { cors } from "@elysiajs/cors";
import { Elysia } from "elysia";
import mongoose from "mongoose";
import { env } from "./config/env";
import { startSchedule } from "./middleware/metric";
import authRoutes from "./routes/auth";
import metricRoutes from "./routes/metric";
import websiteRoutes from "./routes/website";

await mongoose.connect(env.DB);
await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
startSchedule();

new Elysia({ serve: { maxRequestBodySize: 16 * 1024 } })
  .onError(({ code, error, status }) => {
    if (code === "VALIDATION" || code === "PARSE") return status(400, { error: "invalid" });
    if (code === "NOT_FOUND") return status(404, { error: "not-found" });
    console.error(error);
    return status(500, { error: "server" });
  })
  .use(cors({ origin: env.ORIGIN, credentials: true, allowedHeaders: ["Content-Type"], methods: ["GET", "POST", "PUT", "DELETE"] }))
  .get("/health", () => (mongoose.connection.readyState === 1 ? { ok: true } : new Response(null, { status: 503 })))
  .use(authRoutes)
  .use(websiteRoutes)
  .use(metricRoutes)
  .listen(env.PORT);

console.log(`api on :${env.PORT}`);
