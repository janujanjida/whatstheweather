/** @type {import('next').NextConfig} */
const isProd = process.env.NODE_ENV === "production";
const derivedBasePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig = {
  experimental: {
    reactCompiler: true,
  },
  output: "export",
  images: {
    unoptimized: true,
  },
  basePath: isProd ? derivedBasePath : undefined,
  assetPrefix: isProd && derivedBasePath ? derivedBasePath : undefined,
  trailingSlash: true,
};

export default nextConfig;


