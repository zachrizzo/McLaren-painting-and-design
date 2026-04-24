// Extracted from components/design/DesignApp.jsx
// JSON-LD schema templates + the SCHEMA_EXAMPLES index used by the /seo page.

export const SCHEMA_LOCAL_BUSINESS = `{
  "@context": "https://schema.org",
  "@type": "HomeAndConstructionBusiness",
  "@id": "https://mclarenpainting.com/#business",
  "name": "McLaren Painting & Design",
  "alternateName": "McLaren Painting",
  "image": "https://mclarenpainting.com/img/og-default.jpg",
  "logo": "https://mclarenpainting.com/img/logo.png",
  "url": "https://mclarenpainting.com",
  "telephone": "+1-703-587-2670",
  "priceRange": "$$",
  "email": "hello@mclarenpainting.com",
  "foundingDate": "2005",
  "address": {
    "@type": "PostalAddress",
    "streetAddress": "337 Elden Street, Suite 104",
    "addressLocality": "Herndon",
    "addressRegion": "VA",
    "postalCode": "20170",
    "addressCountry": "US"
  },
  "geo": { "@type": "GeoCoordinates", "latitude": 38.9695, "longitude": -77.3861 },
  "areaServed": [
    { "@type": "City", "name": "Reston" },
    { "@type": "City", "name": "McLean" },
    { "@type": "City", "name": "Arlington" },
    { "@type": "City", "name": "Fairfax" },
    { "@type": "City", "name": "Vienna" },
    { "@type": "City", "name": "Herndon" },
    { "@type": "City", "name": "Great Falls" }
  ],
  "openingHoursSpecification": [
    { "@type": "OpeningHoursSpecification", "dayOfWeek": ["Monday","Tuesday","Wednesday","Thursday","Friday"], "opens": "07:00", "closes": "18:00" },
    { "@type": "OpeningHoursSpecification", "dayOfWeek": "Saturday", "opens": "08:00", "closes": "14:00" }
  ],
  "sameAs": [
    "https://www.google.com/maps/place/mclaren-painting",
    "https://www.houzz.com/pro/mclaren-painting",
    "https://nextdoor.com/pages/mclaren-painting",
    "https://www.facebook.com/mclarenpainting"
  ],
  "aggregateRating": {
    "@type": "AggregateRating",
    "ratingValue": "4.9",
    "reviewCount": "340",
    "bestRating": "5"
  },
  "hasCredential": [
    { "@type": "EducationalOccupationalCredential", "name": "Virginia Class A Contractor License", "credentialCategory": "license", "identifier": "VA-2705-14328A" },
    { "@type": "EducationalOccupationalCredential", "name": "EPA Lead-Safe Certified Firm", "credentialCategory": "certification" }
  ]
}`;

export const SCHEMA_SERVICE = `{
  "@context": "https://schema.org",
  "@type": "Service",
  "serviceType": "Interior House Painting",
  "provider": { "@id": "https://mclarenpainting.com/#business" },
  "areaServed": { "@type": "State", "name": "Virginia" },
  "name": "Interior Painting — Northern Virginia",
  "description": "Whole-house interior painting with cabinet-grade prep and a three-year workmanship warranty.",
  "offers": {
    "@type": "Offer",
    "priceSpecification": {
      "@type": "PriceSpecification",
      "priceCurrency": "USD",
      "minPrice": "2400",
      "maxPrice": "18000"
    }
  },
  "hasOfferCatalog": {
    "@type": "OfferCatalog",
    "name": "Interior painting services",
    "itemListElement": [
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Single room repaint" } },
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Whole-home repaint" } },
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Cabinet refinishing" } },
      { "@type": "Offer", "itemOffered": { "@type": "Service", "name": "Trim and crown molding" } }
    ]
  }
}`;

export const SCHEMA_FAQ = `{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "How much does it cost to paint the interior of a house in Northern Virginia?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "A whole-home interior repaint in Northern Virginia typically runs $6,500–$14,000 for a 4-bedroom home, depending on ceiling height, trim complexity, and prep required. Our instant-quote tool gives a real range in 60 seconds."
      }
    },
    {
      "@type": "Question",
      "name": "Do you use subcontractors?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "No. Every McLaren job is completed by our W-2 employees. The same crew lead is on site from walkthrough to walk-out."
      }
    },
    {
      "@type": "Question",
      "name": "How long does an exterior paint job last in Virginia?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "Properly prepped exterior paint on HardiePlank lasts 10–15 years in Northern Virginia; cedar siding 7–10 years; stucco 12–18 years. Prep, not paint, is the variable."
      }
    }
  ]
}`;

export const SCHEMA_REVIEW = `{
  "@context": "https://schema.org",
  "@type": "Review",
  "itemReviewed": { "@id": "https://mclarenpainting.com/#business" },
  "author": { "@type": "Person", "name": "Jennifer K." },
  "datePublished": "2025-03-14",
  "reviewBody": "Quote came in at 11:42am. Rob showed up Thursday. Crew started Monday. Done by Friday. Unreal.",
  "reviewRating": { "@type": "Rating", "ratingValue": "5", "bestRating": "5" }
}`;

export const SCHEMA_BREADCRUMB = `{
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Home",     "item": "https://mclarenpainting.com/" },
    { "@type": "ListItem", "position": 2, "name": "Services", "item": "https://mclarenpainting.com/services" },
    { "@type": "ListItem", "position": 3, "name": "Interior Painting", "item": "https://mclarenpainting.com/services/interior-painting" }
  ]
}`;

export const SCHEMA_EXAMPLES = [
  { key: 'LocalBusiness',  label: 'LocalBusiness (global — in root layout)', body: SCHEMA_LOCAL_BUSINESS, use: 'Inject once in the root <head>. Sitewide. This is the single highest-impact piece of structured data for a local service business.' },
  { key: 'Service',        label: 'Service (per service page)',               body: SCHEMA_SERVICE,        use: 'One per /services/* page. Adjust serviceType and price range per service.' },
  { key: 'FAQPage',        label: 'FAQPage (service + city pages)',           body: SCHEMA_FAQ,            use: 'Each service page and city page should expose 4–6 questions. Mirror real questions from the quote tool and contact form.' },
  { key: 'Review',         label: 'Review (individual — on reviews page)',    body: SCHEMA_REVIEW,         use: 'Do NOT put individual Review schema on every page. AggregateRating goes sitewide (inside LocalBusiness); individual Review entities go only on /reviews.' },
  { key: 'BreadcrumbList', label: 'BreadcrumbList (every sub-page)',          body: SCHEMA_BREADCRUMB,     use: 'Every page deeper than root. Enables the gray breadcrumb line under the SERP title.' },
];
