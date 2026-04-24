"use client";

import { useRouter } from "next/navigation";
import { AboutPage } from "@/components/design/DesignApp";
import { Shell, BRAND_ACCENT } from "@/components/shell";
import { navIdToUrl, type NavSeed } from "@/lib/navigation";

export default function Page() {
  const router = useRouter();
  const onNav = (id: string, seed?: NavSeed | null) => router.push(navIdToUrl(id, seed));
  return (
    <Shell>
      <AboutPage accent={BRAND_ACCENT} onNav={onNav} />
    </Shell>
  );
}
