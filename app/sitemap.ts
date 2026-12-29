import type { MetadataRoute } from "next";
import { course } from "./outline";
import { site } from "./site";
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    "/",
    "/course",
    ...course.map((g) => "/course/" + g.id),
    "/practice",
    "/exam",
    "/labs",
    "/labs/wavelength",
    "/labs/ohms-law",
    "/labs/circuit-explorer",
    "/labs/repeater",
    "/labs/antenna",
    "/labs/swr",
    "/labs/multipath",
    "/cram",
    "/cram/bands",
    "/cram/glossary",
    "/cram/questions",
    "/resources",
    "/privacy",
    "/terms",
    "/contact",
    "/deletion",
  ].map((path) => ({ url: site + path }));
}
