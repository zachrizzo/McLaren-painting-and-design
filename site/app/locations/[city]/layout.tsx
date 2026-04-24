import type { Metadata } from "next";
import { JsonLd, breadcrumbSchema, serviceSchema } from "@/components/seo/json-ld";

type Props = { children: React.ReactNode; params: { city: string } };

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
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
}

export function generateStaticParams() {
  return CITY_SLUGS.map((city) => ({ city }));
}

export function generateMetadata({ params }: Props): Metadata {
  const name = slugToName(params.city);
  const title = `Painters in ${name}, VA — McLaren Painting & Design`;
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
          }),
        ]}
      />
    </>
  );
}
