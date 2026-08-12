import { staticPageMeta } from "@/lib/seo/metadata";

export const metadata = staticPageMeta({
  title: "Admin | McLaren Painting & Design",
  noIndex: true,
});

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
