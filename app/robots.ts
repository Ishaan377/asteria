import type { MetadataRoute } from "next";

/** The front page and the sample can be found. Students' own pages and studies can't. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/app", "/api", "/pilot", "/login"] } };
}
