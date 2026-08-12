import { ImageResponse } from "next/og";

export const runtime = "edge";
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#0A2540",
          color: "#FAF9F4",
          fontFamily: "serif",
          gap: 6,
        }}
      >
        <div style={{ display: "flex", fontSize: 110, fontWeight: 700, letterSpacing: "-0.05em", lineHeight: 1 }}>
          M
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 14,
            color: "#F02E19",
            textTransform: "uppercase",
            letterSpacing: "0.18em",
            fontWeight: 600,
          }}
        >
          McLaren
        </div>
      </div>
    ),
    size,
  );
}
