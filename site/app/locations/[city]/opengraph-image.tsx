import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "McLaren Painting & Design — Northern Virginia";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

type Props = { params: { city: string } };

function slugToName(slug: string): string {
  return slug
    .split("-")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
}

export default function OG({ params }: Props) {
  const name = slugToName(params.city);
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
            textTransform: "uppercase",
            letterSpacing: "0.22em",
            fontSize: 18,
            color: "#F02E19",
            fontWeight: 600,
          }}
        >
          Painters · {name}, VA
        </div>
        <div
          style={{
            fontSize: 110,
            lineHeight: 0.98,
            letterSpacing: "-0.035em",
            fontWeight: 300,
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          <div>Painters in</div>
          <div>
            <span style={{ fontStyle: "italic", color: "#F02E19" }}>{name}</span>, VA
          </div>
        </div>
        <div style={{ fontSize: 22, color: "rgba(255,255,255,0.65)" }}>
          Licensed + insured · Instant quote in 60 seconds · McLaren Painting & Design
        </div>
      </div>
    ),
    size,
  );
}
