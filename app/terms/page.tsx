import { RouteLink } from "../route-link";
export const metadata = { title: "Terms of use" };
export default function Page() {
  return (
    <div className="narrow">
      <h1>Terms of use</h1>
      <section className="panel plan">
        <p>
          Free, independent educational practice for the US Technician exam.
          This service is unaffiliated with the FCC, NCVEC or ARRL. It does not
          issue licenses, administer official exams or guarantee a pass. Confirm
          current FCC rules and your authorization before transmitting. Get
          qualified help for electrical and antenna safety.
        </p>
        <p>
          Use only your own invitation and account. Do not abuse the service or
          share passwords or codes. The private preview may change or stop.
          Export regular backups. Guest study is free. The preview is intended
          for adults.
        </p>
        <p>
          NCVEC pool questions and figures are public domain. Original lessons,
          software and illustrations are copyright their creators. Third-party
          works retain their licenses.
        </p>
      </section>
      <RouteLink href="/account">Account</RouteLink>
    </div>
  );
}
