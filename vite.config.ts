import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { nodePolyfills } from 'vite-plugin-node-polyfills'

// /api goes to the local Bun server by default. Set API_PROXY_TARGET to the deployed Edge Function
// (https://<project>.supabase.co/functions/v1/api) to run the preview against Supabase without CORS.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const remote = env.API_PROXY_TARGET ? new URL(env.API_PROXY_TARGET) : null
  const apiProxy = remote
    ? {
        target: remote.origin,
        changeOrigin: true,
        secure: true,
        rewrite: (path: string) => remote.pathname.replace(/\/$/, '') + path.replace(/^\/api/, ''),
      }
    : {
        target: 'http://localhost:3001',
        changeOrigin: true,
        rewrite: (path: string) => path.replace(/^\/api/, ''),
      }
  return {
  plugins: [react(), nodePolyfills()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react/jsx-runtime',
      '@tanstack/react-query',
      'wagmi',
      'wagmi/chains',
      'wagmi/connectors',
      'viem',
      'viem/chains',
      'connectkit',
      'framer-motion',
      'lucide-react',
      'sonner',
      'react-router-dom',
      '@circle-fin/w3s-pw-web-sdk',
      '@circle-fin/w3s-pw-web-sdk/dist/src/types',
      'clsx',
      'tailwind-merge',
      'vite-plugin-node-polyfills/shims/buffer',
      'vite-plugin-node-polyfills/shims/global',
      'vite-plugin-node-polyfills/shims/process',
    ],
  },
  server: {
    allowedHosts: true,
    cors: true,
    proxy: {
      '/api': apiProxy,
    },
  },
}
})
