import { ExamView } from "../study";
export const metadata = {
  description:
    "Take a free 35-question US Technician practice exam. Choose a time limit and review missed questions after you finish.",
  title: "Practice exam",
};
export default function Page() {
  return <ExamView />;
}
