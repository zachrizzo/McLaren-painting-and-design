import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About McLaren Painting — Rob Simpson + crew",
  description:
    "Rob Simpson founded McLaren Painting & Design in 2005 in Reston, VA. W-2 employed crew, same leads every job, 20 years of DMV reputation.",
  alternates: { canonical: "/about" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
