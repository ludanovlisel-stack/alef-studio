import type { NextConfig } from "next";

// Security headers for every page (audit 12.12.2026, B-11). They forbid only what the site never does:
// being framed by another site, guessed file types, the camera and location. The microphone stays for the site itself
// (voice answers, voice messages). A full script policy (CSP) is a separate step: it needs checking against
// Google sign-in, payments and 3D first.
const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), payment=(), usb=(), microphone=(self)" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
];

const nextConfig: NextConfig = {
  // No «X-Powered-By: Next.js»: the site does not announce what it runs on
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      // Little Ember's model files carry their version in the name (little-ember.v1.glb): a new file gets a new name,
      // so browsers may keep them for a year instead of asking again on every page (16 MB)
      { source: "/ember/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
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
