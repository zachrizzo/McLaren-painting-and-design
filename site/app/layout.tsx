import type { Metadata } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import { JsonLd, localBusinessSchema } from "@/components/seo/json-ld";
import { Analytics } from "@/components/analytics";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  weight: ["300", "400", "500"],
  style: ["normal", "italic"],
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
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
  icons: { icon: "/img/logo-mclaren-transparent.png" },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${inter.variable}`}>
      <body>
        {children}
        <JsonLd data={localBusinessSchema()} />
        <Analytics />
      </body>
    </html>
  );
}
