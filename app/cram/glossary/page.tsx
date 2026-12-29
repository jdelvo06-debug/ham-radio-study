import { Cram } from "../../cram";
export const metadata = {
  description:
    "Search amateur radio terms and abbreviations, then open a related Technician lesson for more context.",
  title: "Glossary · Cram sheet",
};
export default function Page() {
  return <Cram />;
}
