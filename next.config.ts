import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow phones on the local network to load dev resources (HMR, etc.)
  allowedDevOrigins: ['192.168.50.171', '192.168.50.199'],
};

export default nextConfig;
