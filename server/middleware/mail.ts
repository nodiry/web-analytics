import { env } from "../config/env";

const TIMEOUT_MS = 10_000;

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export async function sendCode(to: string, code: string, minutes: number) {
  if (!env.RESEND_API_KEY) {
    console.log(`login code for ${to}: ${code}`);
    return true;
  }
  const app = escapeHtml(env.APP_NAME);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [to],
      subject: `${code} is your ${env.APP_NAME} code`,
      text: `Your ${env.APP_NAME} code is ${code}. It works for ${minutes} minutes.\n\nIf you did not ask for it, ignore this email.`,
      html: `<div style="font-family:system-ui,sans-serif;max-width:420px;margin:0 auto;padding:32px 24px;background:#111827;color:#ffffff;border-radius:16px"><p style="margin:0 0 24px;font-size:20px;font-weight:800">${app}</p><p style="margin:0 0 12px">Your code:</p><p style="margin:0 0 24px;font-size:40px;font-weight:800;letter-spacing:8px">${code}</p><p style="margin:0;color:#9ca3af">It works for ${minutes} minutes. If you did not ask for it, ignore this email.</p></div>`,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => null);
  if (res?.ok) return true;
  console.error("resend", res?.status, (await res?.text())?.slice(0, 300));
  return false;
}
