import type { Metadata } from "next";
import { JsonLd, breadcrumbSchema, reviewSchema } from "@/components/seo/json-ld";
import { ALL_REVIEWS } from "@/lib/data";

type Review = { name: string; rating: number; body: string; src?: string };

const reviews = ALL_REVIEWS as Array<Review>;

export const metadata: Metadata = {
  title: "Customer reviews",
  description:
    "Real reviews from Reston, McLean, Arlington, Fairfax, Vienna customers. Verified Google, Nextdoor, and Houzz testimonials.",
  alternates: { canonical: "/reviews" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <JsonLd
        data={[
          breadcrumbSchema([
            { name: "Home", url: "/" },
            { name: "Reviews", url: "/reviews" },
          ]),
          ...reviews.map(({ name, rating, body }) =>
            reviewSchema({ author: name, rating, body }),
          ),
        ]}
      />
    </>
  );
}
