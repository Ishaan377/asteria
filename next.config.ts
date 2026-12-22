import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Asteria is almost entirely per-user and dynamic, so Cache Components (static-first) is left off.
  poweredByHeader: false,
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        // Nobody can put the sign-in page inside a page of their own.
        { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
        // The microphone is for speaking an explanation in Teach-Back. Nothing else is asked for.
        { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self), payment=()" },
      ],
    }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
