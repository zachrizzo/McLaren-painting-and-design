"use client";

import { useRouter } from "next/navigation";
import { notFound } from "next/navigation";
import { ServicePage } from "@/components/design/DesignApp";
import { Shell, BRAND_ACCENT } from "@/components/shell";
import { navIdToUrl, type NavSeed } from "@/lib/navigation";

const VALID = new Set(["interior", "exterior", "commercial", "repair", "deck"]);

export default function ServiceSlugPage({ params }: { params: { slug: string } }) {
  const router = useRouter();
  if (!VALID.has(params.slug)) notFound();
  const onNav = (id: string, seed?: NavSeed | null) => router.push(navIdToUrl(id, seed));
  return (
    <Shell>
      <ServicePage serviceId={params.slug} accent={BRAND_ACCENT} onNav={onNav} />
    </Shell>
  );
}
