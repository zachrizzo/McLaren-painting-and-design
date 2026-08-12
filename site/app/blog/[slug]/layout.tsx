import type { Metadata } from "next";
import { JsonLd, articleSchema, breadcrumbSchema } from "@/components/seo/json-ld";
import { POSTS } from "@/lib/data";

type Post = { id: string; title: string; excerpt: string; date?: string; src?: string; after?: string };
type Props = { children: React.ReactNode; params: { slug: string } };

const posts = POSTS as Array<Post>;
const findPost = (slug: string) => posts.find((post) => post.id === slug);

export function generateStaticParams(): Array<{ slug: string }> {
  return posts.map((post) => ({ slug: post.id }));
}

export function generateMetadata({ params }: Props): Metadata {
  const post = findPost(params.slug);
  if (!post) return {};
  const image = post.after ?? post.src;
  const imageUrl = image ? `/${image.replace(/^\/+/, "")}` : undefined;
  return {
    title: post.title,
    description: post.excerpt,
    alternates: { canonical: `/blog/${params.slug}` },
    openGraph: {
      title: post.title,
      description: post.excerpt,
      type: "article",
      images: imageUrl ? [{ url: imageUrl, alt: post.title }] : undefined,
    },
    twitter: { card: "summary_large_image", images: imageUrl ? [imageUrl] : undefined },
  };
}

export default function Layout({ children, params }: Props) {
  const post = findPost(params.slug);
  if (!post) return <>{children}</>;
  return (
    <>
      {children}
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
            image: post.after ?? post.src,
            type: "BlogPosting",
          }),
        ]}
      />
    </>
  );
}
