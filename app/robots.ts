import type { MetadataRoute } from "next";
import { publicSite, site } from "./site";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return publicSite
    ? {
        rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/auth/"] },
        sitemap: site + "/sitemap.xml",
      }
    : { rules: { userAgent: "*", disallow: "/" } };
}
