export const BASE = (import.meta.env.VITE_BASE || "http://localhost:3003").replace(/\/*$/, "/");
// Without its own address, visits go to /t on the API
export const TRACK_URL = (import.meta.env.VITE_TRACK_URL || `${BASE}t`).replace(/\/+$/, "");
export const embedCode = (key: string) => `<script async src="${TRACK_URL}/embed.js?key=${key}"></script>`;
