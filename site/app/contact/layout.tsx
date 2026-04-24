import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact McLaren Painting — 703-587-2670",
  description:
    "Reach Rob directly at 703-587-2670 or send a note. Rob still picks up his own phone. Serving Northern Virginia from Reston.",
  alternates: { canonical: "/contact" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
