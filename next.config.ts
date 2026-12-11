import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Little Ember's model files carry their version in the name (little-ember.v1.glb): a new file gets a new name,
  // so browsers may keep them for a year instead of asking again on every page (16 MB)
  async headers() {
    return [{ source: "/ember/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }];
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
