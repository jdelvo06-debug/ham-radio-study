import { headers, cookies } from "next/headers";
import "@fontsource-variable/manrope";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./style.css";
import { publicSite, site } from "./site";
import { counterConfig } from "./count-config";
import { PublicCounts } from "./public-counts";
import Station from "./station";
export const dynamic = "force-dynamic";
export const metadata = {
  icons: { icon: "/icon.svg", apple: "/study-pack/icon-192.png" },
  metadataBase: new URL(site),
  alternates: { canonical: "./" },
  title: {
    default: "Ham Radio Study Buddy",
    template: "%s · Ham Radio Study Buddy",
  },
  description:
    "Study for the 2026–2030 US Technician ham radio exam with 35 free lessons, eight interactive radio labs and 409 practice questions. Start without an account.",
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const jar = await cookies();
  const signed = ["study-", "__Host-study-"].some((p) => jar.has(p + "active"));
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          nonce={(await headers()).get("x-nonce") ?? undefined}
          dangerouslySetInnerHTML={{
            __html:
              'try{document.documentElement.dataset.theme=localStorage.getItem("study-appearance")||"system"}catch{}',
          }}
        />
      </head>
      <body>
        <Station signed={signed} support={!process.env.VERCEL || publicSite}>
          {counterConfig() && <PublicCounts />}
          {children}
        </Station>
      </body>
    </html>
  );
}
