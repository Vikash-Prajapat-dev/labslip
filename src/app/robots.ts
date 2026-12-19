import type { MetadataRoute } from "next";

// Only the landing page is meant to be found by search engines.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/$", disallow: "/" } };
}
