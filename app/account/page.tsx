import Account from "./panel";
export const metadata = { title: "Account", robots: { index: false } };
export default function Page() {
  return <Account google={process.env.STUDY_GOOGLE === "enabled"} />;
}
