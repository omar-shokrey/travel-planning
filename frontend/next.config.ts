import type { NextConfig } from 'next';
import { API_URL } from './lib/api-url';

const api = new URL(API_URL);

/**
 * Deployed only (Vercel + a separate API host): the address of the API
 * server, without `/api`. When it is set, every `/api/*` request to this site
 * is passed on to it, so the browser talks to one site and the httpOnly
 * session cookies belong to this site's domain. proxy.ts can then see them.
 * Set NEXT_PUBLIC_API_URL to this site's own `/api` address in that case.
 * Left empty in development, where the API runs on localhost.
 */
const backendUrl = process.env.BACKEND_URL?.replace(/\/+$/, '') ?? '';

const nextConfig: NextConfig = {
  async rewrites() {
    if (!backendUrl) return [];
    return [{ source: '/api/:path*', destination: `${backendUrl}/api/:path*` }];
  },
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
