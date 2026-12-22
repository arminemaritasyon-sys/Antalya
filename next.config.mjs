process.env.NEXT_TELEMETRY_DISABLED = "1";

/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  async redirects() {
    const destination = "https://www.antalyaescort.cloud/:path*";
    return [
      { source: "/:path*", has: [{ type: "host", value: "antalyaescort\\.cloud" }], destination, permanent: true },
      { source: "/:path*", has: [{ type: "host", value: "www\\.antalyaescort\\.cloud" }, { type: "header", key: "x-forwarded-proto", value: "http" }], destination, permanent: true }
    ];
  },
  images: {
    unoptimized: true,
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2592000
  }
};
export default nextConfig;
