import { staticPageMeta } from "@/lib/seo/metadata";

export const metadata = staticPageMeta({
  title: "Contact Rob Simpson — 703-587-2670",
  description:
    "Reach Rob directly at 703-587-2670 or send a note. Rob still picks up his own phone. Serving Northern Virginia from Reston.",
  canonical: "/contact",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
