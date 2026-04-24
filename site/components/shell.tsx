"use client";

import { useRouter, usePathname } from "next/navigation";
import { useEffect } from "react";
import { Nav, Footer } from "@/components/design/DesignApp";
import { navIdToUrl, BRAND_ACCENT, type NavSeed } from "@/lib/navigation";

/**
 * Derives the prototype's `page` string from the current pathname so Nav can
 * still highlight the active link while we migrate off state-based routing.
 */
function pathnameToPageId(pathname: string): string {
  if (pathname === "/") return "home";
  if (pathname === "/quote") return "quote";
  if (pathname === "/services") return "services";
  if (pathname.startsWith("/services/")) return `service-${pathname.split("/")[2]}`;
  if (pathname === "/portfolio") return "portfolio";
  if (pathname.startsWith("/portfolio/")) return "project";
  if (pathname.startsWith("/painters-in-")) {
    const slug = pathname.replace("/painters-in-", "").replace(/-va\/?$/, "");
    return `city-${slug}`;
  }
  if (pathname === "/about") return "about";
  if (pathname === "/reviews") return "reviews";
  if (pathname === "/blog") return "blog";
  if (pathname.startsWith("/blog/")) return "blog-article";
  if (pathname === "/contact") return "contact";
  if (pathname === "/portal") return "portal";
  if (pathname === "/seo") return "seo";
  return "home";
}

export function Shell({
  children,
  hideNav = false,
  hideFooter = false,
}: {
  children: React.ReactNode;
  hideNav?: boolean;
  hideFooter?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();

  // Global nav callback — all DesignApp components call this with legacy IDs.
  // We translate to real URLs via router.push.
  const onNav = (id: string, seed?: NavSeed | null) => {
    const url = navIdToUrl(id, seed);
    router.push(url);
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  };

  // Make onNav callable from nested components that close over the original reference.
  useEffect(() => {
    if (typeof window !== "undefined") {
      (window as any).__mcNav = onNav;
    }
  });

  const pageId = pathnameToPageId(pathname);

  return (
    <div style={{ background: "#FAF9F4", minHeight: "100vh" }}>
      {!hideNav && <Nav page={pageId} onNav={onNav} accent={BRAND_ACCENT} />}
      {children}
      {!hideFooter && <Footer accent={BRAND_ACCENT} />}
    </div>
  );
}

export { BRAND_ACCENT };
