import { StructuredData } from "../../structured-data";
import { site } from "../../site";
import { notFound } from "next/navigation";
import { course } from "../../course";
import { plates } from "../../illustrations";
import pool from "../../questions.json";
import { Lesson } from "../../lesson";
type Props = { params: Promise<{ group: string }> };
async function lesson({ params }: Props) {
  const { group } = await params;
  return course.find((g) => g.id === group) ?? notFound();
}
export async function generateMetadata(props: Props) {
  const g = await lesson(props);
  return { title: g.id + " · " + g.title, description: g.first };
}
export default async function Page(props: Props) {
  const g = await lesson(props);
  return (
    <>
      <StructuredData
        data={{
          "@type": "LearningResource",
          name: g.id + " · " + g.title,
          url: site + "/course/" + g.id,
          inLanguage: "en-US",
          learningResourceType: "Lesson",
          isAccessibleForFree: true,
          isPartOf: {
            "@type": "Course",
            name: "US Technician ham radio course",
            url: site + "/course",
          },
        }}
      />
      <Lesson
        g={g}
        rows={pool.filter((q) => q.id.startsWith(g.id))}
        plate={plates[g.id]}
      />
    </>
  );
}
