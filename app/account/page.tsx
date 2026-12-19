import { publicSite } from "../site";
import Account from "./panel";
export const metadata = { title: "Account", robots: { index: false } };
export default function Page() {
  return (
    <Account
      preview={!publicSite}
      google={process.env.STUDY_GOOGLE === "enabled"}
    />
  );
}
