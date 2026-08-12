import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "McLaren Painting & Design",
    short_name: "McLaren Painting",
    description:
      "Licensed & insured painting contractor serving Northern Virginia. Interior, exterior, commercial, repairs.",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF9F4",
    theme_color: "#0A2540",
    orientation: "portrait",
    icons: [
      { src: "/icon", sizes: "32x32", type: "image/png" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
    categories: ["business", "lifestyle"],
  };
}
