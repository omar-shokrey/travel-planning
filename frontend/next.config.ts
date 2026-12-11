import type { NextConfig } from 'next';
import { API_URL } from './lib/api-url';

const api = new URL(API_URL);

const nextConfig: NextConfig = {
  // The team's AGENTS.md is at the repo root, so Next.js must not write its own here.
  agentRules: false,
  experimental: { agentUpgrade: false },
  images: {
    // Only images uploaded to our own API (GEN-08).
    remotePatterns: [
      {
        protocol: api.protocol === 'https:' ? 'https' : 'http',
        hostname: api.hostname,
        port: api.port,
        pathname: '/api/uploads/**',
        search: '',
      },
    ],
    // Next.js blocks images from a local address by default. Our API has one
    // in development, and the pattern above allows no other address.
    dangerouslyAllowLocalIP: api.hostname === 'localhost',
  },
  turbopack: {
    // The repo root has its own package-lock.json; this folder is the app's root.
    root: import.meta.dirname,
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
