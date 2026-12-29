import { questions } from "../../bank";
import { Cram } from "../../cram";
export const metadata = {
  description:
    "Search the 409 questions in the 2026–2030 Technician pool by question ID or topic and open the associated lesson.",
  title: "Question index · Cram sheet",
};
export default function Page() {
  return <Cram questions={questions} />;
}
