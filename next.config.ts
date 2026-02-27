import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@xterm/xterm", "@xterm/addon-fit"],
};

export default nextConfig;
