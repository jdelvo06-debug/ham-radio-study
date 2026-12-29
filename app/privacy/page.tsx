import { counterConfig } from "../count-config";
import { CountChoice } from "../count-choice";
import { RouteLink } from "../route-link";
export const metadata = {
  description:
    "Compare local guest saves with account sync. Learn what Ham Radio Study Buddy stores and how to control your study data.",
  title: "Privacy",
};
export default function Page() {
  return (
    <div className="narrow">
      <h1>Privacy</h1>
      <section className="panel plan">
        <h2>Guest or account</h2>
        <p>
          Guest progress stays in your browser unless you export it or choose to
          import it. Clearing browser data can erase work. Account sessions use
          essential HttpOnly cookies. Signed-in progress is cached on this
          device even after sign-out. Use a personal device. Clear site data
          after exporting and syncing if you share it.
        </p>
        <h2>Public page counts</h2>
        <p>
          When enabled, we count views of selected public pages for guests and
          signed-in learners together. A new page load from outside the site or
          a direct visit can count as an arrival. We keep daily totals
          indefinitely in Supabase without a visitor ID, tracking cookie, page
          address, search text, referrer or study data. We cannot count distinct
          people. Account, settings, exam and active practice sessions are
          excluded. We skip counts when your browser signals Do Not Track or
          Global Privacy Control. Hosting providers still process normal network
          requests.
        </p>
        <p>
          {counterConfig()
            ? "Public counts are enabled here."
            : "Public counts are off on this site."}{" "}
          When enabled, counts are allowed by default. You can opt out without
          affecting study or sync. We store only the opt-out preference in this
          browser. Clearing site data resets that choice. Opting out stops
          future counts here and cannot remove a view from past totals.
        </p>
        <CountChoice />
        <h2>Offline study and display</h2>
        <p>
          This browser remembers the selected theme. If you download the course,
          public lessons, practice material, labs and artwork are stored
          separately from progress. Removing the download leaves saves intact.
          Offline study sends no page counts. Account verification requires a
          connection.
        </p>
        <h2>What we store</h2>
        <p>
          Supabase handles email, verification, optional Google identity and
          account progress. If you choose Google sign-in, Google shares your
          email and basic profile with Supabase to identify your account.
          Lessons, position, practice answers, card schedules, bookmarks and
          completed exams sync. Unfinished exams stay on the device. Settings
          exports can include exam answers and deadlines. Keep your files
          private.
        </p>
        <p>
          We keep daily confirmed signup counts by method and study activity
          dates. We do not sell data or use advertising trackers. Resend
          delivers account mail without click or open tracking. Vercel hosts the
          site. These providers may retain security logs including IP addresses.
          External sites have their own policies.
        </p>
        <p>
          We keep account data until deletion. Anonymized daily counts remain.
          Provider backups and security logs can persist under provider
          retention policies. Contact support to access, correct or delete data.
          Use Settings to export a copy.
        </p>
      </section>
      <RouteLink href="/account">Account</RouteLink>
    </div>
  );
}
