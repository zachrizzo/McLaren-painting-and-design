import { ALL_REVIEWS, BUSINESS } from "@/lib/data";

const BASE = process.env.NEXT_PUBLIC_SITE_URL || "https://mclarenpainting.com";
const CONTEXT = "https://schema.org";
const BUSINESS_ID = `${BASE}/#business`;
const LOGO_URL = `${BASE}/img/logo-mclaren-transparent.png`;

const SERVICE_AREA_CITIES = [
  "Reston",
  "McLean",
  "Arlington",
  "Fairfax",
  "Vienna",
  "Herndon",
  "Great Falls",
  "Oakton",
  "Falls Church",
  "Tysons",
];

type JsonLdNode = Record<string, unknown>;

function absUrl(path?: string) {
  if (!path) return undefined;
  if (path.startsWith("http")) return path;
  return `${BASE}${path.startsWith("/") ? "" : "/"}${path}`;
}

function toIsoDate(input?: string) {
  if (!input) return undefined;
  const parsed = new Date(input);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString().slice(0, 10);
}

const AGGREGATE_RATING = (() => {
  const reviews = ALL_REVIEWS as Array<{ rating: number }>;
  if (!reviews.length) return null;
  const average = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
  return {
    "@type": "AggregateRating",
    ratingValue: average.toFixed(2),
    reviewCount: String(reviews.length),
    bestRating: "5",
    worstRating: "1",
  };
})();

export function JsonLd({ data }: { data: JsonLdNode | JsonLdNode[] }) {
  const entries = Array.isArray(data) ? data : [data];
  return (
    <>
      {entries.map((entry, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(entry) }}
        />
      ))}
    </>
  );
}

export function websiteSchema() {
  return {
    "@context": CONTEXT,
    "@type": "WebSite",
    "@id": `${BASE}/#website`,
    name: BUSINESS.name,
    alternateName: BUSINESS.shortName,
    url: BASE,
    inLanguage: "en-US",
    publisher: { "@id": BUSINESS_ID },
  };
}

export function localBusinessSchema() {
  return {
    "@context": CONTEXT,
    "@type": "HomeAndConstructionBusiness",
    "@id": BUSINESS_ID,
    name: BUSINESS.name,
    alternateName: BUSINESS.shortName,
    description: BUSINESS.tagline,
    url: BASE,
    telephone: `+1-${BUSINESS.phone.replace(/-/g, "")}`,
    priceRange: "$$",
    email: BUSINESS.email,
    foundingDate: String(BUSINESS.foundedYear),
    image: LOGO_URL,
    logo: LOGO_URL,
    address: {
      "@type": "PostalAddress",
      streetAddress: BUSINESS.address.street,
      addressLocality: BUSINESS.address.city,
      addressRegion: BUSINESS.address.state,
      postalCode: BUSINESS.address.zip,
      addressCountry: "US",
    },
    areaServed: SERVICE_AREA_CITIES.map((name) => ({ "@type": "City", name })),
    openingHoursSpecification: [
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        opens: "07:00",
        closes: "18:00",
      },
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: "Saturday",
        opens: "08:00",
        closes: "14:00",
      },
    ],
    hasCredential: [
      {
        "@type": "EducationalOccupationalCredential",
        name: "Virginia DPOR Licensed Contractor",
        credentialCategory: "license",
        identifier: BUSINESS.license,
      },
    ],
    ...(AGGREGATE_RATING && { aggregateRating: AGGREGATE_RATING }),
  };
}

export function breadcrumbSchema(items: Array<{ name: string; url: string }>) {
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absUrl(item.url),
    })),
  };
}

export function serviceSchema(opts: {
  slug: string;
  serviceType: string;
  name: string;
  description: string;
  minPrice?: number;
  maxPrice?: number;
  url?: string;
  areaServed?: JsonLdNode;
}) {
  const serviceUrl = absUrl(opts.url ?? `/services/${opts.slug}`);
  const hasPriceRange = opts.minPrice !== undefined && opts.maxPrice !== undefined;
  return {
    "@context": CONTEXT,
    "@type": "Service",
    "@id": `${serviceUrl}#service`,
    url: serviceUrl,
    serviceType: opts.serviceType,
    name: opts.name,
    description: opts.description,
    provider: { "@id": BUSINESS_ID },
    areaServed: opts.areaServed ?? { "@type": "State", name: "Virginia" },
    ...(hasPriceRange && {
      offers: {
        "@type": "Offer",
        priceSpecification: {
          "@type": "PriceSpecification",
          priceCurrency: "USD",
          minPrice: String(opts.minPrice),
          maxPrice: String(opts.maxPrice),
        },
      },
    }),
  };
}

export function faqSchema(questions: Array<{ q: string; a: string }>) {
  return {
    "@context": CONTEXT,
    "@type": "FAQPage",
    mainEntity: questions.map(({ q, a }) => ({
      "@type": "Question",
      name: q,
      acceptedAnswer: { "@type": "Answer", text: a },
    })),
  };
}

export function reviewSchema(opts: {
  author: string;
  rating: number;
  body: string;
  datePublished?: string;
}) {
  return {
    "@context": CONTEXT,
    "@type": "Review",
    itemReviewed: { "@id": BUSINESS_ID },
    author: { "@type": "Person", name: opts.author },
    reviewBody: opts.body,
    reviewRating: {
      "@type": "Rating",
      ratingValue: String(opts.rating),
      bestRating: "5",
    },
    ...(opts.datePublished && { datePublished: opts.datePublished }),
  };
}

export function articleSchema(opts: {
  slug: string;
  title: string;
  description: string;
  datePublished?: string;
  image?: string;
  url?: string;
  type?: "Article" | "BlogPosting";
}) {
  const isoDate = toIsoDate(opts.datePublished);
  const pageUrl = absUrl(opts.url ?? `/blog/${opts.slug}`);
  return {
    "@context": CONTEXT,
    "@type": opts.type ?? "Article",
    headline: opts.title,
    description: opts.description,
    image: absUrl(opts.image),
    ...(isoDate && { datePublished: isoDate, dateModified: isoDate }),
    author: { "@type": "Organization", name: BUSINESS.name, url: BASE },
    publisher: {
      "@type": "Organization",
      name: BUSINESS.name,
      logo: { "@type": "ImageObject", url: LOGO_URL },
    },
    mainEntityOfPage: pageUrl,
  };
}
