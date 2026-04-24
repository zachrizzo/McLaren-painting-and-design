"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { QuoteTool } from "@/components/design/DesignApp";
import { Shell, BRAND_ACCENT } from "@/components/shell";
import { navIdToUrl, type NavSeed } from "@/lib/navigation";
import { track } from "@/lib/track";

function QuoteInner() {
  const router = useRouter();
  const params = useSearchParams();
  const onNav = (id: string, seed?: NavSeed | null) => router.push(navIdToUrl(id, seed));

  useEffect(() => {
    track("quote_started", {
      seed_job: params.get("job") || undefined,
      seed_zip: params.get("zip") || undefined,
    });
  }, [params]);

  return (
    <QuoteTool
      initialJob={params.get("job") || undefined}
      initialZip={params.get("zip") || undefined}
      accent={BRAND_ACCENT}
      onNav={onNav}
    />
  );
}

export default function QuotePage() {
  return (
    <Shell hideNav hideFooter>
      <Suspense fallback={null}>
        <QuoteInner />
      </Suspense>
    </Shell>
  );
}
