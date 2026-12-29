import { RouteLink } from "../route-link";
export const metadata = {
  description:
    "Learn how to request deletion of your Ham Radio Study Buddy account and saved progress.",
  title: "Request account deletion",
};
export default function Page() {
  return (
    <div className="narrow">
      <h1>Request account deletion</h1>
      <section className="panel plan">
        <p>
          Export progress in Settings first. Email{" "}
          <a href="mailto:support@dronewire.org?subject=Ham%20Radio%20Study%20Buddy%20deletion">
            support@dronewire.org
          </a>{" "}
          from your account address and request deletion of your Ham Radio Study
          Buddy account. We will verify ownership before removing the account,
          synced work and associated activity dates. Never include a password or
          code.
        </p>
        <p>
          Deletion cannot be undone. Aggregate counts remain. After signing out,
          clear site data on each device to remove cached copies. This also
          removes guest work and unfinished exams. Delete exported files
          separately. Resetting progress alone does not delete an account.
        </p>
      </section>
      <RouteLink href="/account">Account</RouteLink>
    </div>
  );
}
