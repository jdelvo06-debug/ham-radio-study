// Only the canonical production deployment can accept public accounts.
export const site = "https://hamradiostudy.org";
export const publicSite =
  process.env.VERCEL_ENV === "production" && process.env.STUDY_ORIGIN === site;
