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
    <Lesson
      g={g}
      rows={pool.filter((q) => q.id.startsWith(g.id))}
      plate={plates[g.id]}
    />
  );
}
