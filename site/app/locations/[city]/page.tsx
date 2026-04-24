"use client";

import { useRouter, notFound } from "next/navigation";
import { CityPage } from "@/components/design/DesignApp";
import { Shell, BRAND_ACCENT } from "@/components/shell";
import { navIdToUrl, type NavSeed } from "@/lib/navigation";

const VALID = new Set([
  "reston",
  "mclean",
  "arlington",
  "fairfax",
  "vienna",
  "herndon",
  "great-falls",
  "oakton",
  "falls-church",
  "tysons",
]);

// Map URL slug ("great-falls") to CityPage's expected `city` prop ("Great Falls")
function slugToCityName(slug: string): string {
  return slug.split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
}

export default function Page({ params }: { params: { city: string } }) {
  const router = useRouter();
  if (!VALID.has(params.city)) notFound();
  const onNav = (id: string, seed?: NavSeed | null) => router.push(navIdToUrl(id, seed));
  return (
    <Shell>
      <CityPage city={slugToCityName(params.city)} accent={BRAND_ACCENT} onNav={onNav} />
    </Shell>
  );
}
