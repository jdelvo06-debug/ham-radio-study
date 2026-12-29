import { StructuredData } from "./structured-data";
import { site } from "./site";
import { Dashboard } from "./learn";
export const metadata = {
  title: "Free US Technician Course & Practice Exams · Ham Radio Study Buddy",
};
export default function Page() {
  return (
    <>
      <StructuredData
        data={{
          "@type": "WebSite",
          name: "Ham Radio Study Buddy",
          url: site + "/",
          inLanguage: "en-US",
        }}
      />
      <Dashboard />
    </>
  );
}
