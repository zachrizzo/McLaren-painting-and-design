import { staticPageMeta } from "@/lib/seo/metadata";

export const metadata = staticPageMeta({
  title: "Painting portfolio — before and after project sets",
  description:
    "Representative before-and-after painting project sets across Reston, McLean, Arlington, Fairfax, Vienna, Herndon, and Great Falls. Before, after, and the details.",
  canonical: "/portfolio",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
