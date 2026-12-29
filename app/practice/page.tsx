import { Practice } from "../practice";
export const metadata = {
  description:
    "Build a practice set or flashcard deck from the US Technician question pool. Choose a topic and set size, then review your answers.",
  title: "Practice and flashcards",
};
export default function Page() {
  return <Practice />;
}
