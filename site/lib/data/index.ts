// Barrel re-exports for all content data modules
// These are the canonical sources of truth for editable content.
// When a CMS is added later (Payload/Sanity), these become async fetchers.

export { PORTFOLIO } from "./portfolio-strip";
export { REVIEWS } from "./reviews";
export { CITIES } from "./cities";
export { WAGE_BY_ZIP_PREFIX } from "./wage-by-zip";
export { ROOM_PRESETS } from "./room-presets";
export { SURFACE_PRESETS } from "./surface-presets";
export { SERVICES } from "./services";
export { CITY_DATA } from "./city-data";
export { CITY_REVIEWS } from "./city-reviews";
export { PROJECTS } from "./projects";
export { CREW } from "./crew";
export { ALL_REVIEWS } from "./all-reviews";
export { POSTS } from "./posts";
export { SEO_PAGES } from "./seo-pages";
export { SCHEMA_EXAMPLES } from "./schema-examples";

// ─────────────────────────────────────────────────────────────────────────────
// Business constants — single source of truth for NAP (Name/Address/Phone)
// Must match Google Business Profile exactly.
// ─────────────────────────────────────────────────────────────────────────────

export const BUSINESS = {
  name: "McLaren Painting & Design, LLC",
  shortName: "McLaren Painting",
  tagline: "Painting, done right. On time.",
  phone: "703-587-2670",
  phoneHref: "tel:17035872670",
  email: "rsimpson@mclarenpainting.com",
  address: {
    street: "2478 Ridgehampton Court",
    city: "Reston",
    state: "VA",
    zip: "20191",
  },
  license: "DPOR #2705179336",
  sccId: "S3762210",
  insurer: "Nationwide",
  foundedYear: 2005,
  markets: ["DMV", "Orlando", "Phoenix"] as const,
  serviceAreaStates: ["VA", "MD", "DC"] as const,
  domain: "mclarenpainting.com",
  legalDomain: "mclarenpaintinganddesign.com",
} as const;
