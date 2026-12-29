import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Ham Radio Study Buddy",
    short_name: "Study Buddy",
    description: "Study for the US Technician exam.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    theme_color: "#101317",
    background_color: "#101317",
    icons: [192, 512].map((size) => ({
      src: "/study-pack/icon-" + size + ".png",
      sizes: size + "x" + size,
      type: "image/png",
      purpose: "any",
    })),
  };
}
