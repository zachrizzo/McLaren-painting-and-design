import { staticPageMeta } from "@/lib/seo/metadata";

export const metadata = staticPageMeta({ title: "SEO handoff", noIndex: true });

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
