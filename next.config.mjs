/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  images: {
    unoptimized: false,
    remotePatterns: [{ protocol: "https", hostname: "**.public.blob.vercel-storage.com" }],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2592000
  }
};
export default nextConfig;
