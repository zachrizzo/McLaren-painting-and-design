import { ImageResponse } from "next/og";
import { POSTS } from "@/lib/data";

export const runtime = "edge";
export const alt = "McLaren Painting & Design — Journal";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

type Props = { params: { slug: string } };

export default function OG({ params }: Props) {
  const post = (POSTS as Array<{ id: string; title: string; category?: string; date?: string }>).find(
    (p) => p.id === params.slug,
  );
  const title = post?.title ?? "McLaren Painting & Design — Journal";
  const eyebrow = post ? `${post.category ?? "Journal"} · ${post.date ?? ""}` : "Journal";
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#0A2540",
          padding: 80,
          fontFamily: "serif",
          color: "#FAFAFA",
        }}
      >
        <div
          style={{
            display: "flex",
            textTransform: "uppercase",
            letterSpacing: "0.22em",
            fontSize: 18,
            color: "#F02E19",
            fontWeight: 600,
          }}
        >
          {eyebrow}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: title.length > 60 ? 60 : 76,
            lineHeight: 1.05,
            letterSpacing: "-0.025em",
            fontWeight: 300,
          }}
        >
          {title}
        </div>
        <div style={{ display: "flex", fontSize: 22, color: "rgba(255,255,255,0.65)" }}>
          McLaren Painting & Design · mclarenpainting.com
        </div>
      </div>
    ),
    size,
  );
}
