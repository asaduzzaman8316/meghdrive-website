import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  // Static export: the whole site becomes plain HTML/CSS/JS in `out/`,
  // so it can be hosted free on Cloudflare Pages, GitHub Pages or Vercel.
  output: "export",
  images: { unoptimized: true },
};

export default nextConfig;
