"use client";

import { useRouter } from "next/navigation";
import { Homepage } from "@/components/design/DesignApp";
import { Shell, BRAND_ACCENT } from "@/components/shell";
import { navIdToUrl, type NavSeed } from "@/lib/navigation";

export default function HomePage() {
  const router = useRouter();
  const onNav = (id: string, seed?: NavSeed | null) => router.push(navIdToUrl(id, seed));

  return (
    <Shell>
      <Homepage heroVariant="lead-quote" accent={BRAND_ACCENT} onNav={onNav} />
    </Shell>
  );
}
