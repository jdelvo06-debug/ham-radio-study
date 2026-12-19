import { RouteLink } from "./route-link";
export const metadata = { title: "Page unavailable" };
export default function NotFound() {
  return (
    <section className="narrow panel plan">
      <code>STUDY BUDDY / 404</code>
      <h1>Off frequency</h1>
      <p>
        We couldn’t find this page or lesson. Check the address or choose a
        lesson from the course.
      </p>
      <div className="actions">
        <RouteLink href="/" className="primary">
          Back to dashboard
        </RouteLink>
        <RouteLink href="/course">Browse lessons</RouteLink>
        <RouteLink href="/settings">Progress backups</RouteLink>
      </div>
    </section>
  );
}
