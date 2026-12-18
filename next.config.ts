import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page here shows live team data, so render on request instead of
  // using the Cache Components model.
  cacheComponents: false,
  serverExternalPackages: ["@electric-sql/pglite"],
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
