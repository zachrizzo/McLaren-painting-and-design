import { staticPageMeta } from "@/lib/seo/metadata";

export const metadata = staticPageMeta({
  title: "Painting journal — costs, prep tips, DMV-specific guides",
  description:
    "Honest cost breakdowns, prep guides, and painter-grade advice — written from real McLaren jobs in Northern Virginia.",
  canonical: "/blog",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
