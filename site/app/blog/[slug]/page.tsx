"use client";

import { useRouter } from "next/navigation";
import { BlogArticle } from "@/components/design/DesignApp";
import { Shell, BRAND_ACCENT } from "@/components/shell";
import { navIdToUrl, type NavSeed } from "@/lib/navigation";

export default function Page({ params }: { params: { slug: string } }) {
  const router = useRouter();
  const onNav = (id: string, seed?: NavSeed | null) => router.push(navIdToUrl(id, seed));
  return (
    <Shell>
      <BlogArticle id={params.slug} accent={BRAND_ACCENT} onNav={onNav} />
    </Shell>
  );
}
