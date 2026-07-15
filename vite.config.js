import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
import AutoImport from 'unplugin-auto-import/vite';
import Components from 'unplugin-vue-components/vite';
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const target = env.VITE_API_BASE || 'http://localhost:8000';
  console.log('[vite] API proxy target =', target);

  return {
    plugins: [
      vue(),
      AutoImport({ resolvers: [ElementPlusResolver()] }),
      Components({ resolvers: [ElementPlusResolver()] }),
    ],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      port: 5174,
      proxy: {
        '/api': {
          target,
          changeOrigin: true,
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq, req) => {
              console.log('[proxy] →', req.method, target + req.url);
            });
            proxy.on('proxyRes', (proxyRes, req) => {
              console.log('[proxy] ←', proxyRes.statusCode, req.url);
            });
            proxy.on('error', (err, req) => {
              console.log('[proxy] ERROR', err.code || err.message, req.url);
            });
          },
        },
      },
    },
  };
});
