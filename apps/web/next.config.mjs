import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const gravityIconsShim = path.join(__dirname, 'src/lib/gravity-ui-icons.tsx');
const gravityIconsShimTurbopack = './src/lib/gravity-ui-icons.tsx';

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['lvh.me', '*.lvh.me'],
  transpilePackages: ['@bonuscard/shared', '@heroui/react', '@heroui/styles'],
  turbopack: {
    resolveAlias: {
      '@gravity-ui/icons': gravityIconsShimTurbopack,
    },
  },
  webpack: (config) => {
    config.resolve.alias['@gravity-ui/icons'] = gravityIconsShim;
    return config;
  },
};

export default nextConfig;
