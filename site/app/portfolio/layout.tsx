import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Painting portfolio — recent McLaren jobs in DMV",
  description:
    "Real photos from real McLaren jobs across Reston, McLean, Arlington, Fairfax, Vienna, Herndon, and Great Falls. Before, after, and the details.",
  alternates: { canonical: "/portfolio" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
