import { questions } from "../../bank";
import { Cram } from "../../cram";
export const metadata = { title: "Question index · Cram sheet" };
export default function Page() {
  return <Cram questions={questions} />;
}
