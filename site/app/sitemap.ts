import type { MetadataRoute } from "next";
import { CITIES, PROJECTS, POSTS, SERVICES } from "@/lib/data";

const BASE = process.env.NEXT_PUBLIC_SITE_URL || "https://mclarenpainting.com";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const staticRoutes = [
    { url: `${BASE}/`,          priority: 1.0, changeFrequency: "weekly" as const },
    { url: `${BASE}/quote`,     priority: 0.95, changeFrequency: "monthly" as const },
    { url: `${BASE}/services`,  priority: 0.9, changeFrequency: "monthly" as const },
    { url: `${BASE}/portfolio`, priority: 0.85, changeFrequency: "weekly" as const },
    { url: `${BASE}/reviews`,   priority: 0.85, changeFrequency: "weekly" as const },
    { url: `${BASE}/about`,     priority: 0.8, changeFrequency: "monthly" as const },
    { url: `${BASE}/blog`,      priority: 0.8, changeFrequency: "weekly" as const },
    { url: `${BASE}/contact`,   priority: 0.75, changeFrequency: "yearly" as const },
  ].map((r) => ({ ...r, lastModified: now }));

  // Service pages
  const serviceRoutes = Object.keys(SERVICES).map((slug) => ({
    url: `${BASE}/services/${slug}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.85,
  }));

  // City pages — SEO slugs
  const citySlugs = (CITIES as Array<{ name: string }>).map((c) =>
    c.name.toLowerCase().replace(/\s+/g, "-"),
  );
  const cityRoutes = citySlugs.map((slug) => ({
    url: `${BASE}/painters-in-${slug}-va`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: 0.9,
  }));

  // Project detail pages
  const projectRoutes = (PROJECTS as Array<{ id: string }>).map((p) => ({
    url: `${BASE}/portfolio/${p.id}`,
    lastModified: now,
    changeFrequency: "yearly" as const,
    priority: 0.65,
  }));

  // Blog posts
  const postRoutes = (POSTS as Array<{ id: string }>).map((p) => ({
    url: `${BASE}/blog/${p.id}`,
    lastModified: now,
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [...staticRoutes, ...serviceRoutes, ...cityRoutes, ...projectRoutes, ...postRoutes];
}
