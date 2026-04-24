import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "McLaren Journal — painting costs, prep tips, DMV-specific guides",
  description:
    "Honest cost breakdowns, prep guides, and painter-grade advice — written from real McLaren jobs in Northern Virginia.",
  alternates: { canonical: "/blog" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
