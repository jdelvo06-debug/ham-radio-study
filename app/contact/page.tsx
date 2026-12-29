import { RouteLink } from "../route-link";
export const metadata = {
  description:
    "Contact Ham Radio Study Buddy for help with the course, accessibility or an account.",
  title: "Contact",
};
export default function Page() {
  return (
    <div className="narrow">
      <h1>Contact</h1>
      <section className="panel plan">
        <p>
          For access, accessibility help, corrections or privacy questions,
          email <a href="mailto:support@dronewire.org">support@dronewire.org</a>
          . Include a lesson or question number when reporting a study issue.
          Never send passwords, confirmation codes, login links or backup files.
        </p>
      </section>
      <RouteLink href="/account">Account</RouteLink>
    </div>
  );
}
