import type { Metadata } from "next";
import { JsonLd, articleSchema, breadcrumbSchema } from "@/components/seo/json-ld";
import { POSTS } from "@/lib/data";

type Props = { children: React.ReactNode; params: { slug: string } };

export function generateStaticParams() {
  return (POSTS as Array<{ id: string }>).map((p) => ({ slug: p.id }));
}

export function generateMetadata({ params }: Props): Metadata {
  const post = (POSTS as Array<{ id: string; title: string; excerpt: string; src?: string }>).find(
    (p) => p.id === params.slug,
  );
  if (!post) return {};
  return {
    title: post.title,
    description: post.excerpt,
    alternates: { canonical: `/blog/${params.slug}` },
    openGraph: {
      title: post.title,
      description: post.excerpt,
      type: "article",
      images: post.src ? [{ url: post.src.startsWith("/") ? post.src : `/${post.src}` }] : undefined,
    },
  };
}

export default function Layout({ children, params }: Props) {
  const post = (POSTS as Array<{ id: string; title: string; excerpt: string; date?: string; src?: string }>).find(
    (p) => p.id === params.slug,
  );
  return (
    <>
      {children}
      {post && (
        <JsonLd
          data={[
            breadcrumbSchema([
              { name: "Home", url: "/" },
              { name: "Journal", url: "/blog" },
              { name: post.title, url: `/blog/${params.slug}` },
            ]),
            articleSchema({
              slug: params.slug,
              title: post.title,
              description: post.excerpt,
              datePublished: post.date,
              image: post.src,
            }),
          ]}
        />
      )}
    </>
  );
}
