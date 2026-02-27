import type { NextConfig } from "next";
import { resolve } from "path";

const nextConfig: NextConfig = {
  transpilePackages: ["@xterm/xterm", "@xterm/addon-fit"],
  outputFileTracingRoot: resolve(import.meta.dirname),
};

export default nextConfig;
