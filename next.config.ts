import type { NextConfig } from "next";

// GitHub Pages serves the site under /<repo-name>; the deploy workflow sets BASE_PATH.
// Cache Components / Partial Prefetching are not supported with `output: "export"`.
const nextConfig: NextConfig = {
  output: "export",
  basePath: process.env.BASE_PATH || undefined,
  trailingSlash: true,
};

export default nextConfig;
