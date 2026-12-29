import { StructuredData } from "../structured-data";
import { site } from "../site";
import { Course } from "../learn";
export const metadata = {
  description:
    "Explore all 35 US Technician lessons by topic, from licensing and on-air procedure to circuits, antennas and safety. Each lesson includes a worked example.",
  title: "Technician course",
};
export default function Page() {
  return (
    <>
      <StructuredData
        data={{
          "@type": "Course",
          name: "US Technician ham radio course",
          url: site + "/course",
          description: metadata.description,
          inLanguage: "en-US",
          isAccessibleForFree: true,
          provider: {
            "@type": "Organization",
            name: "Ham Radio Study Buddy",
            url: site + "/",
          },
        }}
      />
      <Course />
    </>
  );
}
