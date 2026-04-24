/**
 * Maps legacy page IDs (used internally by DesignApp.jsx components) to real URLs.
 * Used to bridge the inline-state-routed prototype to Next.js URL routing.
 */

export type NavSeed = {
  job?: string;
  zip?: string;
  projectId?: string;
  postId?: string;
};

const SERVICE_SLUGS = new Set(["interior", "exterior", "commercial", "repair", "deck"]);
const CITY_SLUGS = new Set([
  "reston",
  "mclean",
  "arlington",
  "fairfax",
  "vienna",
  "herndon",
  "great-falls",
  "oakton",
  "falls-church",
  "tysons",
]);

export function navIdToUrl(id: string, seed?: NavSeed | null): string {
  if (!id) return "/";
  if (id === "home") return "/";
  if (id === "quote") {
    const params = new URLSearchParams();
    if (seed?.job) params.set("job", seed.job);
    if (seed?.zip) params.set("zip", seed.zip);
    const qs = params.toString();
    return qs ? `/quote?${qs}` : "/quote";
  }
  if (id === "services") return "/services";
  if (id.startsWith("service-")) {
    const slug = id.replace("service-", "");
    return SERVICE_SLUGS.has(slug) ? `/services/${slug}` : "/services";
  }
  if (id === "portfolio") return "/portfolio";
  if (id === "project") {
    return seed?.projectId ? `/portfolio/${seed.projectId}` : "/portfolio";
  }
  if (id.startsWith("city-")) {
    const slug = id.replace("city-", "").toLowerCase();
    return CITY_SLUGS.has(slug) ? `/painters-in-${slug}-va` : "/";
  }
  if (id === "about") return "/about";
  if (id === "reviews") return "/reviews";
  if (id === "blog") return "/blog";
  if (id === "blog-article") return seed?.postId ? `/blog/${seed.postId}` : "/blog";
  if (id === "contact") return "/contact";
  if (id === "portal") return "/portal";
  if (id === "seo") return "/seo";
  // Fallback: treat as a path fragment
  return "/";
}

export const BRAND_ACCENT = "#f02e19";
