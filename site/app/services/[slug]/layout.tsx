import type { Metadata } from "next";
import { JsonLd, breadcrumbSchema, serviceSchema } from "@/components/seo/json-ld";
import { SERVICES } from "@/lib/data";

type Props = { children: React.ReactNode; params: { slug: string } };

const SERVICE_META: Record<string, { title: string; description: string; serviceType: string; min: number; max: number }> = {
  interior: {
    title: "Interior painting in Northern Virginia",
    description: "Whole-home or single-room interior painting. Professional prep, premium paints, same crew start to finish.",
    serviceType: "Interior House Painting",
    min: 400,
    max: 18000,
  },
  exterior: {
    title: "Exterior painting in Northern Virginia",
    description: "Exterior paint that lasts. HardiePlank, cedar, stucco, brick. Proper prep, premium coatings, 12-month warranty.",
    serviceType: "Exterior House Painting",
    min: 3500,
    max: 28000,
  },
  commercial: {
    title: "Commercial painting — offices, retail, apartments",
    description: "After-hours and weekend painting for Northern Virginia businesses. Clean, on-time, insured.",
    serviceType: "Commercial Painting",
    min: 2500,
    max: 120000,
  },
  repair: {
    title: "Drywall repair & carpentry — DMV",
    description: "Patch, mud, caulk, replace trim, fix damage before paint. Full-service painters who handle prep the right way.",
    serviceType: "Drywall Repair and Carpentry",
    min: 250,
    max: 8000,
  },
  deck: {
    title: "Deck & fence staining — Northern Virginia",
    description: "Power wash, sand, stain, seal. Multi-year protection from DMV weather. Cedar, pressure-treated, composite.",
    serviceType: "Deck and Fence Staining",
    min: 800,
    max: 6500,
  },
};

export function generateStaticParams() {
  return Object.keys(SERVICES).map((slug) => ({ slug }));
}

export function generateMetadata({ params }: Props): Metadata {
  const m = SERVICE_META[params.slug];
  if (!m) return {};
  return {
    title: m.title,
    description: m.description,
    alternates: { canonical: `/services/${params.slug}` },
    openGraph: { title: m.title, description: m.description },
  };
}

export default function Layout({ children, params }: Props) {
  const m = SERVICE_META[params.slug];
  if (!m) return <>{children}</>;
  return (
    <>
      {children}
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: "Home", url: "/" },
            { name: "Services", url: "/services" },
            { name: m.title, url: `/services/${params.slug}` },
          ]),
          serviceSchema({
            slug: params.slug,
            serviceType: m.serviceType,
            name: m.title,
            description: m.description,
            minPrice: m.min,
            maxPrice: m.max,
          }),
        ]}
      />
    </>
  );
}
