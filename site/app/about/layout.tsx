import { staticPageMeta } from "@/lib/seo/metadata";

export const metadata = staticPageMeta({
  title: "About Rob Simpson + crew",
  description:
    "Rob Simpson founded McLaren Painting & Design in 2005 in Reston, VA. W-2 employed crew, same leads every job, 20 years of DMV reputation.",
  canonical: "/about",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
