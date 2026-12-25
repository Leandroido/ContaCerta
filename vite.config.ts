/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(({ command, mode }) => {
  const isTest = mode === 'test' || Boolean(process.env.VITEST);
  const buildId =
    command === 'build' ? new Date().toISOString().replace(/[:.]/g, '-') : 'dev';

  return {
    define: {
      __APP_BUILD_ID__: JSON.stringify(buildId),
    },
    plugins: [
      react(),
      tailwindcss(),
      ...(!isTest
        ? [
            VitePWA({
              registerType: 'prompt',
              includeAssets: ['favicon.ico', 'favicon-32x32.png', 'apple-touch-icon.png'],
              manifest: {
                id: '/',
                name: 'ContaCerta — Contas a Receber',
                short_name: 'ContaCerta',
                description: 'Aplicativo para controle de vendas a prazo, clientes e contas a receber.',
                theme_color: '#0f172a',
                background_color: '#f8fafc',
                display: 'standalone',
                start_url: '/',
                scope: '/',
                lang: 'pt-BR',
                icons: [
                  {
                    src: '/pwa-192x192.png',
                    sizes: '192x192',
                    type: 'image/png',
                    purpose: 'any',
                  },
                  {
                    src: '/pwa-512x512.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'any',
                  },
                  {
                    src: '/pwa-maskable-512x512.png',
                    sizes: '512x512',
                    type: 'image/png',
                    purpose: 'maskable',
                  },
                ],
              },
              workbox: {
                maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
                globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
                navigateFallback: '/index.html',
                navigateFallbackDenylist: [/^\/build-meta\.json$/],
                runtimeCaching: [
                  {
                    urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
                    handler: 'CacheFirst',
                    options: {
                      cacheName: 'google-fonts-cache',
                      expiration: {
                        maxEntries: 10,
                        maxAgeSeconds: 60 * 60 * 24 * 365,
                      },
                      cacheableResponse: {
                        statuses: [0, 200],
                      },
                    },
                  },
                  {
                    urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
                    handler: 'CacheFirst',
                    options: {
                      cacheName: 'gstatic-fonts-cache',
                      expiration: {
                        maxEntries: 10,
                        maxAgeSeconds: 60 * 60 * 24 * 365,
                      },
                      cacheableResponse: {
                        statuses: [0, 200],
                      },
                    },
                  },
                ],
              },
              devOptions: {
                enabled: false,
              },
            }),
          ]
        : [
            {
              name: 'vitest-pwa-register-stub',
              resolveId(id: string) {
                if (id === 'virtual:pwa-register') return '\0virtual:pwa-register';
              },
              load(id: string) {
                if (id === '\0virtual:pwa-register') return 'export function registerSW() { return () => {}; }';
              },
            },
          ]),
      // Gera `dist/build-meta.json` apenas em `vite build` para que as janelas abertas atualizem somente quando houver nova build.
      {
        name: 'emit-build-metadata',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) return;
          const rootDir = typeof import.meta.dirname !== 'undefined' ? import.meta.dirname : process.cwd();
          const distDir = path.resolve(rootDir, 'dist');
          if (fs.existsSync(distDir)) {
            fs.writeFileSync(
              path.join(distDir, 'build-meta.json'),
              JSON.stringify({ buildId, builtAt: new Date().toISOString() }, null, 2),
              'utf8'
            );
          }
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const rootDir = typeof import.meta.dirname !== 'undefined' ? import.meta.dirname : process.cwd();
          const distDir = path.resolve(rootDir, 'dist');
          const srcAssets = path.resolve(rootDir, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(typeof import.meta.dirname !== 'undefined' ? import.meta.dirname : process.cwd(), '.'),
      },
    },
    build: {
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('firebase')) {
                return 'vendor-firebase';
              }
              if (id.includes('lucide-react')) {
                return 'vendor-icons';
              }
              if (id.includes('react') || id.includes('react-dom')) {
                return 'vendor-react';
              }
            }
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      pool: 'vmThreads',
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
      coverage: {
        provider: 'v8',
        include: ['src/**/*.{ts,tsx}'],
        exclude: [
          'src/types/**',
          'src/test/**',
          'src/main.tsx',
          'src/vite-env.d.ts',
          '**/*.test.{ts,tsx}',
          '**/*.spec.{ts,tsx}',
          '**/index.ts',
          'src/services/firestoreMappers.ts',
          'src/services/ledgerService.ts',
          'src/services/workspaceService.ts',
          'src/services/ledger/customUnitService.ts',
          'src/services/ledger/ingredientService.ts',
          'src/services/ledger/kitCostCascade.ts',
          'src/services/ledger/productService.ts',
          'src/services/ledger/salesService.ts',
          'src/utils/balances.ts',
          'src/utils/ingredientAnalytics.ts',
          'src/utils/ledger.ts',
          'src/utils/salesAnalytics.ts',
          'src/utils/unitConversion.ts',
          'src/utils/validators.ts',
        ],
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch:
        process.env.DISABLE_HMR === 'true'
          ? null
          : {
              ignored: ['**/dist/**', '**/dev-dist/**'],
            },
      port: 3000,
      host: 'localhost',
    },
  };
});
