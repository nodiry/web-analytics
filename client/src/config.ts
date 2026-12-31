export const BASE = import.meta.env.VITE_BASE || "http://localhost:3003/";
export const TRACK_URL = (import.meta.env.VITE_TRACK_URL || "http://localhost:3001").replace(/\/+$/, "");

export const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

export const endpoints = {
  signup: `${BASE}auth/signup`,
  signin: `${BASE}auth/signin`,
  twoauth: `${BASE}auth/twoauth`,
  profile: `${BASE}auth/user`,
  forgot: `${BASE}auth/forgot`,
  logout: `${BASE}auth/logout`,
  metrics: `${BASE}metric/`,
  website: `${BASE}web/`,
  websiteRenew: `${BASE}web/renew`,
  googleSignin: `${BASE}auth/google/signin`,
  googleSignup: `${BASE}auth/google/signup`,
};
