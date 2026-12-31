const { env: e } = process;

export const env = {
  PRODUCTION: e.NODE_ENV === "production",
  PORT: Number(e.PORT || 3003),
  DB: e.DB || "mongodb://localhost/Analytics",
  ORIGIN: e.ORIGIN || "http://localhost:5173",
  APP_NAME: e.APP_NAME || "Analytics",
  RESEND_API_KEY: e.RESEND_API_KEY,
  EMAIL_FROM: e.EMAIL_FROM,
  MAX_WEBSITES: Number(e.MAX_WEBSITES || 5),
  MAX_CODES_PER_DAY: Number(e.MAX_CODES_PER_DAY || 50),
  DATA_DAYS: Number(e.DATA_DAYS || 90),
};

if (env.PRODUCTION && !(env.RESEND_API_KEY && env.EMAIL_FROM && e.DB && e.ORIGIN))
  throw new Error("production needs DB, ORIGIN, RESEND_API_KEY and EMAIL_FROM");
