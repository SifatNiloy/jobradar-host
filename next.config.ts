import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: "/sources", destination: "/discover", permanent: false },
      { source: "/applications", destination: "/saved", permanent: false },
      { source: "/aggressive-jobs", destination: "/direct-jobs", permanent: false },
    ];
  },
};

export default nextConfig;
