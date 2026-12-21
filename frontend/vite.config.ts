import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { directoryDemoPlugin } from './mock/vite-plugin'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const demoMode = env.VITE_DEMO_MODE === 'true' && mode !== 'production'
  const proxyTarget = env.VITE_API_PROXY_TARGET?.trim()
  const localMock = demoMode && !proxyTarget

  return {
    plugins: [
      react(),
      ...(localMock ? [directoryDemoPlugin(env.VITE_API_BASE_URL || '/api')] : []),
    ],
    server:
      proxyTarget
        ? {
            proxy: {
              '/api': {
                target: proxyTarget,
                changeOrigin: true,
              },
            },
          }
        : undefined,
    test: {
      environment: 'jsdom',
      include: ['tests/unit/**/*.test.ts', 'tests/component/**/*.test.tsx'],
      setupFiles: './tests/setup.ts',
    },
  }
})
