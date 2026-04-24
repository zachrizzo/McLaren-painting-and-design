import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "McLaren Painting & Design — Painting, done right. On time.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OG() {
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
            textTransform: "uppercase",
            letterSpacing: "0.24em",
            fontSize: 18,
            color: "#F02E19",
            fontWeight: 600,
          }}
        >
          McLaren Painting &amp; Design · Reston, VA
        </div>
        <div
          style={{
            fontSize: 96,
            lineHeight: 1,
            letterSpacing: "-0.03em",
            color: "#0A2540",
            fontWeight: 300,
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}
        >
          <div>Painting, done</div>
          <div>
            right. <span style={{ color: "#F02E19", fontStyle: "italic" }}>On time.</span>
          </div>
        </div>
        <div
          style={{
            fontSize: 22,
            color: "rgba(10,37,64,0.65)",
            display: "flex",
            gap: 32,
            alignItems: "center",
          }}
        >
          <span>Licensed + insured · 20 years in DMV</span>
          <span style={{ color: "#F02E19" }}>·</span>
          <span>Instant quote in 60 seconds</span>
        </div>
      </div>
    ),
    size,
  );
}
