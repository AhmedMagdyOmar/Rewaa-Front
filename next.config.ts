import createMDX from "@next/mdx";
import createNextIntlPlugin from "next-intl/plugin";
import type { NextConfig } from "next";
import { PRIVACY_POLICY_URL, TERMS_URL } from "./src/lib/legal-links";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const getRemotePatterns = (): NonNullable<NextConfig["images"]>["remotePatterns"] => {
  const patterns: NonNullable<NextConfig["images"]>["remotePatterns"] = [
    {
      protocol: "https",
      hostname: "images.unsplash.com",
    },
    {
      protocol: "http",
      hostname: "localhost",
      port: "8000",
      pathname: "/**",
    },
    {
      protocol: "http",
      hostname: "127.0.0.1",
      port: "8000",
      pathname: "/**",
    },
  ];

  if (process.env.NEXT_PUBLIC_API_URL) {
    try {
      const parsed = new URL(process.env.NEXT_PUBLIC_API_URL);
      const isAlreadyAdded = patterns.some(
        (p) => p.hostname === parsed.hostname && (p.port || "") === parsed.port,
      );
      if (!isAlreadyAdded) {
        patterns.push({
          protocol: parsed.protocol.replace(":", "") as "http" | "https",
          hostname: parsed.hostname,
          port: parsed.port || undefined,
          pathname: "/**",
        });
      }
    } catch {
      // Ignore invalid URL
    }
  }

  if (process.env.S3_ENDPOINT) {
    try {
      const endpoint = process.env.S3_ENDPOINT;
      const parsed = new URL(endpoint.startsWith("http") ? endpoint : `https://${endpoint}`);
      patterns.push({
        protocol: parsed.protocol.replace(":", "") as "http" | "https",
        hostname: parsed.hostname,
        port: parsed.port || undefined,
        pathname: "/**",
      });
    } catch {
      // Ignore invalid URL
    }
  }

  return patterns;
};

const isLocalApi =
  process.env.NODE_ENV !== "production" ||
  Boolean(process.env.NEXT_PUBLIC_API_URL?.includes("localhost")) ||
  Boolean(process.env.NEXT_PUBLIC_API_URL?.includes("127.0.0.1")) ||
  process.env.DANGEROUSLY_ALLOW_LOCAL_IP === "true";

const remotePatterns = getRemotePatterns();

/** The same hosts, as "protocol//host[:port]", for canOptimizeImage (src/lib/image-optimization). */
const imageOptimizationOrigins = (remotePatterns ?? [])
  .map((p) =>
    "hostname" in p
      ? `${p.protocol ?? "https"}://${p.hostname}${p.port ? `:${p.port}` : ""}`
      : null,
  )
  .filter(Boolean)
  .join(",");

const nextConfig: NextConfig = {
  output: "standalone",
  env: {
    IMAGE_OPTIMIZATION_ORIGINS: imageOptimizationOrigins,
  },
  /* config options here */
  pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"],
  async redirects() {
    return [
      { source: "/:locale(ar|en)?/privacy", destination: PRIVACY_POLICY_URL, permanent: false },
      { source: "/:locale(ar|en)?/terms", destination: TERMS_URL, permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
      {
        source: "/.well-known/assetlinks.json",
        headers: [
          { key: "Content-Type", value: "application/json" },
          { key: "Cache-Control", value: "public, max-age=3600" },
        ],
      },
      {
        source: "/offline.html",
        headers: [{ key: "Cache-Control", value: "no-cache" }],
      },
      {
        source: "/downloads/:path*",
        headers: [{ key: "Cache-Control", value: "no-cache" }],
      },
    ];
  },
  images: {
    remotePatterns,
    dangerouslyAllowLocalIP: isLocalApi,
  },
};

const withMDX = createMDX({});

export default withNextIntl(withMDX(nextConfig));
