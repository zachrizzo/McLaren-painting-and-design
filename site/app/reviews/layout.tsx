import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reviews — McLaren Painting & Design",
  description:
    "Real reviews from Reston, McLean, Arlington, Fairfax, Vienna customers. Verified Google, Nextdoor, and Houzz testimonials.",
  alternates: { canonical: "/reviews" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
