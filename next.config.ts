import type { NextConfig } from "next";

// Se fija una sola vez por compilación y queda escrita en el código del navegador y del servidor
process.env.APP_VERSION ??= Date.now().toString(36);

const nextConfig: NextConfig = {
  output: 'standalone',
  serverExternalPackages: ['typeorm'],
  env: { APP_VERSION: process.env.APP_VERSION },
};

export default nextConfig;
