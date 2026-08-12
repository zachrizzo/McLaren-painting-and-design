import type { Metadata } from "next";

const NOINDEX: Metadata["robots"] = { index: false, follow: false };

export function staticPageMeta(opts: {
  title: string;
  description?: string;
  canonical?: string;
  noIndex?: boolean;
}): Metadata {
  const meta: Metadata = { title: opts.title };
  if (opts.description) meta.description = opts.description;
  if (opts.canonical) meta.alternates = { canonical: opts.canonical };
  if (opts.noIndex) meta.robots = NOINDEX;
  return meta;
}
