import type { Metadata } from "next";
import { JsonLd, breadcrumbSchema } from "@/components/seo/json-ld";

export const metadata: Metadata = {
  title: "Get an instant painting quote in 60 seconds",
  description:
    "Real price range on screen before you leave. Enter your address, pick rooms, get a confirmed range. Rob gets texted — typical reply within the hour.",
  alternates: { canonical: "/quote" },
  openGraph: {
    title: "Instant painting quote — McLaren Painting",
    description: "Real price range in 60 seconds. DMV licensed & insured.",
  },
};

export default function QuoteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", url: "/" },
          { name: "Instant Quote", url: "/quote" },
        ])}
      />
    </>
  );
}
