import { BUSINESS } from "@/lib/data";

const BASE = process.env.NEXT_PUBLIC_SITE_URL || "https://mclarenpainting.com";

/**
 * Server component — emits one or more JSON-LD <script> tags for Schema.org structured data.
 * Use in the root layout for sitewide LocalBusiness, and in per-page layouts
 * for page-specific Service / FAQPage / Review / BreadcrumbList entries.
 */
export function JsonLd({ data }: { data: Record<string, unknown> | Array<Record<string, unknown>> }) {
  const entries = Array.isArray(data) ? data : [data];
  return (
    <>
      {entries.map((entry, i) => (
        <script
          key={i}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(entry) }}
        />
      ))}
    </>
  );
}

export function localBusinessSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "HomeAndConstructionBusiness",
    "@id": `${BASE}/#business`,
    name: BUSINESS.name,
    alternateName: BUSINESS.shortName,
    description: BUSINESS.tagline,
    url: BASE,
    telephone: `+1-${BUSINESS.phone.replace(/-/g, "")}`,
    priceRange: "$$",
    email: BUSINESS.email,
    foundingDate: String(BUSINESS.foundedYear),
    image: `${BASE}/img/logo-mclaren-transparent.png`,
    logo: `${BASE}/img/logo-mclaren-transparent.png`,
    address: {
      "@type": "PostalAddress",
      streetAddress: BUSINESS.address.street,
      addressLocality: BUSINESS.address.city,
      addressRegion: BUSINESS.address.state,
      postalCode: BUSINESS.address.zip,
      addressCountry: "US",
    },
    areaServed: [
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
    ].map((c) => ({ "@type": "City", name: c })),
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
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: "4.9",
      reviewCount: "127",
      bestRating: "5",
    },
  };
}

export function breadcrumbSchema(items: Array<{ name: string; url: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: item.url.startsWith("http") ? item.url : `${BASE}${item.url}`,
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
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${BASE}/services/${opts.slug}#service`,
    serviceType: opts.serviceType,
    name: opts.name,
    description: opts.description,
    provider: { "@id": `${BASE}/#business` },
    areaServed: { "@type": "State", name: "Virginia" },
    ...(opts.minPrice && opts.maxPrice
      ? {
          offers: {
            "@type": "Offer",
            priceSpecification: {
              "@type": "PriceSpecification",
              priceCurrency: "USD",
              minPrice: String(opts.minPrice),
              maxPrice: String(opts.maxPrice),
            },
          },
        }
      : {}),
  };
}

export function faqSchema(qa: Array<{ q: string; a: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: qa.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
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
    "@context": "https://schema.org",
    "@type": "Review",
    itemReviewed: { "@id": `${BASE}/#business` },
    author: { "@type": "Person", name: opts.author },
    reviewBody: opts.body,
    reviewRating: {
      "@type": "Rating",
      ratingValue: String(opts.rating),
      bestRating: "5",
    },
    ...(opts.datePublished ? { datePublished: opts.datePublished } : {}),
  };
}

export function articleSchema(opts: {
  slug: string;
  title: string;
  description: string;
  datePublished?: string;
  image?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: opts.title,
    description: opts.description,
    image: opts.image ? (opts.image.startsWith("http") ? opts.image : `${BASE}${opts.image}`) : undefined,
    datePublished: opts.datePublished,
    author: { "@type": "Organization", name: BUSINESS.name, url: BASE },
    publisher: {
      "@type": "Organization",
      name: BUSINESS.name,
      logo: { "@type": "ImageObject", url: `${BASE}/img/logo-mclaren-transparent.png` },
    },
    mainEntityOfPage: `${BASE}/blog/${opts.slug}`,
  };
}
