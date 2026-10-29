import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "www.infomoney.com.br" },
      { protocol: "https", hostname: "s2-g1.glbimg.com" },
    ],
  },
};

export default nextConfig;
