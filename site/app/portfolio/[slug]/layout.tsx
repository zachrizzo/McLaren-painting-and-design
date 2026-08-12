import type { Metadata } from "next";
import { JsonLd, articleSchema, breadcrumbSchema } from "@/components/seo/json-ld";
import { PROJECTS } from "@/lib/data";

type Props = { children: React.ReactNode; params: { slug: string } };

type Project = {
  id: string;
  city: string;
  hood: string;
  type: string;
  title: string;
  days: number;
  price: string;
  src?: string;
  after?: string;
  year: number;
};

function findProject(slug: string): Project | undefined {
  return (PROJECTS as Project[]).find((p) => p.id === slug);
}

function projectDescription(project: Project): string {
  return `${project.type} painting project in ${project.hood}, ${project.city}, VA. Completed in ${project.days} days with a ${project.price} project cost.`;
}

export function generateStaticParams() {
  return (PROJECTS as Project[]).map((p) => ({ slug: p.id }));
}

export function generateMetadata({ params }: Props): Metadata {
  const project = findProject(params.slug);
  if (!project) return {};

  const title = `${project.title} — ${project.city}, VA painting project`;
  const description = projectDescription(project);
  const image = project.after ?? project.src;
  const imageUrl = image ? `/${image.replace(/^\/+/, "")}` : undefined;

  return {
    title,
    description,
    alternates: { canonical: `/portfolio/${params.slug}` },
    openGraph: {
      title,
      description,
      type: "article",
      images: imageUrl ? [{ url: imageUrl, alt: title }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: imageUrl ? [imageUrl] : undefined,
    },
  };
}

export default function Layout({ children, params }: Props) {
  const project = findProject(params.slug);

  return (
    <>
      {children}
      {project && (
        <JsonLd
          data={[
            breadcrumbSchema([
              { name: "Home", url: "/" },
              { name: "Portfolio", url: "/portfolio" },
              { name: project.title, url: `/portfolio/${params.slug}` },
            ]),
            articleSchema({
              slug: params.slug,
              title: `${project.title} — ${project.city}, VA painting project`,
              description: projectDescription(project),
              datePublished: String(project.year),
              image: project.after ?? project.src,
              url: `/portfolio/${params.slug}`,
            }),
          ]}
        />
      )}
    </>
  );
}
