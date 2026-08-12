import type { Metadata } from "next";
import { JsonLd, breadcrumbSchema, faqSchema, serviceSchema } from "@/components/seo/json-ld";
import { BUSINESS } from "@/lib/data";

type Props = { children: React.ReactNode; params: { city: string } };

type CityFaq = { q: string; a: string };

const CITY_SLUGS = [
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
];

function slugToName(slug: string): string {
  return slug
    .split("-")
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}

function buildCityFaqs(name: string): CityFaq[] {
  return [
    {
      q: `Do you serve all of ${name}, VA?`,
      a: `Yes — McLaren Painting & Design has been painting homes and businesses in ${name} since ${BUSINESS.foundedYear}. Interior, exterior, commercial, drywall repair, and deck staining.`,
    },
    {
      q: `How fast can you get a quote to me in ${name}?`,
      a: `Most ${name} quotes come back within a few hours. Use the instant quote tool for an estimate in 60 seconds, or text/call ${BUSINESS.phone} and Rob will reply same day.`,
    },
    {
      q: `Are you licensed and insured in Virginia?`,
      a: `Yes. ${BUSINESS.license} and $2M general liability through ${BUSINESS.insurer}. Certificate of insurance available on request to any address in ${name}.`,
    },
    {
      q: `What does interior painting cost in ${name}, VA?`,
      a: `Single rooms typically run $400–$1,800. A 3-bedroom whole-home repaint in ${name} usually lands $7K–$14K depending on prep, ceilings, and trim. Use our instant quote for a real number on your specific home.`,
    },
    {
      q: `Do you offer a warranty on work in ${name}?`,
      a: `Three-year workmanship warranty on exteriors and twelve months on interiors. We come back to fix anything that fails — no charge, no argument.`,
    },
  ];
}

export function generateStaticParams(): Array<{ city: string }> {
  return CITY_SLUGS.map((city) => ({ city }));
}

export function generateMetadata({ params }: Props): Metadata {
  const name = slugToName(params.city);
  const title = `Painters in ${name}, VA`;
  const description = `Licensed, insured painting crew serving ${name}, Virginia. Interior, exterior, commercial, repair. Get an instant quote — Rob gets texted, typical reply in an hour.`;
  return {
    title,
    description,
    alternates: { canonical: `/painters-in-${params.city}-va` },
    openGraph: { title, description, type: "website" },
  };
}

export default function Layout({ children, params }: Props) {
  const name = slugToName(params.city);
  return (
    <>
      {children}
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: "Home", url: "/" },
            { name: `Painters in ${name}, VA`, url: `/painters-in-${params.city}-va` },
          ]),
          serviceSchema({
            slug: params.city,
            serviceType: "House Painting",
            name: `House painting in ${name}, VA`,
            description: `Professional residential and commercial painting services in ${name}, Virginia.`,
            minPrice: 400,
            maxPrice: 25000,
            url: `/painters-in-${params.city}-va`,
            areaServed: {
              "@type": "City",
              name,
              address: {
                "@type": "PostalAddress",
                addressRegion: "VA",
                addressCountry: "US",
              },
            },
          }),
          faqSchema(buildCityFaqs(name)),
        ]}
      />
    </>
  );
}
