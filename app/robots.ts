import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api", "/dev-auth-check"],
    },
    sitemap: "https://unihopefoundation.org/sitemap.xml",
  };
}