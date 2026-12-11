import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // The team's AGENTS.md is at the repo root, so Next.js must not write its own here.
  agentRules: false,
  experimental: { agentUpgrade: false },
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
