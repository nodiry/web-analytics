import { createHash, randomBytes } from "crypto";
import { Elysia, status } from "elysia";
import type { Types } from "mongoose";
import { env } from "../config/env";
import { Dev } from "../models/dev";
import { Session } from "../models/login";

const COOKIE = "s";
const HOUR_MS = 3_600_000;
const SESSION_MS = 72 * HOUR_MS;

export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");
const expiry = () => new Date(Date.now() + SESSION_MS);

type Headers = Record<string, string | number | string[] | undefined>;
const setCookie = (headers: Headers, token: string, seconds: number) => {
  headers["set-cookie"] = `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${env.PRODUCTION ? "; Secure" : ""}`;
};
export const tokenOf = (request: Request) =>
  request.headers.get("cookie")?.match(new RegExp(`(?:^|; )${COOKIE}=([A-Za-z0-9_-]{43})(?:;|$)`))?.[1];

export async function startSession(dev: Types.ObjectId, headers: Headers) {
  const token = newToken();
  await Session.create({ _id: hash(token), dev, expires_at: expiry() });
  setCookie(headers, token, SESSION_MS / 1000);
}

export async function endSession(request: Request, headers: Headers) {
  const token = tokenOf(request);
  if (token) await Session.deleteOne({ _id: hash(token) });
  setCookie(headers, "", 0);
}

export const withAuth = new Elysia({ name: "auth" }).resolve({ as: "scoped" }, async ({ request, set }) => {
  const token = tokenOf(request);
  const session = token && (await Session.findOne({ _id: hash(token), expires_at: { $gt: new Date() } }));
  const user = session && (await Dev.findById(session.dev));
  if (!user) return status(401, { error: "unauthorized" });
  if (session.expires_at.getTime() < Date.now() + SESSION_MS - HOUR_MS) {
    await Session.updateOne({ _id: session._id }, { expires_at: expiry() });
    setCookie(set.headers, token, SESSION_MS / 1000);
  }
  return { user };
});
