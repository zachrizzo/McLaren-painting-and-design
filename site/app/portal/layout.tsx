import { staticPageMeta } from "@/lib/seo/metadata";

export const metadata = staticPageMeta({ title: "Client portal", noIndex: true });

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
