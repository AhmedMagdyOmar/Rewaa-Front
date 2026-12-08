import type { MetadataRoute } from "next";

// app.rewaaedu.com is the logged-in dashboard; nothing here should be crawled.
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", disallow: "/" }] };
}
