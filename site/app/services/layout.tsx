import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Painting services — interior, exterior, commercial, repairs",
  description:
    "Full-service painting for Northern Virginia homes and businesses. Interior, exterior, commercial, carpentry, deck & fence. Licensed & insured.",
  alternates: { canonical: "/services" },
};

export default function ServicesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
