import { publicSite } from "./site";

// Server only. The dedicated role and transaction pooler port are fixed.
// No fallback to the account API key or a privileged database connection.
export function counterConfig() {
  const host = process.env.STUDY_COUNT_HOST;
  const password = process.env.STUDY_COUNT_PASSWORD;
  const project = process.env.STUDY_URL?.match(
    /^https:\/\/([a-z0-9]{20})\.supabase\.co$/,
  )?.[1];
  if (
    !publicSite ||
    process.env.STUDY_COUNTS !== "enabled" ||
    !password ||
    !project ||
    !host ||
    !/^aws-\d+-[a-z0-9-]+\.pooler\.supabase\.com$/.test(host)
  )
    return null;
  return { host, password, username: "study_counter." + project };
}
