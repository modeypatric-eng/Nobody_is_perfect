import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Reine Browser-App: als statische Seiten exportieren (das Hosting braucht so keinen Server).
  output: "export",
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
