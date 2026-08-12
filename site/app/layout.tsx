import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import { JsonLd, localBusinessSchema, websiteSchema } from "@/components/seo/json-ld";
import { Analytics } from "@/components/analytics";

const fraunces = Fraunces({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-fraunces",
  weight: ["300", "400", "500"],
  style: ["normal", "italic"],
});

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
  weight: ["300", "400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://mclarenpainting.com"),
  title: {
    default: "McLaren Painting & Design — Reston, VA | Painting, done right. On time.",
    template: "%s | McLaren Painting & Design",
  },
  description:
    "Licensed & insured painting contractor serving Northern Virginia for 20+ years. Interior, exterior, commercial, repairs. Get an instant quote in 60 seconds.",
  applicationName: "McLaren Painting & Design",
  authors: [{ name: "McLaren Painting & Design", url: "https://mclarenpainting.com" }],
  creator: "McLaren Painting & Design, LLC",
  publisher: "McLaren Painting & Design, LLC",
  category: "Home Services",
  keywords: [
    "painting contractor",
    "house painting",
    "interior painting",
    "exterior painting",
    "commercial painting",
    "drywall repair",
    "deck staining",
    "Northern Virginia painters",
    "Reston VA painters",
    "McLean VA painters",
    "Arlington VA painters",
    "Fairfax painters",
    "Vienna VA painters",
    "DMV painting contractor",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    title: "McLaren Painting & Design",
    description: "Painting, done right. On time. DPOR-licensed DMV painting contractor.",
    type: "website",
    url: "https://mclarenpainting.com",
    siteName: "McLaren Painting & Design",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "McLaren Painting & Design",
    description: "Painting, done right. On time.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${inter.variable}`}>
      <body>
        {children}
        <JsonLd data={[localBusinessSchema(), websiteSchema()]} />
        <Analytics />
      </body>
    </html>
  );
}
