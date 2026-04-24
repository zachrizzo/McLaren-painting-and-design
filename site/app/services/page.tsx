"use client";

import { useRouter } from "next/navigation";
import { ServicesIndex } from "@/components/design/DesignApp";
import { Shell, BRAND_ACCENT } from "@/components/shell";
import { navIdToUrl, type NavSeed } from "@/lib/navigation";

export default function ServicesPage() {
  const router = useRouter();
  const onNav = (id: string, seed?: NavSeed | null) => router.push(navIdToUrl(id, seed));
  return (
    <Shell>
      <ServicesIndex accent={BRAND_ACCENT} onNav={onNav} />
    </Shell>
  );
}
