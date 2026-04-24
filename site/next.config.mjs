/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true },
  async rewrites() {
    return [
      {
        // SEO-friendly public URL → internal App Router path
        source: "/painters-in-:city-va",
        destination: "/locations/:city",
      },
    ];
  },
};
export default nextConfig;
