import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "McLaren Painting & Design — Service";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

type Props = { params: { slug: string } };

const SERVICE_OG: Record<string, { eyebrow: string; line1: string; line2: string; tail: string }> = {
  interior: {
    eyebrow: "Service · Interior",
    line1: "Interior painting,",
    line2: "done without you moving out.",
    tail: "Whole-home repaints · Single rooms · Cabinets · Trim",
  },
  exterior: {
    eyebrow: "Service · Exterior",
    line1: "Exterior painting that",
    line2: "survives a DMV August.",
    tail: "HardiePlank · Cedar · Stucco · Brick · 3-yr warranty",
  },
  commercial: {
    eyebrow: "Service · Commercial",
    line1: "Commercial painting,",
    line2: "without pausing your business.",
    tail: "After-hours crews · Zero-VOC · COI on request",
  },
  repair: {
    eyebrow: "Service · Repair",
    line1: "Drywall & carpentry —",
    line2: "the stuff most painters punt on.",
    tail: "Patches · Skim-coat · Trim · Door hanging",
  },
  deck: {
    eyebrow: "Service · Deck & Fence",
    line1: "Decks & fences,",
    line2: "stained right, once.",
    tail: "Strip · Sand · Brighten · Penetrating stain",
  },
};

export default function OG({ params }: Props) {
  const data = SERVICE_OG[params.slug] ?? {
    eyebrow: "Service",
    line1: "Painting, done",
    line2: "right. On time.",
    tail: "Licensed + insured · Northern Virginia",
  };
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#FAF9F4",
          padding: 80,
          fontFamily: "serif",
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
          {`${data.eyebrow} · McLaren Painting & Design`}
        </div>
        <div
          style={{
            fontSize: 92,
            lineHeight: 1,
            letterSpacing: "-0.03em",
            color: "#0A2540",
            fontWeight: 300,
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <div style={{ display: "flex" }}>{data.line1}</div>
          <div style={{ display: "flex", fontStyle: "italic", color: "#F02E19" }}>{data.line2}</div>
        </div>
        <div style={{ display: "flex", fontSize: 22, color: "rgba(10,37,64,0.65)" }}>{data.tail}</div>
      </div>
    ),
    size,
  );
}
