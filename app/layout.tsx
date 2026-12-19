import { cookies } from "next/headers";
import "@fontsource-variable/manrope";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./style.css";
import Station from "./station";
export const dynamic = "force-dynamic";
export const metadata = {
  title: {
    default: "Ham Radio Study Buddy",
    template: "%s · Ham Radio Study Buddy",
  },
  description:
    "A free, independent US Technician course with interactive radio labs.",
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jar = await cookies();
  const signed = ["study-", "__Host-study-"].some((p) => jar.has(p + "active"));
  return (
    <html lang="en">
      <body>
        <Station
          signed={signed}
          support={!process.env.VERCEL}
          google={process.env.STUDY_GOOGLE === "enabled"}
        >
          {children}
        </Station>
      </body>
    </html>
  );
}
